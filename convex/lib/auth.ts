import { ConvexError } from 'convex/values';
import type { MutationCtx, QueryCtx } from '../_generated/server';

export interface AdminIdentity {
  subject: string;
  tokenIdentifier: string;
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

/**
 * Enforces fail-closed server-side authorization for all administrative operations.
 *
 * Security model:
 * - Requires a verified Convex user identity (configured via `convex/auth.config.ts`
 *   with an OIDC/JWT provider for the Android admin app / web admin).
 * - Requires explicit authorization via either:
 *   1) `ADMIN_EMAILS` / `ADMIN_SUBJECTS` server environment variables configured in
 *      the Convex Dashboard, OR
 *   2) a verified custom `role: "admin"` claim on the identity token.
 * - Never trusts client flags, never uses deploy keys on clients, and always denies
 *   unauthenticated or non-admin callers.
 */
export async function requireAdmin(
  ctx: QueryCtx | MutationCtx
): Promise<AdminIdentity> {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) {
    throw new ConvexError({
      code: 'UNAUTHENTICATED',
      message:
        'Se requiere autenticación administrativa válida para ejecutar esta operación.',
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
      message:
        'Tu cuenta autenticada no tiene permisos de administrador configurados en Convex.',
    });
  }

  return {
    subject: identity.subject,
    tokenIdentifier: identity.tokenIdentifier,
    email: identity.email,
    name: identity.name,
  };
}
