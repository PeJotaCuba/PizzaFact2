import { ConvexError, v } from 'convex/values';
import { internalMutation, mutation, query } from './_generated/server';
import { resolveSessionIdentity } from './lib/auth';
import {
  constantTimeEqualHex,
  generateRandomHex,
  generateRecoveryCode,
  hashPin,
  normalizeRecoveryCode,
  sha256Hex,
  verifyPinHash,
} from './lib/crypto';
import {
  defaultPermissionsForRole,
  normalizePermissionsForRole,
} from './lib/permissions';
import { requireNonEmptyString } from './lib/validators';

const DEFAULT_MAX_DEVICES_PER_USER = 3;
const DEFAULT_MAX_FAILED_ATTEMPTS = 5;
const DEFAULT_LOCKOUT_MS = 15 * 60 * 1000;
const DEFAULT_SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

function readConvexEnv(name: string): string | undefined {
  const proc = (
    globalThis as { process?: { env?: Record<string, string | undefined> } }
  ).process;
  return proc?.env?.[name];
}

function validatePinFormat(pin: string, fieldName = 'pin'): string {
  const trimmed = pin.trim();
  if (!/^\d{4,12}$/.test(trimmed)) {
    throw new ConvexError({
      code: 'INVALID_ARGUMENT',
      message: `El campo "${fieldName}" debe contener entre 4 y 12 dígitos numéricos.`,
    });
  }
  return trimmed;
}

function validateUsername(username: string): string {
  const normalized = username.trim().toLowerCase();
  if (!/^[a-z0-9._-]{3,32}$/.test(normalized)) {
    throw new ConvexError({
      code: 'INVALID_ARGUMENT',
      message:
        'El usuario debe tener entre 3 y 32 caracteres (letras minúsculas, números, punto, guion o guion bajo).',
    });
  }
  return normalized;
}

/**
 * Controlled single-use initialization of the initial administrator (`admin` / PIN `2233`).
 * Executed via Convex CLI (`npx convex run authPin:bootstrapInitialAdmin`) — never exposed
 * as an open public registration endpoint and never recreates the admin once users exist.
 */
export const bootstrapInitialAdmin = internalMutation({
  args: {},
  handler: async (ctx) => {
    const now = Date.now();
    const existingPolicy = await ctx.db
      .query('securityPolicies')
      .withIndex('by_key', (q) => q.eq('key', 'default'))
      .unique();

    if (!existingPolicy) {
      await ctx.db.insert('securityPolicies', {
        key: 'default',
        defaultMaxDevicesPerUser: DEFAULT_MAX_DEVICES_PER_USER,
        sessionTtlMs: DEFAULT_SESSION_TTL_MS,
        maxFailedPinAttempts: DEFAULT_MAX_FAILED_ATTEMPTS,
        lockoutDurationMs: DEFAULT_LOCKOUT_MS,
        updatedAt: now,
      });
    }

    const existingUsers = await ctx.db.query('users').take(1);
    if (existingUsers.length > 0) {
      return {
        initialized: false,
        reason: 'ALREADY_INITIALIZED',
      };
    }

    const initialPin = readConvexEnv('INITIAL_ADMIN_PIN')?.trim() || '2233';
    const { pinHash, pinSalt } = await hashPin(initialPin);

    const adminId = await ctx.db.insert('users', {
      username: 'adminp',
      displayName: 'Administrador Principal',
      pinHash,
      pinSalt,
      role: 'ADMINISTRADOR',
      permissions: defaultPermissionsForRole('ADMINISTRADOR'),
      isActive: true,
      failedAttempts: 0,
      mustChangePin: true,
      createdAt: now,
      updatedAt: now,
    });

    return {
      initialized: true,
      adminId,
      username: 'adminp',
    };
  },
});

/**
 * Protected one-time bootstrap callable remotely ONLY when `ADMIN_BOOTSTRAP_KEY`
 * is explicitly configured in Convex Environment Variables.
 */
export const bootstrapWithSetupKey = mutation({
  args: {
    setupKey: v.string(),
  },
  handler: async (ctx, args) => {
    const expectedKey = readConvexEnv('ADMIN_BOOTSTRAP_KEY')?.trim();
    if (!expectedKey) {
      throw new ConvexError({
        code: 'FORBIDDEN',
        message:
          'La inicialización remota no está habilitada. Ejecuta `npx convex run authPin:bootstrapInitialAdmin`.',
      });
    }

    const providedDigest = await sha256Hex(args.setupKey.trim());
    const expectedDigest = await sha256Hex(expectedKey);
    if (!constantTimeEqualHex(providedDigest, expectedDigest)) {
      throw new ConvexError({
        code: 'FORBIDDEN',
        message: 'Clave de inicialización inválida.',
      });
    }

    const existingUsers = await ctx.db.query('users').take(1);
    if (existingUsers.length > 0) {
      throw new ConvexError({
        code: 'ALREADY_EXISTS',
        message: 'El administrador inicial ya fue creado anteriormente.',
      });
    }

    const now = Date.now();
    const existingPolicy = await ctx.db
      .query('securityPolicies')
      .withIndex('by_key', (q) => q.eq('key', 'default'))
      .unique();
    if (!existingPolicy) {
      await ctx.db.insert('securityPolicies', {
        key: 'default',
        defaultMaxDevicesPerUser: DEFAULT_MAX_DEVICES_PER_USER,
        sessionTtlMs: DEFAULT_SESSION_TTL_MS,
        maxFailedPinAttempts: DEFAULT_MAX_FAILED_ATTEMPTS,
        lockoutDurationMs: DEFAULT_LOCKOUT_MS,
        updatedAt: now,
      });
    }

    const initialPin = readConvexEnv('INITIAL_ADMIN_PIN')?.trim() || '2233';
    const { pinHash, pinSalt } = await hashPin(initialPin);

    const adminId = await ctx.db.insert('users', {
      username: 'adminp',
      displayName: 'Administrador Principal',
      pinHash,
      pinSalt,
      role: 'ADMINISTRADOR',
      permissions: defaultPermissionsForRole('ADMINISTRADOR'),
      isActive: true,
      failedAttempts: 0,
      mustChangePin: true,
      createdAt: now,
      updatedAt: now,
    });

    return { initialized: true, adminId };
  },
});

export const getBootstrapStatus = query({
  args: {},
  handler: async (ctx) => {
    const firstUser = await ctx.db.query('users').take(1);
    return {
      hasUsers: firstUser.length > 0,
    };
  },
});

export const loginWithPin = mutation({
  args: {
    username: v.string(),
    pin: v.string(),
    installationId: v.string(),
    deviceName: v.string(),
    platform: v.optional(v.string()),
    appVersion: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const username = validateUsername(args.username);
    const pin = validatePinFormat(args.pin, 'pin');
    const installationId = requireNonEmptyString(args.installationId, 'installationId', 120);
    const deviceName = requireNonEmptyString(args.deviceName, 'deviceName', 120);
    const platform = args.platform ? requireNonEmptyString(args.platform, 'platform', 40) : 'android';
    const appVersion = args.appVersion?.trim() || undefined;
    const now = Date.now();

    let policy = await ctx.db
      .query('securityPolicies')
      .withIndex('by_key', (q) => q.eq('key', 'default'))
      .unique();

    if (!policy) {
      const policyId = await ctx.db.insert('securityPolicies', {
        key: 'default',
        defaultMaxDevicesPerUser: DEFAULT_MAX_DEVICES_PER_USER,
        sessionTtlMs: DEFAULT_SESSION_TTL_MS,
        maxFailedPinAttempts: DEFAULT_MAX_FAILED_ATTEMPTS,
        lockoutDurationMs: DEFAULT_LOCKOUT_MS,
        updatedAt: now,
      });
      policy = (await ctx.db.get(policyId))!;
    } else if ((policy.defaultMaxDevicesPerUser ?? 1) < 3 && !policy.customizedByUser) {
      await ctx.db.patch(policy._id, {
        defaultMaxDevicesPerUser: DEFAULT_MAX_DEVICES_PER_USER,
        updatedAt: now,
      });
      policy = (await ctx.db.get(policy._id))!;
    }

    const user = await ctx.db
      .query('users')
      .withIndex('by_username', (q) => q.eq('username', username))
      .unique();

    if (!user) {
      throw new ConvexError({
        code: 'INVALID_CREDENTIALS',
        message: 'Usuario o PIN incorrecto.',
      });
    }

    if (!user.isActive) {
      throw new ConvexError({
        code: 'FORBIDDEN',
        message: 'Esta cuenta está desactivada. Contacta al administrador.',
      });
    }

    if (user.lockedUntil !== undefined && user.lockedUntil > now) {
      const remainingSeconds = Math.ceil((user.lockedUntil - now) / 1000);
      throw new ConvexError({
        code: 'RATE_LIMITED',
        message: `Demasiados intentos fallidos. Intenta nuevamente en ${remainingSeconds} segundos.`,
      });
    }

    const pinValid = await verifyPinHash(pin, user.pinHash, user.pinSalt);
    if (!pinValid) {
      const nextAttempts = user.failedAttempts + 1;
      const shouldLock = nextAttempts >= policy.maxFailedPinAttempts;
      await ctx.db.patch(user._id, {
        failedAttempts: shouldLock ? 0 : nextAttempts,
        lockedUntil: shouldLock ? now + policy.lockoutDurationMs : undefined,
        updatedAt: now,
      });

      if (shouldLock) {
        const lockMinutes = Math.ceil(policy.lockoutDurationMs / 60000);
        throw new ConvexError({
          code: 'RATE_LIMITED',
          message: `Cuenta bloqueada temporalmente por ${lockMinutes} minutos tras múltiples intentos fallidos.`,
        });
      }

      const remaining = policy.maxFailedPinAttempts - nextAttempts;
      throw new ConvexError({
        code: 'INVALID_CREDENTIALS',
        message: `Usuario o PIN incorrecto. Te quedan ${remaining} intento(s).`,
      });
    }

    // Reset lockout counters on valid PIN
    await ctx.db.patch(user._id, {
      failedAttempts: 0,
      lockedUntil: undefined,
      updatedAt: now,
    });

    // Server-side device authorization check
    let device = await ctx.db
      .query('devices')
      .withIndex('by_installation_user', (q) =>
        q.eq('installationId', installationId).eq('userId', user._id)
      )
      .unique();

    if (device) {
      if (!device.isAuthorized || device.revokedAt !== undefined) {
        throw new ConvexError({
          code: 'DEVICE_REVOKED',
          message: 'Este dispositivo fue revocado por un administrador.',
        });
      }
      await ctx.db.patch(device._id, {
        deviceName,
        platform,
        appVersion,
        lastSeenAt: now,
      });
      device = (await ctx.db.get(device._id))!;
    } else {
      const userDevices = await ctx.db
        .query('devices')
        .withIndex('by_user', (q) => q.eq('userId', user._id))
        .collect();
      const authorizedCount = userDevices.filter(
        (d) => d.isAuthorized && d.revokedAt === undefined
      ).length;
      const policyLimit = policy.defaultMaxDevicesPerUser ?? DEFAULT_MAX_DEVICES_PER_USER;
      const maxDevices = user.maxDevices ?? policyLimit;

      if (authorizedCount >= maxDevices) {
        throw new ConvexError({
          code: 'DEVICE_LIMIT_REACHED',
          message: `Límite de dispositivos (${maxDevices}) alcanzado para "${user.username}". Un administrador debe revocar el dispositivo anterior.`,
        });
      }

      const deviceId = await ctx.db.insert('devices', {
        installationId,
        userId: user._id,
        deviceName,
        platform,
        appVersion,
        isAuthorized: true,
        lastSeenAt: now,
        createdAt: now,
      });
      device = (await ctx.db.get(deviceId))!;
    }

    const rawSessionToken = `${generateRandomHex(24)}.${generateRandomHex(16)}`;
    const tokenHash = await sha256Hex(rawSessionToken);
    const expiresAt = now + policy.sessionTtlMs;

    await ctx.db.insert('sessions', {
      userId: user._id,
      deviceId: device._id,
      tokenHash,
      expiresAt,
      lastUsedAt: now,
      createdAt: now,
    });

    return {
      sessionToken: rawSessionToken,
      expiresAt,
      user: {
        _id: user._id,
        username: user.username,
        displayName: user.displayName,
        role: user.role,
        permissions: normalizePermissionsForRole(user.role, user.permissions),
        mustChangePin: user.mustChangePin,
      },
      device: {
        _id: device._id,
        installationId: device.installationId,
        deviceName: device.deviceName,
        isAuthorized: device.isAuthorized,
      },
    };
  },
});

export const validateSession = query({
  args: {
    sessionToken: v.string(),
    installationId: v.string(),
  },
  handler: async (ctx, args) => {
    if (!args.sessionToken.trim() || !args.installationId.trim()) {
      return { valid: false as const, reason: 'UNAUTHENTICATED' as const };
    }
    const tokenHash = await sha256Hex(args.sessionToken.trim());
    const session = await ctx.db
      .query('sessions')
      .withIndex('by_token_hash', (q) => q.eq('tokenHash', tokenHash))
      .unique();

    const now = Date.now();
    if (!session || session.revokedAt !== undefined || session.expiresAt <= now) {
      return { valid: false as const, reason: 'SESSION_EXPIRED' as const };
    }

    const user = await ctx.db.get(session.userId);
    if (!user || !user.isActive) {
      return { valid: false as const, reason: 'USER_INACTIVE' as const };
    }

    const device = await ctx.db.get(session.deviceId);
    if (
      !device ||
      !device.isAuthorized ||
      device.revokedAt !== undefined ||
      device.installationId !== args.installationId.trim()
    ) {
      return { valid: false as const, reason: 'DEVICE_REVOKED' as const };
    }

    return {
      valid: true as const,
      expiresAt: session.expiresAt,
      user: {
        _id: user._id,
        username: user.username,
        displayName: user.displayName,
        role: user.role,
        permissions: normalizePermissionsForRole(user.role, user.permissions),
        mustChangePin: user.mustChangePin,
      },
      device: {
        _id: device._id,
        installationId: device.installationId,
        deviceName: device.deviceName,
        isAuthorized: device.isAuthorized,
      },
    };
  },
});

export const changeOwnPin = mutation({
  args: {
    sessionToken: v.string(),
    installationId: v.string(),
    currentPin: v.string(),
    newPin: v.string(),
  },
  handler: async (ctx, args) => {
    const identity = await resolveSessionIdentity(ctx, args.sessionToken, args.installationId);

    if (!identity.userId) {
      throw new ConvexError({
        code: 'FORBIDDEN',
        message: 'Solo los usuarios con PIN pueden cambiar su PIN aquí.',
      });
    }

    const currentPin = validatePinFormat(args.currentPin, 'PIN actual');
    const newPin = validatePinFormat(args.newPin, 'PIN nuevo');
    if (currentPin === newPin) {
      throw new ConvexError({
        code: 'INVALID_ARGUMENT',
        message: 'El nuevo PIN debe ser diferente al PIN actual.',
      });
    }

    const user = await ctx.db.get(identity.userId);
    if (!user) {
      throw new ConvexError({ code: 'NOT_FOUND', message: 'Usuario no encontrado.' });
    }

    const validCurrent = await verifyPinHash(currentPin, user.pinHash, user.pinSalt);
    if (!validCurrent) {
      throw new ConvexError({
        code: 'INVALID_CREDENTIALS',
        message: 'El PIN actual es incorrecto.',
      });
    }

    const { pinHash, pinSalt } = await hashPin(newPin);
    await ctx.db.patch(user._id, {
      pinHash,
      pinSalt,
      mustChangePin: false,
      updatedAt: Date.now(),
    });

    return { changed: true };
  },
});

export const logoutSession = mutation({
  args: {
    sessionToken: v.string(),
  },
  handler: async (ctx, args) => {
    const trimmed = args.sessionToken.trim();
    if (!trimmed) return { loggedOut: true };
    const tokenHash = await sha256Hex(trimmed);
    const session = await ctx.db
      .query('sessions')
      .withIndex('by_token_hash', (q) => q.eq('tokenHash', tokenHash))
      .unique();
    if (session && session.revokedAt === undefined) {
      await ctx.db.patch(session._id, { revokedAt: Date.now() });
    }
    return { loggedOut: true };
  },
});

const RECOVERY_REQUEST_COOLDOWN_MS = 10 * 60 * 1000;

export const requestPinReset = mutation({
  args: {
    username: v.string(),
    installationId: v.string(),
    deviceName: v.string(),
    note: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const username = validateUsername(args.username);
    const installationId = requireNonEmptyString(args.installationId, 'installationId', 120);
    const deviceName = requireNonEmptyString(args.deviceName, 'deviceName', 120);
    const note = args.note?.trim() ? requireNonEmptyString(args.note, 'nota', 240) : undefined;
    const now = Date.now();

    const genericMessage =
      'Si la cuenta existe y está activa, la solicitud quedó registrada para que el Administrador emita tu código de recuperación.';

    const user = await ctx.db
      .query('users')
      .withIndex('by_username', (q) => q.eq('username', username))
      .unique();

    if (!user || !user.isActive) {
      return { submitted: true, message: genericMessage };
    }

    const existingRequests = await ctx.db
      .query('pinRecoveryRequests')
      .withIndex('by_user', (q) => q.eq('userId', user._id))
      .collect();

    const recentPending = existingRequests.find(
      (r) => r.status === 'PENDING' && now - r.createdAt < RECOVERY_REQUEST_COOLDOWN_MS
    );

    if (recentPending) {
      await ctx.db.patch(recentPending._id, {
        installationId,
        deviceName,
        note: note ?? recentPending.note,
      });
    } else {
      await ctx.db.insert('pinRecoveryRequests', {
        userId: user._id,
        username: user.username,
        userDisplayName: user.displayName,
        userRole: user.role,
        installationId,
        deviceName,
        note,
        status: 'PENDING',
        createdAt: now,
      });
    }

    return { submitted: true, message: genericMessage };
  },
});

export const resetPinWithRecoveryCode = mutation({
  args: {
    username: v.string(),
    recoveryCode: v.string(),
    newPin: v.string(),
    installationId: v.string(),
  },
  handler: async (ctx, args) => {
    const username = validateUsername(args.username);
    const rawCode = requireNonEmptyString(args.recoveryCode, 'código de recuperación', 120);
    const normalizedCode = normalizeRecoveryCode(rawCode);
    const newPin = validatePinFormat(args.newPin, 'nuevo PIN');
    requireNonEmptyString(args.installationId, 'installationId', 120);
    const now = Date.now();

    const policy = (await ctx.db
      .query('securityPolicies')
      .withIndex('by_key', (q) => q.eq('key', 'default'))
      .unique()) ?? {
      defaultMaxDevicesPerUser: DEFAULT_MAX_DEVICES_PER_USER,
      sessionTtlMs: DEFAULT_SESSION_TTL_MS,
      maxFailedPinAttempts: DEFAULT_MAX_FAILED_ATTEMPTS,
      lockoutDurationMs: DEFAULT_LOCKOUT_MS,
    };

    const user = await ctx.db
      .query('users')
      .withIndex('by_username', (q) => q.eq('username', username))
      .unique();

    if (!user) {
      throw new ConvexError({
        code: 'INVALID_CREDENTIALS',
        message: 'Usuario o código de recuperación inválido.',
      });
    }

    if (!user.isActive) {
      throw new ConvexError({
        code: 'FORBIDDEN',
        message: 'Esta cuenta está desactivada. Contacta al administrador.',
      });
    }

    if (user.lockedUntil !== undefined && user.lockedUntil > now) {
      const remainingSeconds = Math.ceil((user.lockedUntil - now) / 1000);
      throw new ConvexError({
        code: 'RATE_LIMITED',
        message: `Cuenta bloqueada temporalmente. Intenta nuevamente en ${remainingSeconds} segundos.`,
      });
    }

    let matchedTokenId: typeof user._id | null = null;
    let codeAccepted = false;

    if (normalizedCode.length >= 6) {
      const codeHash = await sha256Hex(normalizedCode);
      const userTokens = await ctx.db
        .query('pinRecoveryTokens')
        .withIndex('by_user', (q) => q.eq('userId', user._id))
        .collect();
      const matchingToken = userTokens.find(
        (t) =>
          t.usedAt === undefined &&
          t.expiresAt > now &&
          constantTimeEqualHex(t.codeHash, codeHash)
      );
      if (matchingToken) {
        codeAccepted = true;
        matchedTokenId = matchingToken._id as unknown as typeof user._id;
      }
    }

    if (!codeAccepted && user.role === 'ADMINISTRADOR') {
      const serverRecoveryKey =
        readConvexEnv('ADMIN_RECOVERY_KEY')?.trim() ||
        readConvexEnv('ADMIN_BOOTSTRAP_KEY')?.trim();
      if (serverRecoveryKey) {
        const providedDigest = await sha256Hex(rawCode);
        const expectedDigest = await sha256Hex(serverRecoveryKey);
        if (constantTimeEqualHex(providedDigest, expectedDigest)) {
          codeAccepted = true;
        }
      }
    }

    if (!codeAccepted) {
      const nextAttempts = user.failedAttempts + 1;
      const shouldLock = nextAttempts >= policy.maxFailedPinAttempts;
      await ctx.db.patch(user._id, {
        failedAttempts: shouldLock ? 0 : nextAttempts,
        lockedUntil: shouldLock ? now + policy.lockoutDurationMs : undefined,
        updatedAt: now,
      });
      if (shouldLock) {
        const lockMinutes = Math.ceil(policy.lockoutDurationMs / 60000);
        throw new ConvexError({
          code: 'RATE_LIMITED',
          message: `Demasiados intentos inválidos. Cuenta bloqueada por ${lockMinutes} minutos.`,
        });
      }
      const remaining = policy.maxFailedPinAttempts - nextAttempts;
      throw new ConvexError({
        code: 'INVALID_CREDENTIALS',
        message: `Código de recuperación inválido o vencido. Te quedan ${remaining} intento(s).`,
      });
    }

    const { pinHash, pinSalt } = await hashPin(newPin);
    await ctx.db.patch(user._id, {
      pinHash,
      pinSalt,
      failedAttempts: 0,
      lockedUntil: undefined,
      mustChangePin: false,
      updatedAt: now,
    });

    if (matchedTokenId) {
      await ctx.db.patch(matchedTokenId as never, { usedAt: now } as never);
    }

    // Invalidate all remaining unused recovery tokens & pending requests for this user
    const allTokens = await ctx.db
      .query('pinRecoveryTokens')
      .withIndex('by_user', (q) => q.eq('userId', user._id))
      .collect();
    for (const tok of allTokens) {
      if (tok.usedAt === undefined) {
        await ctx.db.patch(tok._id, { usedAt: now });
      }
    }

    const pendingRequests = await ctx.db
      .query('pinRecoveryRequests')
      .withIndex('by_user', (q) => q.eq('userId', user._id))
      .collect();
    for (const req of pendingRequests) {
      if (req.status === 'PENDING') {
        await ctx.db.patch(req._id, {
          status: 'COMPLETED',
          resolvedAt: now,
        });
      }
    }

    // Revoke existing sessions so old sessions cannot remain active after reset
    const sessions = await ctx.db
      .query('sessions')
      .withIndex('by_user', (q) => q.eq('userId', user._id))
      .collect();
    for (const s of sessions) {
      if (s.revokedAt === undefined) {
        await ctx.db.patch(s._id, { revokedAt: now });
      }
    }

    return {
      reset: true,
      username: user.username,
    };
  },
});

/**
 * CLI-only emergency recovery code generator (30 minutes TTL) in case the
 * sole ADMINISTRADOR forgets their PIN.
 */
export const createEmergencyRecoveryCode = internalMutation({
  args: {
    username: v.optional(v.string()),
    ttlMinutes: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const username = validateUsername(args.username ?? 'adminp');
    const user = await ctx.db
      .query('users')
      .withIndex('by_username', (q) => q.eq('username', username))
      .unique();
    if (!user || !user.isActive) {
      throw new ConvexError({
        code: 'NOT_FOUND',
        message: `Usuario activo "${username}" no encontrado.`,
      });
    }

    const now = Date.now();
    const ttlMinutes = Math.min(Math.max(Math.round(args.ttlMinutes ?? 30), 5), 1440);
    const expiresAt = now + ttlMinutes * 60 * 1000;
    const { formatted, normalized } = generateRecoveryCode();
    const codeHash = await sha256Hex(normalized);

    await ctx.db.insert('pinRecoveryTokens', {
      userId: user._id,
      codeHash,
      expiresAt,
      createdAt: now,
    });

    return {
      username: user.username,
      recoveryCode: formatted,
      expiresAt,
    };
  },
});

export const syncAdminCredentials = internalMutation({
  args: {
    pin: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const targetPin = validatePinFormat(args.pin ?? '2233', 'pin');
    const { pinHash, pinSalt } = await hashPin(targetPin);
    const now = Date.now();

    const users = await ctx.db.query('users').collect();
    const existingAdmin =
      users.find((u) => u.username.toLowerCase() === 'adminp') ??
      users.find((u) => u.role === 'ADMINISTRADOR');

    if (!existingAdmin) {
      const adminId = await ctx.db.insert('users', {
        username: 'adminp',
        displayName: 'Administrador Principal',
        pinHash,
        pinSalt,
        role: 'ADMINISTRADOR',
        permissions: defaultPermissionsForRole('ADMINISTRADOR'),
        isActive: true,
        failedAttempts: 0,
        mustChangePin: false,
        createdAt: now,
        updatedAt: now,
      });
      return { action: 'created', adminId, username: 'adminp' };
    }

    await ctx.db.patch(existingAdmin._id, {
      username: 'adminp',
      pinHash,
      pinSalt,
      isActive: true,
      failedAttempts: 0,
      lockedUntil: undefined,
      updatedAt: now,
    });

    return { action: 'updated', adminId: existingAdmin._id, username: 'adminp' };
  },
});
