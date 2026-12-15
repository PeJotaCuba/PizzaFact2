import { ConvexError, v } from 'convex/values';
import { mutation, query } from './_generated/server';
import { requireModulePermission } from './lib/auth';
import { FEATURED_SECTION_KEY, requireSortOrder, validateSlug } from './lib/validators';

export const listFeaturedProducts = query({
  args: {
    sessionToken: v.optional(v.string()),
    installationId: v.optional(v.string()),
    sectionKey: v.optional(v.string()),
    includeUnavailable: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const sectionKey = args.sectionKey
      ? args.sectionKey.trim().toLowerCase()
      : FEATURED_SECTION_KEY;
    const includeUnavailable = args.includeUnavailable ?? false;
    if (args.sessionToken !== undefined || includeUnavailable) {
      await requireModulePermission(ctx, {
        sessionToken: args.sessionToken,
        installationId: args.installationId,
        module: 'featuredProducts',
        operation: 'read',
      });
    }

    const entries = await ctx.db
      .query('featuredProducts')
      .withIndex('by_section_order', (q) => q.eq('sectionKey', sectionKey))
      .order('asc')
      .collect();

    const categories = await ctx.db.query('categories').collect();
    const categoryById = new Map(categories.map((cat) => [cat._id, cat]));

    const resolved = await Promise.all(
      entries.map(async (entry) => {
        const rawItem = await ctx.db.get(entry.menuItemId);
        const storageUrl = rawItem?.storageId
          ? await ctx.storage.getUrl(rawItem.storageId)
          : null;
        const menuItem = rawItem
          ? {
              ...rawItem,
              imageUrl: storageUrl ?? undefined,
              image: storageUrl ?? rawItem.image,
              imageSmall: storageUrl ?? rawItem.imageSmall,
            }
          : null;
        const category = rawItem ? categoryById.get(rawItem.categoryId) ?? null : null;
        return {
          _id: entry._id,
          sectionKey: entry.sectionKey,
          sortOrder: entry.sortOrder,
          isActive: entry.isActive,
          updatedAt: entry.updatedAt,
          menuItemId: entry.menuItemId,
          menuItem,
          category,
        };
      })
    );

    if (includeUnavailable) {
      return resolved;
    }

    return resolved.filter(
      (row) =>
        row.isActive &&
        row.menuItem !== null &&
        row.menuItem.isAvailable &&
        row.category !== null &&
        row.category.isAvailable
    );
  },
});

export const setFeaturedProducts = mutation({
  args: {
    sessionToken: v.optional(v.string()),
    installationId: v.optional(v.string()),
    sectionKey: v.optional(v.string()),
    menuItemIds: v.array(v.id('menuItems')),
  },
  handler: async (ctx, args) => {
    await requireModulePermission(ctx, {
      sessionToken: args.sessionToken,
      installationId: args.installationId,
      module: 'featuredProducts',
      operation: 'update',
    });

    const sectionKey = args.sectionKey
      ? validateSlug(args.sectionKey, 'sectionKey')
      : FEATURED_SECTION_KEY;

    if (args.menuItemIds.length === 0) {
      throw new ConvexError({
        code: 'INVALID_ARGUMENT',
        message: 'Debes indicar al menos un producto destacado.',
      });
    }

    const uniqueIds = new Set(args.menuItemIds);
    if (uniqueIds.size !== args.menuItemIds.length) {
      throw new ConvexError({
        code: 'INVALID_ARGUMENT',
        message: 'No puedes repetir el mismo producto dentro de los destacados.',
      });
    }

    for (const id of args.menuItemIds) {
      const item = await ctx.db.get(id);
      if (!item) {
        throw new ConvexError({
          code: 'NOT_FOUND',
          message: 'Uno de los productos destacados seleccionados no existe.',
        });
      }
    }

    const existing = await ctx.db
      .query('featuredProducts')
      .withIndex('by_section_order', (q) => q.eq('sectionKey', sectionKey))
      .collect();

    for (const entry of existing) {
      await ctx.db.delete(entry._id);
    }

    const now = Date.now();
    const insertedIds = [];
    for (let index = 0; index < args.menuItemIds.length; index++) {
      const id = await ctx.db.insert('featuredProducts', {
        sectionKey,
        menuItemId: args.menuItemIds[index],
        sortOrder: index + 1,
        isActive: true,
        updatedAt: now,
      });
      insertedIds.push(id);
    }

    return { sectionKey, count: insertedIds.length, insertedIds };
  },
});

export const toggleFeaturedProduct = mutation({
  args: {
    sessionToken: v.optional(v.string()),
    installationId: v.optional(v.string()),
    featuredId: v.id('featuredProducts'),
    isActive: v.boolean(),
    sortOrder: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    await requireModulePermission(ctx, {
      sessionToken: args.sessionToken,
      installationId: args.installationId,
      module: 'featuredProducts',
      operation: 'update',
    });

    const existing = await ctx.db.get(args.featuredId);
    if (!existing) {
      throw new ConvexError({
        code: 'NOT_FOUND',
        message: 'No se encontró el producto destacado solicitado.',
      });
    }

    await ctx.db.patch(existing._id, {
      isActive: args.isActive,
      sortOrder:
        args.sortOrder !== undefined
          ? requireSortOrder(args.sortOrder, 'sortOrder')
          : existing.sortOrder,
      updatedAt: Date.now(),
    });

    return await ctx.db.get(existing._id);
  },
});
