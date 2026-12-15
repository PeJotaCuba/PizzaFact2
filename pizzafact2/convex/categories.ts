import { ConvexError, v } from 'convex/values';
import { mutation, query } from './_generated/server';
import { requireModulePermission } from './lib/auth';
import {
  requireNonEmptyString,
  requireSortOrder,
  validateSlug,
} from './lib/validators';

export const listCategories = query({
  args: {
    sessionToken: v.optional(v.string()),
    installationId: v.optional(v.string()),
    includeUnavailable: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const includeUnavailable = args.includeUnavailable ?? false;
    if (args.sessionToken !== undefined || includeUnavailable) {
      await requireModulePermission(ctx, {
        sessionToken: args.sessionToken,
        installationId: args.installationId,
        module: 'categories',
        operation: 'read',
      });
    }
    const all = await ctx.db
      .query('categories')
      .withIndex('by_sort_order')
      .order('asc')
      .collect();

    if (includeUnavailable) {
      return all;
    }
    return all.filter((cat) => cat.isAvailable);
  },
});

export const getCategoryBySlug = query({
  args: {
    slug: v.string(),
  },
  handler: async (ctx, args) => {
    const normalizedSlug = args.slug.trim().toLowerCase();
    return await ctx.db
      .query('categories')
      .withIndex('by_slug', (q) => q.eq('slug', normalizedSlug))
      .unique();
  },
});

export const createCategory = mutation({
  args: {
    sessionToken: v.optional(v.string()),
    installationId: v.optional(v.string()),
    slug: v.string(),
    name: v.string(),
    badgeLabel: v.string(),
    sortOrder: v.number(),
    isAvailable: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    await requireModulePermission(ctx, {
      sessionToken: args.sessionToken,
      installationId: args.installationId,
      module: 'categories',
      operation: 'create',
    });

    const slug = validateSlug(args.slug, 'slug');
    const name = requireNonEmptyString(args.name, 'name', 120);
    const badgeLabel = requireNonEmptyString(args.badgeLabel, 'badgeLabel', 120).toUpperCase();
    const sortOrder = requireSortOrder(args.sortOrder, 'sortOrder');

    const existing = await ctx.db
      .query('categories')
      .withIndex('by_slug', (q) => q.eq('slug', slug))
      .unique();

    if (existing) {
      throw new ConvexError({
        code: 'ALREADY_EXISTS',
        message: `Ya existe una categoría con el slug "${slug}".`,
      });
    }

    return await ctx.db.insert('categories', {
      slug,
      name,
      badgeLabel,
      sortOrder,
      isAvailable: args.isAvailable ?? true,
      updatedAt: Date.now(),
    });
  },
});

export const updateCategory = mutation({
  args: {
    sessionToken: v.optional(v.string()),
    installationId: v.optional(v.string()),
    categoryId: v.id('categories'),
    name: v.optional(v.string()),
    badgeLabel: v.optional(v.string()),
    sortOrder: v.optional(v.number()),
    isAvailable: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    await requireModulePermission(ctx, {
      sessionToken: args.sessionToken,
      installationId: args.installationId,
      module: 'categories',
      operation: 'update',
    });

    const category = await ctx.db.get(args.categoryId);
    if (!category) {
      throw new ConvexError({
        code: 'NOT_FOUND',
        message: 'No se encontró la categoría solicitada.',
      });
    }

    const nextName =
      args.name !== undefined ? requireNonEmptyString(args.name, 'name', 120) : category.name;
    const nextBadgeLabel =
      args.badgeLabel !== undefined
        ? requireNonEmptyString(args.badgeLabel, 'badgeLabel', 120).toUpperCase()
        : category.badgeLabel;
    const nextSortOrder =
      args.sortOrder !== undefined
        ? requireSortOrder(args.sortOrder, 'sortOrder')
        : category.sortOrder;
    const nextIsAvailable = args.isAvailable ?? category.isAvailable;

    const now = Date.now();
    await ctx.db.patch(category._id, {
      name: nextName,
      badgeLabel: nextBadgeLabel,
      sortOrder: nextSortOrder,
      isAvailable: nextIsAvailable,
      updatedAt: now,
    });

    if (nextBadgeLabel !== category.badgeLabel) {
      const itemsInCategory = await ctx.db
        .query('menuItems')
        .withIndex('by_category_order', (q) => q.eq('categoryId', category._id))
        .collect();
      for (const item of itemsInCategory) {
        await ctx.db.patch(item._id, {
          categoryLabel: nextBadgeLabel,
          updatedAt: now,
        });
      }
    }

    return await ctx.db.get(category._id);
  },
});

export const toggleCategoryAvailability = mutation({
  args: {
    sessionToken: v.optional(v.string()),
    installationId: v.optional(v.string()),
    categoryId: v.id('categories'),
    isAvailable: v.boolean(),
  },
  handler: async (ctx, args) => {
    await requireModulePermission(ctx, {
      sessionToken: args.sessionToken,
      installationId: args.installationId,
      module: 'categories',
      operation: 'update',
    });

    const category = await ctx.db.get(args.categoryId);
    if (!category) {
      throw new ConvexError({
        code: 'NOT_FOUND',
        message: 'No se encontró la categoría solicitada.',
      });
    }

    await ctx.db.patch(category._id, {
      isAvailable: args.isAvailable,
      updatedAt: Date.now(),
    });

    return await ctx.db.get(category._id);
  },
});

export const deleteCategory = mutation({
  args: {
    sessionToken: v.optional(v.string()),
    installationId: v.optional(v.string()),
    categoryId: v.id('categories'),
  },
  handler: async (ctx, args) => {
    await requireModulePermission(ctx, {
      sessionToken: args.sessionToken,
      installationId: args.installationId,
      module: 'categories',
      operation: 'delete',
    });

    const category = await ctx.db.get(args.categoryId);
    if (!category) {
      throw new ConvexError({
        code: 'NOT_FOUND',
        message: 'No se encontró la categoría solicitada.',
      });
    }

    const linkedItems = await ctx.db
      .query('menuItems')
      .withIndex('by_category_order', (q) => q.eq('categoryId', args.categoryId))
      .take(1);

    if (linkedItems.length > 0) {
      throw new ConvexError({
        code: 'FAILED_PRECONDITION',
        message:
          'No se puede eliminar la categoría porque tiene productos asociados. Reasigna o elimina los productos primero.',
      });
    }

    await ctx.db.delete(args.categoryId);
    return { deletedId: args.categoryId };
  },
});
