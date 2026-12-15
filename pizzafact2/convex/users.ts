import { ConvexError, v } from 'convex/values';
import { internalMutation, mutation, query } from './_generated/server';
import { requireModulePermission } from './lib/auth';
import { generateRecoveryCode, hashPin, sha256Hex } from './lib/crypto';
import { normalizePermissionsForRole, type UserRole } from './lib/permissions';
import { requireNonEmptyString, requirePositiveInteger } from './lib/validators';
import { permissionsMapValidator } from './schema';

const roleValidator = v.union(
  v.literal('ADMINISTRADOR'),
  v.literal('GERENTE'),
  v.literal('DEPENDIENTE')
);

function validateUsername(username: string): string {
  const normalized = username.trim().toLowerCase();
  if (!/^[a-z0-9._-]{3,32}$/.test(normalized)) {
    throw new ConvexError({
      code: 'INVALID_ARGUMENT',
      message: 'El usuario debe tener 3-32 caracteres alfanuméricos o . _ -.',
    });
  }
  return normalized;
}

function validatePin(pin: string): string {
  const trimmed = pin.trim();
  if (!/^\d{4,12}$/.test(trimmed)) {
    throw new ConvexError({
      code: 'INVALID_ARGUMENT',
      message: 'El PIN debe tener entre 4 y 12 dígitos.',
    });
  }
  return trimmed;
}

export const listUsers = query({
  args: {
    sessionToken: v.optional(v.string()),
    installationId: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    await requireModulePermission(ctx, {
      sessionToken: args.sessionToken,
      installationId: args.installationId,
      module: 'users',
      operation: 'read',
    });

    const users = await ctx.db.query('users').collect();
    return users
      .sort((a, b) => a.createdAt - b.createdAt)
      .map((u) => ({
        _id: u._id,
        username: u.username,
        displayName: u.displayName,
        role: u.role,
        permissions: normalizePermissionsForRole(u.role, u.permissions),
        isActive: u.isActive,
        maxDevices: u.maxDevices,
        mustChangePin: u.mustChangePin,
        createdAt: u.createdAt,
        updatedAt: u.updatedAt,
      }));
  },
});

export const createUser = mutation({
  args: {
    sessionToken: v.optional(v.string()),
    installationId: v.optional(v.string()),
    username: v.string(),
    displayName: v.string(),
    pin: v.string(),
    role: roleValidator,
    permissions: v.optional(permissionsMapValidator),
    maxDevices: v.optional(v.number()),
    isActive: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    await requireModulePermission(ctx, {
      sessionToken: args.sessionToken,
      installationId: args.installationId,
      module: 'users',
      operation: 'create',
    });

    const username = validateUsername(args.username);
    const existing = await ctx.db
      .query('users')
      .withIndex('by_username', (q) => q.eq('username', username))
      .unique();
    if (existing) {
      throw new ConvexError({
        code: 'ALREADY_EXISTS',
        message: `Ya existe un usuario con el nombre "${username}".`,
      });
    }

    const displayName = requireNonEmptyString(args.displayName, 'nombre', 100);
    const pin = validatePin(args.pin);
    const { pinHash, pinSalt } = await hashPin(pin);
    const role = args.role as UserRole;
    const permissions = normalizePermissionsForRole(role, args.permissions);
    const maxDevices =
      args.maxDevices !== undefined
        ? requirePositiveInteger(args.maxDevices, 'maxDevices')
        : undefined;
    const now = Date.now();

    const userId = await ctx.db.insert('users', {
      username,
      displayName,
      pinHash,
      pinSalt,
      role,
      permissions,
      isActive: args.isActive ?? true,
      maxDevices,
      failedAttempts: 0,
      mustChangePin: true,
      createdAt: now,
      updatedAt: now,
    });

    return { userId, username };
  },
});

export const updateUser = mutation({
  args: {
    sessionToken: v.optional(v.string()),
    installationId: v.optional(v.string()),
    userId: v.id('users'),
    displayName: v.optional(v.string()),
    role: v.optional(roleValidator),
    permissions: v.optional(permissionsMapValidator),
    newPin: v.optional(v.string()),
    maxDevices: v.optional(v.union(v.number(), v.null())),
    isActive: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    await requireModulePermission(ctx, {
      sessionToken: args.sessionToken,
      installationId: args.installationId,
      module: 'users',
      operation: 'update',
    });

    const target = await ctx.db.get(args.userId);
    if (!target) {
      throw new ConvexError({ code: 'NOT_FOUND', message: 'Usuario no encontrado.' });
    }

    const nextRole = (args.role ?? target.role) as UserRole;
    const nextActive = args.isActive ?? target.isActive;

    if (target.role === 'ADMINISTRADOR' && (nextRole !== 'ADMINISTRADOR' || !nextActive)) {
      const allUsers = await ctx.db.query('users').collect();
      const otherActiveAdmins = allUsers.filter(
        (u) => u._id !== target._id && u.role === 'ADMINISTRADOR' && u.isActive
      );
      if (otherActiveAdmins.length === 0) {
        throw new ConvexError({
          code: 'FAILED_PRECONDITION',
          message: 'Debe existir al menos un administrador activo en el sistema.',
        });
      }
    }

    const nextPermissions = normalizePermissionsForRole(
      nextRole,
      args.permissions ?? target.permissions
    );

    let nextPinHash = target.pinHash;
    let nextPinSalt = target.pinSalt;
    let nextMustChangePin = target.mustChangePin;

    if (args.newPin !== undefined && args.newPin.trim().length > 0) {
      const validatedPin = validatePin(args.newPin);
      const hashed = await hashPin(validatedPin);
      nextPinHash = hashed.pinHash;
      nextPinSalt = hashed.pinSalt;
      nextMustChangePin = true;
    }

    const nextMaxDevices =
      args.maxDevices === null
        ? undefined
        : args.maxDevices !== undefined
          ? requirePositiveInteger(args.maxDevices, 'maxDevices')
          : target.maxDevices;

    const now = Date.now();
    await ctx.db.patch(target._id, {
      displayName:
        args.displayName !== undefined
          ? requireNonEmptyString(args.displayName, 'nombre', 100)
          : target.displayName,
      role: nextRole,
      permissions: nextPermissions,
      pinHash: nextPinHash,
      pinSalt: nextPinSalt,
      mustChangePin: nextMustChangePin,
      maxDevices: nextMaxDevices,
      isActive: nextActive,
      updatedAt: now,
    });

    if (!nextActive) {
      const userSessions = await ctx.db
        .query('sessions')
        .withIndex('by_user', (q) => q.eq('userId', target._id))
        .collect();
      for (const s of userSessions) {
        if (s.revokedAt === undefined) {
          await ctx.db.patch(s._id, { revokedAt: now });
        }
      }
    }

    return { updated: true };
  },
});

export const toggleUserActive = mutation({
  args: {
    sessionToken: v.optional(v.string()),
    installationId: v.optional(v.string()),
    userId: v.id('users'),
    isActive: v.boolean(),
  },
  handler: async (ctx, args) => {
    await requireModulePermission(ctx, {
      sessionToken: args.sessionToken,
      installationId: args.installationId,
      module: 'users',
      operation: 'update',
    });

    const target = await ctx.db.get(args.userId);
    if (!target) {
      throw new ConvexError({ code: 'NOT_FOUND', message: 'Usuario no encontrado.' });
    }

    if (target.role === 'ADMINISTRADOR' && !args.isActive) {
      const allUsers = await ctx.db.query('users').collect();
      const otherActiveAdmins = allUsers.filter(
        (u) => u._id !== target._id && u.role === 'ADMINISTRADOR' && u.isActive
      );
      if (otherActiveAdmins.length === 0) {
        throw new ConvexError({
          code: 'FAILED_PRECONDITION',
          message: 'No puedes desactivar al único administrador activo.',
        });
      }
    }

    const now = Date.now();
    await ctx.db.patch(target._id, {
      isActive: args.isActive,
      updatedAt: now,
    });

    if (!args.isActive) {
      const userSessions = await ctx.db
        .query('sessions')
        .withIndex('by_user', (q) => q.eq('userId', target._id))
        .collect();
      for (const s of userSessions) {
        if (s.revokedAt === undefined) {
          await ctx.db.patch(s._id, { revokedAt: now });
        }
      }
    }

    return { isActive: args.isActive };
  },
});

/**
 * Synchronizes stored permissions on existing users to match the strict
 * ADMINISTRADOR (system-only) / GERENTE (business-only) / DEPENDIENTE rules
 * without altering usernames, PIN hashes, or creating/deleting accounts.
 */
export const syncSystemRolePermissions = internalMutation({
  args: {},
  handler: async (ctx) => {
    const users = await ctx.db.query('users').collect();
    let updated = 0;
    const now = Date.now();
    for (const user of users) {
      const normalized = normalizePermissionsForRole(user.role, user.permissions);
      await ctx.db.patch(user._id, {
        permissions: normalized,
        updatedAt: now,
      });
      updated++;
    }
    return { updated };
  },
});

export const listPinRecoveryRequests = query({
  args: {
    sessionToken: v.optional(v.string()),
    installationId: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    await requireModulePermission(ctx, {
      sessionToken: args.sessionToken,
      installationId: args.installationId,
      module: 'users',
      operation: 'read',
    });

    const requests = await ctx.db
      .query('pinRecoveryRequests')
      .withIndex('by_status', (q) => q.eq('status', 'PENDING'))
      .collect();

    return requests.sort((a, b) => b.createdAt - a.createdAt);
  },
});

export const issuePinRecoveryCode = mutation({
  args: {
    sessionToken: v.optional(v.string()),
    installationId: v.optional(v.string()),
    userId: v.id('users'),
    ttlMinutes: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const identity = await requireModulePermission(ctx, {
      sessionToken: args.sessionToken,
      installationId: args.installationId,
      module: 'users',
      operation: 'update',
    });

    const target = await ctx.db.get(args.userId);
    if (!target) {
      throw new ConvexError({ code: 'NOT_FOUND', message: 'Usuario no encontrado.' });
    }
    if (!target.isActive) {
      throw new ConvexError({
        code: 'FAILED_PRECONDITION',
        message: 'Activa la cuenta antes de generar un código de recuperación.',
      });
    }

    const now = Date.now();
    const existingTokens = await ctx.db
      .query('pinRecoveryTokens')
      .withIndex('by_user', (q) => q.eq('userId', target._id))
      .collect();
    for (const tok of existingTokens) {
      if (tok.usedAt === undefined) {
        await ctx.db.patch(tok._id, { usedAt: now });
      }
    }

    const ttlMinutes = Math.min(Math.max(Math.round(args.ttlMinutes ?? 30), 5), 1440);
    const expiresAt = now + ttlMinutes * 60 * 1000;
    const { formatted, normalized } = generateRecoveryCode();
    const codeHash = await sha256Hex(normalized);

    await ctx.db.insert('pinRecoveryTokens', {
      userId: target._id,
      codeHash,
      expiresAt,
      issuedByUserId: identity.userId,
      createdAt: now,
    });

    const pending = await ctx.db
      .query('pinRecoveryRequests')
      .withIndex('by_user', (q) => q.eq('userId', target._id))
      .collect();
    for (const req of pending) {
      if (req.status === 'PENDING') {
        await ctx.db.patch(req._id, {
          status: 'COMPLETED',
          resolvedAt: now,
          resolvedByUserId: identity.userId,
        });
      }
    }

    return {
      username: target.username,
      displayName: target.displayName,
      recoveryCode: formatted,
      expiresAt,
    };
  },
});

export const dismissPinRecoveryRequest = mutation({
  args: {
    sessionToken: v.optional(v.string()),
    installationId: v.optional(v.string()),
    requestId: v.id('pinRecoveryRequests'),
  },
  handler: async (ctx, args) => {
    const identity = await requireModulePermission(ctx, {
      sessionToken: args.sessionToken,
      installationId: args.installationId,
      module: 'users',
      operation: 'update',
    });

    const req = await ctx.db.get(args.requestId);
    if (!req) {
      throw new ConvexError({ code: 'NOT_FOUND', message: 'Solicitud no encontrada.' });
    }

    await ctx.db.patch(req._id, {
      status: 'DISMISSED',
      resolvedAt: Date.now(),
      resolvedByUserId: identity.userId,
    });

    return { dismissed: true };
  },
});
