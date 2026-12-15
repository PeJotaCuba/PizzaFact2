import { ConvexError, v } from 'convex/values';
import { mutation, query } from './_generated/server';
import { requireModulePermission } from './lib/auth';
import {
  normalizeOptionalString,
  requireNonEmptyString,
  validateHttpUrl,
  validatePhoneDigits,
  validateSafeImageRef,
} from './lib/validators';

export const getSiteSettings = query({
  args: {},
  handler: async (ctx) => {
    return await ctx.db
      .query('siteSettings')
      .withIndex('by_key', (q) => q.eq('key', 'default'))
      .unique();
  },
});

export const getSiteSettingsAdmin = query({
  args: {
    sessionToken: v.optional(v.string()),
    installationId: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    await requireModulePermission(ctx, {
      sessionToken: args.sessionToken,
      installationId: args.installationId,
      module: 'siteSettings',
      operation: 'read',
    });
    return await ctx.db
      .query('siteSettings')
      .withIndex('by_key', (q) => q.eq('key', 'default'))
      .unique();
  },
});

export const updateSiteSettings = mutation({
  args: {
    sessionToken: v.optional(v.string()),
    installationId: v.optional(v.string()),
    businessName: v.optional(v.string()),
    shortName: v.optional(v.string()),
    heroHeadline: v.optional(v.string()),
    address: v.optional(v.union(v.string(), v.null())),
    city: v.optional(v.string()),
    country: v.optional(v.string()),
    locationLabel: v.optional(v.string()),
    orderPhone: v.optional(v.string()),
    whatsappCountryCode: v.optional(v.string()),
    facebookName: v.optional(v.string()),
    facebookUrl: v.optional(v.string()),
    currency: v.optional(v.string()),
    publicUrl: v.optional(v.string()),
    brandAssets: v.optional(
      v.object({
        logo: v.string(),
        heroLogo: v.string(),
        bannerImage: v.string(),
        bannerImageSmall: v.string(),
        developerLogo: v.string(),
        ogImage: v.string(),
      })
    ),
  },
  handler: async (ctx, args) => {
    await requireModulePermission(ctx, {
      sessionToken: args.sessionToken,
      installationId: args.installationId,
      module: 'siteSettings',
      operation: 'update',
    });

    const existing = await ctx.db
      .query('siteSettings')
      .withIndex('by_key', (q) => q.eq('key', 'default'))
      .unique();

    if (!existing) {
      throw new ConvexError({
        code: 'FAILED_PRECONDITION',
        message:
          'La configuración general aún no ha sido inicializada. Ejecuta primero la migración inicial.',
      });
    }

    const nextOrderPhone =
      args.orderPhone !== undefined
        ? validatePhoneDigits(args.orderPhone, 'orderPhone')
        : existing.orderPhone;

    const nextCountryCode =
      args.whatsappCountryCode !== undefined
        ? validatePhoneDigits(args.whatsappCountryCode, 'whatsappCountryCode').slice(0, 4)
        : existing.whatsappCountryCode;

    const nextAddress =
      args.address === null
        ? undefined
        : args.address !== undefined
          ? normalizeOptionalString(args.address, 'address', 240)
          : existing.address;

    const nextBrandAssets = args.brandAssets
      ? {
          logo: validateSafeImageRef(args.brandAssets.logo, 'brandAssets.logo'),
          heroLogo: validateSafeImageRef(args.brandAssets.heroLogo, 'brandAssets.heroLogo'),
          bannerImage: validateSafeImageRef(
            args.brandAssets.bannerImage,
            'brandAssets.bannerImage'
          ),
          bannerImageSmall: validateSafeImageRef(
            args.brandAssets.bannerImageSmall,
            'brandAssets.bannerImageSmall'
          ),
          developerLogo: validateSafeImageRef(
            args.brandAssets.developerLogo,
            'brandAssets.developerLogo'
          ),
          ogImage: validateSafeImageRef(args.brandAssets.ogImage, 'brandAssets.ogImage'),
        }
      : existing.brandAssets;

    await ctx.db.patch(existing._id, {
      businessName:
        args.businessName !== undefined
          ? requireNonEmptyString(args.businessName, 'businessName', 140)
          : existing.businessName,
      shortName:
        args.shortName !== undefined
          ? requireNonEmptyString(args.shortName, 'shortName', 80)
          : existing.shortName,
      heroHeadline:
        args.heroHeadline !== undefined
          ? requireNonEmptyString(args.heroHeadline, 'heroHeadline', 200)
          : existing.heroHeadline,
      address: nextAddress,
      city:
        args.city !== undefined
          ? requireNonEmptyString(args.city, 'city', 80)
          : existing.city,
      country:
        args.country !== undefined
          ? requireNonEmptyString(args.country, 'country', 80)
          : existing.country,
      locationLabel:
        args.locationLabel !== undefined
          ? requireNonEmptyString(args.locationLabel, 'locationLabel', 120)
          : existing.locationLabel,
      orderPhone: nextOrderPhone,
      whatsappCountryCode: nextCountryCode,
      whatsappNumber: `${nextCountryCode}${nextOrderPhone}`,
      facebookName:
        args.facebookName !== undefined
          ? requireNonEmptyString(args.facebookName, 'facebookName', 140)
          : existing.facebookName,
      facebookUrl:
        args.facebookUrl !== undefined
          ? validateHttpUrl(args.facebookUrl, 'facebookUrl')
          : existing.facebookUrl,
      currency:
        args.currency !== undefined
          ? requireNonEmptyString(args.currency, 'currency', 10).toUpperCase()
          : existing.currency,
      publicUrl:
        args.publicUrl !== undefined
          ? validateHttpUrl(args.publicUrl, 'publicUrl')
          : existing.publicUrl,
      brandAssets: nextBrandAssets,
      updatedAt: Date.now(),
    });

    return await ctx.db.get(existing._id);
  },
});
