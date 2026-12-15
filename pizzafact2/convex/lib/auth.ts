import { ConvexError } from 'convex/values';
import type { Id } from '../_generated/dataModel';
import type { MutationCtx, QueryCtx } from '../_generated/server';
import { sha256Hex } from './crypto';
import {
  hasModulePermission,
  type AdminModule,
  type ModuleOperation,
  type PermissionsMap,
  type UserRole,
} from './permissions';

export interface AdminIdentity {
  subject: string;
  tokenIdentifier: string;
  userId?: Id<'users'>;
  deviceId?: Id<'devices'>;
  username?: string;
  role: UserRole;
  permissions?: PermissionsMap;
  email?: string;
  name?: string;
}

function readConvexEnv(name: string): string | undefined {
  const proc = (
    globalThis as { process?: { env?: Record<string, string | undefined> } }
  ).process;
  return proc?.env?.[name];
}

function parseAllowlist(raw: string | undefined): Set<string> {
  if (!raw) return new Set();
  return new Set(
    raw
      .split(',')
      .map((entry) => entry.trim().toLowerCase())
      .filter((entry) => entry.length > 0)
  );
}

export async function resolveSessionIdentity(
  ctx: QueryCtx | MutationCtx,
  sessionToken: string,
  installationId?: string
): Promise<AdminIdentity> {
  const tokenTrimmed = sessionToken.trim();
  if (!tokenTrimmed) {
    throw new ConvexError({
      code: 'UNAUTHENTICATED',
      message: 'Sesión inválida. Inicia sesión nuevamente.',
    });
  }

  const tokenHash = await sha256Hex(tokenTrimmed);
  const session = await ctx.db
    .query('sessions')
    .withIndex('by_token_hash', (q) => q.eq('tokenHash', tokenHash))
    .unique();

  const now = Date.now();
  if (!session || session.revokedAt !== undefined || session.expiresAt <= now) {
    throw new ConvexError({
      code: 'SESSION_EXPIRED',
      message: 'Tu sesión ha expirado o fue cerrada. Inicia sesión nuevamente.',
    });
  }

  const user = await ctx.db.get(session.userId);
  if (!user || !user.isActive) {
    throw new ConvexError({
      code: 'FORBIDDEN',
      message: 'Tu usuario se encuentra desactivado.',
    });
  }

  const device = await ctx.db.get(session.deviceId);
  if (
    !device ||
    !device.isAuthorized ||
    device.revokedAt !== undefined ||
    (installationId !== undefined && device.installationId !== installationId.trim())
  ) {
    throw new ConvexError({
      code: 'DEVICE_REVOKED',
      message: 'Este dispositivo no está autorizado o su acceso fue revocado.',
    });
  }

  return {
    subject: user._id,
    tokenIdentifier: `pin:${user.username}`,
    userId: user._id,
    deviceId: device._id,
    username: user.username,
    role: user.role,
    permissions: user.permissions,
    name: user.displayName,
  };
}

/**
 * Enforces fail-closed server-side authorization using either:
 * 1) Android/Admin PIN session token + authorized device check, OR
 * 2) Verified Convex OIDC identity (for web admin / CLI tokens).
 */
export async function requireModulePermission(
  ctx: QueryCtx | MutationCtx,
  args: {
    sessionToken?: string;
    installationId?: string;
    module: AdminModule;
    operation: ModuleOperation;
  }
): Promise<AdminIdentity> {
  if (args.sessionToken !== undefined) {
    const identity = await resolveSessionIdentity(ctx, args.sessionToken, args.installationId);
    if (
      identity.permissions &&
      !hasModulePermission(identity.role, identity.permissions, args.module, args.operation)
    ) {
      throw new ConvexError({
        code: 'FORBIDDEN',
        message: 'No tienes permisos suficientes para realizar esta operación.',
      });
    }
    return identity;
  }

  const identity = await ctx.auth.getUserIdentity();
  if (!identity) {
    throw new ConvexError({
      code: 'UNAUTHENTICATED',
      message: 'Se requiere autenticación administrativa válida para ejecutar esta operación.',
    });
  }

  const allowedEmails = parseAllowlist(readConvexEnv('ADMIN_EMAILS'));
  const allowedSubjects = parseAllowlist(readConvexEnv('ADMIN_SUBJECTS'));
  const email =
    typeof identity.email === 'string' ? identity.email.trim().toLowerCase() : undefined;
  const subject = identity.subject.trim().toLowerCase();
  const customRole =
    typeof (identity as Record<string, unknown>).role === 'string'
      ? String((identity as Record<string, unknown>).role).trim().toLowerCase()
      : undefined;

  const isSubjectAllowed = allowedSubjects.has(subject);
  const isEmailAllowed = Boolean(email && allowedEmails.has(email));
  const hasAdminClaim = customRole === 'admin';

  if (!isSubjectAllowed && !isEmailAllowed && !hasAdminClaim) {
    throw new ConvexError({
      code: 'FORBIDDEN',
      message: 'Tu cuenta autenticada no tiene permisos de administrador configurados en Convex.',
    });
  }

  return {
    subject: identity.subject,
    tokenIdentifier: identity.tokenIdentifier,
    role: 'ADMINISTRADOR',
    email: identity.email,
    name: identity.name,
  };
}

export async function requireAdmin(
  ctx: QueryCtx | MutationCtx,
  sessionToken?: string,
  installationId?: string
): Promise<AdminIdentity> {
  return await requireModulePermission(ctx, {
    sessionToken,
    installationId,
    module: 'users',
    operation: 'update',
  });
}
