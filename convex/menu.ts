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

export const listMenuItems = query({
  args: {
    categorySlug: v.optional(v.string()),
    includeUnavailable: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const includeUnavailable = args.includeUnavailable ?? false;
    const normalizedSlug =
      args.categorySlug && args.categorySlug !== 'all'
        ? args.categorySlug.trim().toLowerCase()
        : undefined;

    const items = normalizedSlug
      ? await ctx.db
          .query('menuItems')
          .withIndex('by_category_slug_order', (q) => q.eq('categorySlug', normalizedSlug))
          .order('asc')
          .collect()
      : await ctx.db
          .query('menuItems')
          .withIndex('by_sort_order')
          .order('asc')
          .collect();

    if (includeUnavailable) {
      return items;
    }

    const categories = await ctx.db.query('categories').collect();
    const availableCategoryIds = new Set(
      categories.filter((cat) => cat.isAvailable).map((cat) => cat._id)
    );

    return items.filter(
      (item) => item.isAvailable && availableCategoryIds.has(item.categoryId)
    );
  },
});

export const getMenuItemById = query({
  args: {
    menuItemId: v.id('menuItems'),
  },
  handler: async (ctx, args) => {
    return await ctx.db.get(args.menuItemId);
  },
});

export const getMenuItemByLegacyId = query({
  args: {
    legacyId: v.string(),
  },
  handler: async (ctx, args) => {
    const normalized = args.legacyId.trim().toLowerCase();
    return await ctx.db
      .query('menuItems')
      .withIndex('by_legacy_id', (q) => q.eq('legacyId', normalized))
      .unique();
  },
});

export const createMenuItem = mutation({
  args: {
    legacyId: v.string(),
    categoryId: v.id('categories'),
    name: v.string(),
    description: v.string(),
    price: v.number(),
    currency: v.optional(v.string()),
    imageKey: v.string(),
    image: v.string(),
    imageSmall: v.string(),
    imageWidth: v.number(),
    imageHeight: v.number(),
    storageId: v.optional(v.id('_storage')),
    tag: v.optional(v.string()),
    isAvailable: v.optional(v.boolean()),
    sortOrder: v.number(),
  },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);

    const category = await ctx.db.get(args.categoryId);
    if (!category) {
      throw new ConvexError({
        code: 'NOT_FOUND',
        message: 'La categoría especificada no existe.',
      });
    }

    const legacyId = validateSlug(args.legacyId, 'legacyId');
    const existing = await ctx.db
      .query('menuItems')
      .withIndex('by_legacy_id', (q) => q.eq('legacyId', legacyId))
      .unique();
    if (existing) {
      throw new ConvexError({
        code: 'ALREADY_EXISTS',
        message: `Ya existe un producto con el identificador "${legacyId}".`,
      });
    }

    const name = requireNonEmptyString(args.name, 'name', 140);
    const description = requireNonEmptyString(args.description, 'description', 600);
    const price = requirePositiveNumber(args.price, 'price');
    const currency =
      args.currency !== undefined
        ? requireNonEmptyString(args.currency, 'currency', 10).toUpperCase()
        : DEFAULT_CURRENCY;
    const imageKey = requireNonEmptyString(args.imageKey, 'imageKey', 120);
    const image = validateSafeImageRef(args.image, 'image');
    const imageSmall = validateSafeImageRef(args.imageSmall, 'imageSmall');
    const imageWidth = requirePositiveInteger(args.imageWidth, 'imageWidth');
    const imageHeight = requirePositiveInteger(args.imageHeight, 'imageHeight');
    const tag = normalizeOptionalString(args.tag, 'tag', 60);
    const sortOrder = requireSortOrder(args.sortOrder, 'sortOrder');

    return await ctx.db.insert('menuItems', {
      legacyId,
      categoryId: category._id,
      categorySlug: category.slug,
      categoryLabel: category.badgeLabel,
      name,
      description,
      price,
      currency,
      imageKey,
      image,
      imageSmall,
      imageWidth,
      imageHeight,
      storageId: args.storageId,
      tag,
      isAvailable: args.isAvailable ?? true,
      sortOrder,
      updatedAt: Date.now(),
    });
  },
});

export const updateMenuItem = mutation({
  args: {
    menuItemId: v.id('menuItems'),
    categoryId: v.optional(v.id('categories')),
    name: v.optional(v.string()),
    description: v.optional(v.string()),
    price: v.optional(v.number()),
    currency: v.optional(v.string()),
    imageKey: v.optional(v.string()),
    image: v.optional(v.string()),
    imageSmall: v.optional(v.string()),
    imageWidth: v.optional(v.number()),
    imageHeight: v.optional(v.number()),
    storageId: v.optional(v.id('_storage')),
    tag: v.optional(v.union(v.string(), v.null())),
    isAvailable: v.optional(v.boolean()),
    sortOrder: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);

    const existing = await ctx.db.get(args.menuItemId);
    if (!existing) {
      throw new ConvexError({
        code: 'NOT_FOUND',
        message: 'No se encontró el producto solicitado.',
      });
    }

    let nextCategoryId = existing.categoryId;
    let nextCategorySlug = existing.categorySlug;
    let nextCategoryLabel = existing.categoryLabel;

    if (args.categoryId !== undefined && args.categoryId !== existing.categoryId) {
      const targetCategory = await ctx.db.get(args.categoryId);
      if (!targetCategory) {
        throw new ConvexError({
          code: 'NOT_FOUND',
          message: 'La categoría de destino no existe.',
        });
      }
      nextCategoryId = targetCategory._id;
      nextCategorySlug = targetCategory.slug;
      nextCategoryLabel = targetCategory.badgeLabel;
    }

    let nextTag = existing.tag;
    if (args.tag === null) {
      nextTag = undefined;
    } else if (args.tag !== undefined) {
      nextTag = normalizeOptionalString(args.tag, 'tag', 60);
    }

    const patchData = {
      categoryId: nextCategoryId,
      categorySlug: nextCategorySlug,
      categoryLabel: nextCategoryLabel,
      name: args.name !== undefined ? requireNonEmptyString(args.name, 'name', 140) : existing.name,
      description:
        args.description !== undefined
          ? requireNonEmptyString(args.description, 'description', 600)
          : existing.description,
      price:
        args.price !== undefined ? requirePositiveNumber(args.price, 'price') : existing.price,
      currency:
        args.currency !== undefined
          ? requireNonEmptyString(args.currency, 'currency', 10).toUpperCase()
          : existing.currency,
      imageKey:
        args.imageKey !== undefined
          ? requireNonEmptyString(args.imageKey, 'imageKey', 120)
          : existing.imageKey,
      image:
        args.image !== undefined ? validateSafeImageRef(args.image, 'image') : existing.image,
      imageSmall:
        args.imageSmall !== undefined
          ? validateSafeImageRef(args.imageSmall, 'imageSmall')
          : existing.imageSmall,
      imageWidth:
        args.imageWidth !== undefined
          ? requirePositiveInteger(args.imageWidth, 'imageWidth')
          : existing.imageWidth,
      imageHeight:
        args.imageHeight !== undefined
          ? requirePositiveInteger(args.imageHeight, 'imageHeight')
          : existing.imageHeight,
      storageId: args.storageId !== undefined ? args.storageId : existing.storageId,
      tag: nextTag,
      isAvailable: args.isAvailable ?? existing.isAvailable,
      sortOrder:
        args.sortOrder !== undefined
          ? requireSortOrder(args.sortOrder, 'sortOrder')
          : existing.sortOrder,
      updatedAt: Date.now(),
    };

    await ctx.db.patch(existing._id, patchData);
    return await ctx.db.get(existing._id);
  },
});

export const toggleMenuItemAvailability = mutation({
  args: {
    menuItemId: v.id('menuItems'),
    isAvailable: v.boolean(),
  },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);

    const existing = await ctx.db.get(args.menuItemId);
    if (!existing) {
      throw new ConvexError({
        code: 'NOT_FOUND',
        message: 'No se encontró el producto solicitado.',
      });
    }

    await ctx.db.patch(existing._id, {
      isAvailable: args.isAvailable,
      updatedAt: Date.now(),
    });

    return await ctx.db.get(existing._id);
  },
});

export const reorderMenuItems = mutation({
  args: {
    orderedIds: v.array(v.id('menuItems')),
  },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);

    const uniqueIds = new Set(args.orderedIds);
    if (uniqueIds.size !== args.orderedIds.length) {
      throw new ConvexError({
        code: 'INVALID_ARGUMENT',
        message: 'La lista de orden contiene identificadores repetidos.',
      });
    }

    const now = Date.now();
    for (let index = 0; index < args.orderedIds.length; index++) {
      const id = args.orderedIds[index];
      const existing = await ctx.db.get(id);
      if (!existing) {
        throw new ConvexError({
          code: 'NOT_FOUND',
          message: `No se encontró el producto en la posición ${index + 1}.`,
        });
      }
      await ctx.db.patch(id, {
        sortOrder: index + 1,
        updatedAt: now,
      });
    }

    return { updatedCount: args.orderedIds.length };
  },
});

export const deleteMenuItem = mutation({
  args: {
    menuItemId: v.id('menuItems'),
  },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);

    const existing = await ctx.db.get(args.menuItemId);
    if (!existing) {
      throw new ConvexError({
        code: 'NOT_FOUND',
        message: 'No se encontró el producto solicitado.',
      });
    }

    const linkedOffers = await ctx.db
      .query('dailyOffers')
      .withIndex('by_menu_item', (q) => q.eq('menuItemId', args.menuItemId))
      .collect();
    if (linkedOffers.length > 0) {
      throw new ConvexError({
        code: 'FAILED_PRECONDITION',
        message:
          'Este producto está asociado a la oferta del día. Cambia la oferta del día antes de eliminarlo.',
      });
    }

    const linkedFeatured = await ctx.db
      .query('featuredProducts')
      .withIndex('by_menu_item', (q) => q.eq('menuItemId', args.menuItemId))
      .collect();
    for (const featured of linkedFeatured) {
      await ctx.db.delete(featured._id);
    }

    await ctx.db.delete(args.menuItemId);
    return { deletedId: args.menuItemId };
  },
});
