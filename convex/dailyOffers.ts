import { ConvexError, v } from 'convex/values';
import { mutation, query } from './_generated/server';
import { requireAdmin } from './lib/auth';
import {
  DEFAULT_CURRENCY,
  normalizeOptionalString,
  requireNonEmptyString,
  requirePositiveInteger,
  requirePositiveNumber,
  requireSortOrder,
  validateSafeImageRef,
  validateSlug,
} from './lib/validators';

export const getActiveDailyOffer = query({
  args: {},
  handler: async (ctx) => {
    const activeOffers = await ctx.db
      .query('dailyOffers')
      .withIndex('by_active', (q) => q.eq('isActive', true))
      .order('asc')
      .collect();

    const active = activeOffers[0];
    if (!active) return null;

    const menuItem = await ctx.db.get(active.menuItemId);
    return {
      ...active,
      menuItem,
    };
  },
});

export const listDailyOffers = query({
  args: {},
  handler: async (ctx) => {
    const offers = await ctx.db.query('dailyOffers').collect();
    return await Promise.all(
      offers
        .sort((a, b) => a.sortOrder - b.sortOrder)
        .map(async (offer) => ({
          ...offer,
          menuItem: await ctx.db.get(offer.menuItemId),
        }))
    );
  },
});

export const upsertDailyOffer = mutation({
  args: {
    key: v.string(),
    menuItemId: v.id('menuItems'),
    name: v.optional(v.string()),
    description: v.optional(v.string()),
    price: v.optional(v.number()),
    currency: v.optional(v.string()),
    categoryLabel: v.optional(v.string()),
    imageKey: v.optional(v.string()),
    image: v.optional(v.string()),
    imageSmall: v.optional(v.string()),
    imageWidth: v.optional(v.number()),
    imageHeight: v.optional(v.number()),
    storageId: v.optional(v.id('_storage')),
    tag: v.optional(v.union(v.string(), v.null())),
    badgeText: v.optional(v.string()),
    eyebrowLabel: v.optional(v.string()),
    locationBadge: v.optional(v.string()),
    ctaSubtitle: v.optional(v.string()),
    isActive: v.optional(v.boolean()),
    sortOrder: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);

    const key = validateSlug(args.key, 'key');
    const menuItem = await ctx.db.get(args.menuItemId);
    if (!menuItem) {
      throw new ConvexError({
        code: 'NOT_FOUND',
        message: 'El producto seleccionado para la oferta del día no existe.',
      });
    }

    const existing = await ctx.db
      .query('dailyOffers')
      .withIndex('by_key', (q) => q.eq('key', key))
      .unique();

    const shouldBeActive = args.isActive ?? existing?.isActive ?? true;
    const now = Date.now();

    if (shouldBeActive) {
      const allOffers = await ctx.db.query('dailyOffers').collect();
      for (const offer of allOffers) {
        if (offer.isActive && offer._id !== existing?._id) {
          await ctx.db.patch(offer._id, { isActive: false, updatedAt: now });
        }
      }
    }

    const nextTag =
      args.tag === null
        ? undefined
        : args.tag !== undefined
          ? normalizeOptionalString(args.tag, 'tag', 60)
          : menuItem.tag;

    const payload = {
      key,
      menuItemId: menuItem._id,
      legacyMenuItemId: menuItem.legacyId,
      name: args.name !== undefined ? requireNonEmptyString(args.name, 'name', 140) : menuItem.name,
      description:
        args.description !== undefined
          ? requireNonEmptyString(args.description, 'description', 600)
          : menuItem.description,
      price: args.price !== undefined ? requirePositiveNumber(args.price, 'price') : menuItem.price,
      currency:
        args.currency !== undefined
          ? requireNonEmptyString(args.currency, 'currency', 10).toUpperCase()
          : menuItem.currency || DEFAULT_CURRENCY,
      categoryLabel:
        args.categoryLabel !== undefined
          ? requireNonEmptyString(args.categoryLabel, 'categoryLabel', 120).toUpperCase()
          : menuItem.categoryLabel,
      imageKey:
        args.imageKey !== undefined
          ? requireNonEmptyString(args.imageKey, 'imageKey', 120)
          : menuItem.imageKey,
      image:
        args.image !== undefined ? validateSafeImageRef(args.image, 'image') : menuItem.image,
      imageSmall:
        args.imageSmall !== undefined
          ? validateSafeImageRef(args.imageSmall, 'imageSmall')
          : menuItem.imageSmall,
      imageWidth:
        args.imageWidth !== undefined
          ? requirePositiveInteger(args.imageWidth, 'imageWidth')
          : menuItem.imageWidth,
      imageHeight:
        args.imageHeight !== undefined
          ? requirePositiveInteger(args.imageHeight, 'imageHeight')
          : menuItem.imageHeight,
      storageId: args.storageId !== undefined ? args.storageId : menuItem.storageId,
      tag: nextTag,
      badgeText:
        args.badgeText !== undefined
          ? requireNonEmptyString(args.badgeText, 'badgeText', 60)
          : existing?.badgeText ?? 'La oferta del día',
      eyebrowLabel:
        args.eyebrowLabel !== undefined
          ? requireNonEmptyString(args.eyebrowLabel, 'eyebrowLabel', 60)
          : existing?.eyebrowLabel ?? 'DESDE BAYAMO',
      locationBadge:
        args.locationBadge !== undefined
          ? requireNonEmptyString(args.locationBadge, 'locationBadge', 60)
          : existing?.locationBadge ?? 'BAYAMO • CUBA',
      ctaSubtitle:
        args.ctaSubtitle !== undefined
          ? requireNonEmptyString(args.ctaSubtitle, 'ctaSubtitle', 80)
          : existing?.ctaSubtitle ?? 'Llama y pide la tuya',
      isActive: shouldBeActive,
      sortOrder:
        args.sortOrder !== undefined
          ? requireSortOrder(args.sortOrder, 'sortOrder')
          : existing?.sortOrder ?? 1,
      updatedAt: now,
    };

    if (existing) {
      await ctx.db.patch(existing._id, payload);
      return await ctx.db.get(existing._id);
    }

    const insertedId = await ctx.db.insert('dailyOffers', payload);
    return await ctx.db.get(insertedId);
  },
});

export const activateDailyOffer = mutation({
  args: {
    dailyOfferId: v.id('dailyOffers'),
  },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);

    const target = await ctx.db.get(args.dailyOfferId);
    if (!target) {
      throw new ConvexError({
        code: 'NOT_FOUND',
        message: 'No se encontró la oferta del día solicitada.',
      });
    }

    const now = Date.now();
    const allOffers = await ctx.db.query('dailyOffers').collect();
    for (const offer of allOffers) {
      await ctx.db.patch(offer._id, {
        isActive: offer._id === target._id,
        updatedAt: now,
      });
    }

    return await ctx.db.get(target._id);
  },
});

export const deactivateDailyOffer = mutation({
  args: {
    dailyOfferId: v.id('dailyOffers'),
  },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);

    const target = await ctx.db.get(args.dailyOfferId);
    if (!target) {
      throw new ConvexError({
        code: 'NOT_FOUND',
        message: 'No se encontró la oferta del día solicitada.',
      });
    }

    await ctx.db.patch(target._id, {
      isActive: false,
      updatedAt: Date.now(),
    });

    return await ctx.db.get(target._id);
  },
});
