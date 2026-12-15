import { ConvexError, v } from 'convex/values';
import { mutation, query } from './_generated/server';
import { requireModulePermission } from './lib/auth';
import {
  requireNonEmptyString,
  requirePositiveInteger,
  validateHttpUrl,
} from './lib/validators';

export const listAppReleases = query({
  args: {
    sessionToken: v.optional(v.string()),
    installationId: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    await requireModulePermission(ctx, {
      sessionToken: args.sessionToken,
      installationId: args.installationId,
      module: 'updates',
      operation: 'read',
    });

    const releases = await ctx.db
      .query('appReleases')
      .withIndex('by_version_code')
      .order('desc')
      .collect();

    return await Promise.all(
      releases.map(async (rel) => ({
        ...rel,
        resolvedDownloadUrl: rel.apkStorageId
          ? (await ctx.storage.getUrl(rel.apkStorageId)) ?? rel.downloadUrl
          : rel.downloadUrl,
      }))
    );
  },
});

export const getLatestAppRelease = query({
  args: {},
  handler: async (ctx) => {
    const releases = await ctx.db
      .query('appReleases')
      .withIndex('by_version_code')
      .order('desc')
      .collect();

    const active = releases.find((r) => r.isActive);
    if (!active) return null;

    return {
      ...active,
      resolvedDownloadUrl: active.apkStorageId
        ? (await ctx.storage.getUrl(active.apkStorageId)) ?? active.downloadUrl
        : active.downloadUrl,
    };
  },
});

export const createAppRelease = mutation({
  args: {
    sessionToken: v.optional(v.string()),
    installationId: v.optional(v.string()),
    versionCode: v.number(),
    versionName: v.string(),
    releaseNotes: v.string(),
    downloadUrl: v.optional(v.string()),
    apkStorageId: v.optional(v.id('_storage')),
    isMandatory: v.optional(v.boolean()),
    isActive: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const identity = await requireModulePermission(ctx, {
      sessionToken: args.sessionToken,
      installationId: args.installationId,
      module: 'updates',
      operation: 'create',
    });

    const versionCode = requirePositiveInteger(args.versionCode, 'versionCode');
    const versionName = requireNonEmptyString(args.versionName, 'versionName', 40);
    const releaseNotes = requireNonEmptyString(args.releaseNotes, 'releaseNotes', 1000);
    const downloadUrl =
      args.downloadUrl && args.downloadUrl.trim().length > 0
        ? validateHttpUrl(args.downloadUrl, 'downloadUrl')
        : undefined;

    const existing = await ctx.db
      .query('appReleases')
      .withIndex('by_version_code', (q) => q.eq('versionCode', versionCode))
      .unique();
    if (existing) {
      throw new ConvexError({
        code: 'ALREADY_EXISTS',
        message: `Ya existe una versión registrada con versionCode ${versionCode}.`,
      });
    }

    const releaseId = await ctx.db.insert('appReleases', {
      versionCode,
      versionName,
      releaseNotes,
      downloadUrl,
      apkStorageId: args.apkStorageId,
      isMandatory: args.isMandatory ?? false,
      isActive: args.isActive ?? true,
      publishedAt: Date.now(),
      publishedByUserId: identity.userId,
    });

    return await ctx.db.get(releaseId);
  },
});

export const toggleAppReleaseActive = mutation({
  args: {
    sessionToken: v.optional(v.string()),
    installationId: v.optional(v.string()),
    releaseId: v.id('appReleases'),
    isActive: v.boolean(),
  },
  handler: async (ctx, args) => {
    await requireModulePermission(ctx, {
      sessionToken: args.sessionToken,
      installationId: args.installationId,
      module: 'updates',
      operation: 'update',
    });

    const existing = await ctx.db.get(args.releaseId);
    if (!existing) {
      throw new ConvexError({ code: 'NOT_FOUND', message: 'Versión no encontrada.' });
    }

    await ctx.db.patch(existing._id, { isActive: args.isActive });
    return await ctx.db.get(existing._id);
  },
});
