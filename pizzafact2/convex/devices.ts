import { ConvexError, v } from 'convex/values';
import { internalMutation, mutation, query } from './_generated/server';
import { requireModulePermission } from './lib/auth';
import { requirePositiveInteger } from './lib/validators';

export const listDevices = query({
  args: {
    sessionToken: v.optional(v.string()),
    installationId: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    await requireModulePermission(ctx, {
      sessionToken: args.sessionToken,
      installationId: args.installationId,
      module: 'devices',
      operation: 'read',
    });

    const [devices, users, policy] = await Promise.all([
      ctx.db.query('devices').collect(),
      ctx.db.query('users').collect(),
      ctx.db
        .query('securityPolicies')
        .withIndex('by_key', (q) => q.eq('key', 'default'))
        .unique(),
    ]);

    const userById = new Map(users.map((u) => [u._id, u]));

    const resolvedPolicy = policy
      ? {
          ...policy,
          defaultMaxDevicesPerUser: policy.customizedByUser
            ? policy.defaultMaxDevicesPerUser
            : Math.max(3, policy.defaultMaxDevicesPerUser),
        }
      : {
          defaultMaxDevicesPerUser: 3,
          sessionTtlMs: 7 * 24 * 60 * 60 * 1000,
          maxFailedPinAttempts: 5,
          lockoutDurationMs: 15 * 60 * 1000,
        };

    return {
      policy: resolvedPolicy,
      devices: devices
        .sort((a, b) => b.lastSeenAt - a.lastSeenAt)
        .map((d) => {
          const owner = userById.get(d.userId);
          return {
            _id: d._id,
            installationId: d.installationId,
            userId: d.userId,
            username: owner?.username ?? 'desconocido',
            userDisplayName: owner?.displayName ?? 'Usuario',
            userRole: owner?.role ?? 'DEPENDIENTE',
            deviceName: d.deviceName,
            platform: d.platform,
            appVersion: d.appVersion,
            isAuthorized: d.isAuthorized,
            lastSeenAt: d.lastSeenAt,
            revokedAt: d.revokedAt,
            createdAt: d.createdAt,
          };
        }),
    };
  },
});

export const revokeDevice = mutation({
  args: {
    sessionToken: v.optional(v.string()),
    installationId: v.optional(v.string()),
    deviceId: v.id('devices'),
  },
  handler: async (ctx, args) => {
    await requireModulePermission(ctx, {
      sessionToken: args.sessionToken,
      installationId: args.installationId,
      module: 'devices',
      operation: 'update',
    });

    const device = await ctx.db.get(args.deviceId);
    if (!device) {
      throw new ConvexError({ code: 'NOT_FOUND', message: 'Dispositivo no encontrado.' });
    }

    const now = Date.now();
    await ctx.db.patch(device._id, {
      isAuthorized: false,
      revokedAt: now,
    });

    const sessions = await ctx.db
      .query('sessions')
      .withIndex('by_device', (q) => q.eq('deviceId', device._id))
      .collect();
    for (const s of sessions) {
      if (s.revokedAt === undefined) {
        await ctx.db.patch(s._id, { revokedAt: now });
      }
    }

    return { revoked: true };
  },
});

export const authorizeDevice = mutation({
  args: {
    sessionToken: v.optional(v.string()),
    installationId: v.optional(v.string()),
    deviceId: v.id('devices'),
  },
  handler: async (ctx, args) => {
    await requireModulePermission(ctx, {
      sessionToken: args.sessionToken,
      installationId: args.installationId,
      module: 'devices',
      operation: 'update',
    });

    const device = await ctx.db.get(args.deviceId);
    if (!device) {
      throw new ConvexError({ code: 'NOT_FOUND', message: 'Dispositivo no encontrado.' });
    }

    const user = await ctx.db.get(device.userId);
    const policy = await ctx.db
      .query('securityPolicies')
      .withIndex('by_key', (q) => q.eq('key', 'default'))
      .unique();

    const policyLimit = policy?.customizedByUser
      ? (policy?.defaultMaxDevicesPerUser ?? 3)
      : Math.max(3, policy?.defaultMaxDevicesPerUser ?? 3);
    const maxDevices = user?.maxDevices ?? policyLimit;
    const activeDevices = (
      await ctx.db
        .query('devices')
        .withIndex('by_user', (q) => q.eq('userId', device.userId))
        .collect()
    ).filter((d) => d._id !== device._id && d.isAuthorized && d.revokedAt === undefined);

    if (activeDevices.length >= maxDevices) {
      throw new ConvexError({
        code: 'DEVICE_LIMIT_REACHED',
        message: `Este usuario ya alcanzó su límite de ${maxDevices} dispositivo(s) autorizado(s).`,
      });
    }

    await ctx.db.patch(device._id, {
      isAuthorized: true,
      revokedAt: undefined,
      lastSeenAt: Date.now(),
    });

    return { authorized: true };
  },
});

export const updateSecurityPolicy = mutation({
  args: {
    sessionToken: v.optional(v.string()),
    installationId: v.optional(v.string()),
    defaultMaxDevicesPerUser: v.number(),
    maxFailedPinAttempts: v.optional(v.number()),
    lockoutMinutes: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    await requireModulePermission(ctx, {
      sessionToken: args.sessionToken,
      installationId: args.installationId,
      module: 'devices',
      operation: 'update',
    });

    const defaultMaxDevicesPerUser = requirePositiveInteger(
      args.defaultMaxDevicesPerUser,
      'defaultMaxDevicesPerUser'
    );
    const maxFailedPinAttempts =
      args.maxFailedPinAttempts !== undefined
        ? requirePositiveInteger(args.maxFailedPinAttempts, 'maxFailedPinAttempts')
        : 5;
    const lockoutMinutes =
      args.lockoutMinutes !== undefined
        ? requirePositiveInteger(args.lockoutMinutes, 'lockoutMinutes')
        : 15;

    const existing = await ctx.db
      .query('securityPolicies')
      .withIndex('by_key', (q) => q.eq('key', 'default'))
      .unique();

    const now = Date.now();
    const payload = {
      key: 'default',
      defaultMaxDevicesPerUser,
      sessionTtlMs: existing?.sessionTtlMs ?? 7 * 24 * 60 * 60 * 1000,
      maxFailedPinAttempts,
      lockoutDurationMs: lockoutMinutes * 60 * 1000,
      customizedByUser: true,
      updatedAt: now,
    };

    if (existing) {
      await ctx.db.patch(existing._id, payload);
    } else {
      await ctx.db.insert('securityPolicies', payload);
    }

    return payload;
  },
});

/**
 * One-time administrative CLI cleanup to remove legacy UUID device records
 * (prior to adopting the `DVC-XXXXXX` format) and their sessions.
 */
export const purgeLegacyNonDvcDevices = internalMutation({
  args: {},
  handler: async (ctx) => {
    const devices = await ctx.db.query('devices').collect();
    let removedDevices = 0;
    let removedSessions = 0;

    for (const device of devices) {
      if (!/^DVC-[A-Z0-9]{6}$/.test(device.installationId)) {
        const sessions = await ctx.db
          .query('sessions')
          .withIndex('by_device', (q) => q.eq('deviceId', device._id))
          .collect();
        for (const session of sessions) {
          await ctx.db.delete(session._id);
          removedSessions++;
        }
        await ctx.db.delete(device._id);
        removedDevices++;
      }
    }

    return { removedDevices, removedSessions };
  },
});

export const removeDeviceByInstallationId = internalMutation({
  args: {
    installationId: v.string(),
  },
  handler: async (ctx, args) => {
    const matches = await ctx.db
      .query('devices')
      .withIndex('by_installation', (q) => q.eq('installationId', args.installationId))
      .collect();

    let removedSessions = 0;
    for (const device of matches) {
      const sessions = await ctx.db
        .query('sessions')
        .withIndex('by_device', (q) => q.eq('deviceId', device._id))
        .collect();
      for (const session of sessions) {
        await ctx.db.delete(session._id);
        removedSessions++;
      }
      await ctx.db.delete(device._id);
    }

    return { removedDevices: matches.length, removedSessions };
  },
});
