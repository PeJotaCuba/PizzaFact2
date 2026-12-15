import { ConvexError, v } from 'convex/values';
import { mutation, query } from './_generated/server';
import { requireModulePermission } from './lib/auth';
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

    const now = Date.now();
    const active =
      activeOffers.find((offer) => {
        const afterStart = offer.startsAt === undefined || offer.startsAt <= now;
        const beforeEnd = offer.endsAt === undefined || offer.endsAt >= now;
        return afterStart && beforeEnd;
      }) ?? null;

    if (!active) return null;

    const menuItem = await ctx.db.get(active.menuItemId);
    const offerStorageUrl = active.storageId
      ? await ctx.storage.getUrl(active.storageId)
      : menuItem?.storageId
        ? await ctx.storage.getUrl(menuItem.storageId)
        : null;

    return {
      ...active,
      imageUrl: offerStorageUrl ?? undefined,
      image: offerStorageUrl ?? active.image,
      imageSmall: offerStorageUrl ?? active.imageSmall,
      menuItem,
    };
  },
});

export const listDailyOffers = query({
  args: {
    sessionToken: v.optional(v.string()),
    installationId: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    await requireModulePermission(ctx, {
      sessionToken: args.sessionToken,
      installationId: args.installationId,
      module: 'dailyOffers',
      operation: 'read',
    });
    const offers = await ctx.db.query('dailyOffers').collect();
    return await Promise.all(
      offers
        .sort((a, b) => a.sortOrder - b.sortOrder)
        .map(async (offer) => {
          const menuItem = await ctx.db.get(offer.menuItemId);
          const storageUrl = offer.storageId
            ? await ctx.storage.getUrl(offer.storageId)
            : menuItem?.storageId
              ? await ctx.storage.getUrl(menuItem.storageId)
              : null;
          return {
            ...offer,
            imageUrl: storageUrl ?? undefined,
            image: storageUrl ?? offer.image,
            imageSmall: storageUrl ?? offer.imageSmall,
            menuItem,
          };
        })
    );
  },
});

export const upsertDailyOffer = mutation({
  args: {
    sessionToken: v.optional(v.string()),
    installationId: v.optional(v.string()),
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
    storageId: v.optional(v.union(v.id('_storage'), v.null())),
    tag: v.optional(v.union(v.string(), v.null())),
    badgeText: v.optional(v.string()),
    eyebrowLabel: v.optional(v.string()),
    locationBadge: v.optional(v.string()),
    ctaSubtitle: v.optional(v.string()),
    startsAt: v.optional(v.union(v.number(), v.null())),
    endsAt: v.optional(v.union(v.number(), v.null())),
    isActive: v.optional(v.boolean()),
    sortOrder: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    await requireModulePermission(ctx, {
      sessionToken: args.sessionToken,
      installationId: args.installationId,
      module: 'dailyOffers',
      operation: 'update',
    });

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

    const nextStartsAt =
      args.startsAt === null
        ? undefined
        : args.startsAt !== undefined
          ? args.startsAt
          : existing?.startsAt;
    const nextEndsAt =
      args.endsAt === null
        ? undefined
        : args.endsAt !== undefined
          ? args.endsAt
          : existing?.endsAt;

    if (
      nextStartsAt !== undefined &&
      nextEndsAt !== undefined &&
      nextEndsAt <= nextStartsAt
    ) {
      throw new ConvexError({
        code: 'INVALID_ARGUMENT',
        message: 'La fecha de fin de vigencia debe ser posterior a la de inicio.',
      });
    }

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

    const nextStorageId =
      args.storageId === null
        ? undefined
        : args.storageId !== undefined
          ? args.storageId
          : menuItem.storageId;
    const storageUrl = nextStorageId ? await ctx.storage.getUrl(nextStorageId) : null;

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
        storageUrl ??
        (args.image !== undefined ? validateSafeImageRef(args.image, 'image') : menuItem.image),
      imageSmall:
        storageUrl ??
        (args.imageSmall !== undefined
          ? validateSafeImageRef(args.imageSmall, 'imageSmall')
          : menuItem.imageSmall),
      imageWidth:
        args.imageWidth !== undefined
          ? requirePositiveInteger(args.imageWidth, 'imageWidth')
          : menuItem.imageWidth,
      imageHeight:
        args.imageHeight !== undefined
          ? requirePositiveInteger(args.imageHeight, 'imageHeight')
          : menuItem.imageHeight,
      storageId: nextStorageId,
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
      startsAt: nextStartsAt,
      endsAt: nextEndsAt,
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
    sessionToken: v.optional(v.string()),
    installationId: v.optional(v.string()),
    dailyOfferId: v.id('dailyOffers'),
  },
  handler: async (ctx, args) => {
    await requireModulePermission(ctx, {
      sessionToken: args.sessionToken,
      installationId: args.installationId,
      module: 'dailyOffers',
      operation: 'update',
    });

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
    sessionToken: v.optional(v.string()),
    installationId: v.optional(v.string()),
    dailyOfferId: v.id('dailyOffers'),
  },
  handler: async (ctx, args) => {
    await requireModulePermission(ctx, {
      sessionToken: args.sessionToken,
      installationId: args.installationId,
      module: 'dailyOffers',
      operation: 'update',
    });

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
