import { ConvexError, v } from 'convex/values';
import { mutation, query } from './_generated/server';
import { requireAdmin } from './lib/auth';
import {
  requireNonEmptyString,
  requireSortOrder,
  validateSlug,
} from './lib/validators';

export const listCategories = query({
  args: {
    includeUnavailable: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const includeUnavailable = args.includeUnavailable ?? false;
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
    slug: v.string(),
    name: v.string(),
    badgeLabel: v.string(),
    sortOrder: v.number(),
    isAvailable: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);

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
    categoryId: v.id('categories'),
    name: v.optional(v.string()),
    badgeLabel: v.optional(v.string()),
    sortOrder: v.optional(v.number()),
    isAvailable: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);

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
    categoryId: v.id('categories'),
    isAvailable: v.boolean(),
  },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);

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
