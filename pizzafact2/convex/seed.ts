import { v } from 'convex/values';
import type { Id } from './_generated/dataModel';
import { internalMutation, internalQuery } from './_generated/server';
import {
  INITIAL_CATEGORIES,
  INITIAL_DAILY_OFFER_LEGACY_ID,
  INITIAL_DAILY_OFFER_META,
  INITIAL_FEATURED_LEGACY_IDS,
  INITIAL_MENU_ITEMS,
  INITIAL_SCHEDULES,
  INITIAL_SITE_SETTINGS,
} from './data/initialData';
import { FEATURED_SECTION_KEY } from './lib/validators';

/**
 * Idempotent initial migration / seed internalMutation.
 *
 * Security:
 * - Declared as `internalMutation`, so it can ONLY be executed via Convex CLI
 *   (`npx convex run seed:seedAll`), Convex Dashboard, or trusted internal server
 *   calls — NEVER directly by unauthenticated public clients.
 * - Safe to run repeatedly: preserves uniqueness by slug / legacyId / key without
 *   creating duplicates. Pass `{ forceSync: true }` to restore baseline fields.
 */
export const seedAll = internalMutation({
  args: {
    forceSync: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const forceSync = args.forceSync ?? false;
    const now = Date.now();

    const summary = {
      categoriesInserted: 0,
      categoriesUpdated: 0,
      menuItemsInserted: 0,
      menuItemsUpdated: 0,
      schedulesInserted: 0,
      schedulesUpdated: 0,
      dailyOfferInserted: 0,
      dailyOfferUpdated: 0,
      featuredInserted: 0,
      featuredSkipped: 0,
      siteSettingsInserted: 0,
      siteSettingsUpdated: 0,
    };

    // 1. Categories
    const categoryIdBySlug = new Map<string, Id<'categories'>>();
    for (const cat of INITIAL_CATEGORIES) {
      const existing = await ctx.db
        .query('categories')
        .withIndex('by_slug', (q) => q.eq('slug', cat.slug))
        .unique();

      if (existing) {
        categoryIdBySlug.set(cat.slug, existing._id);
        if (forceSync) {
          await ctx.db.patch(existing._id, {
            name: cat.name,
            badgeLabel: cat.badgeLabel,
            sortOrder: cat.sortOrder,
            isAvailable: cat.isAvailable,
            updatedAt: now,
          });
          summary.categoriesUpdated += 1;
        }
      } else {
        const insertedId = await ctx.db.insert('categories', {
          slug: cat.slug,
          name: cat.name,
          badgeLabel: cat.badgeLabel,
          sortOrder: cat.sortOrder,
          isAvailable: cat.isAvailable,
          updatedAt: now,
        });
        categoryIdBySlug.set(cat.slug, insertedId);
        summary.categoriesInserted += 1;
      }
    }

    // 2. Menu Items (19 real products)
    const menuItemIdByLegacyId = new Map<string, Id<'menuItems'>>();
    for (const item of INITIAL_MENU_ITEMS) {
      const categoryId = categoryIdBySlug.get(item.categorySlug);
      if (!categoryId) {
        throw new Error(`Missing category for slug: ${item.categorySlug}`);
      }

      const existing = await ctx.db
        .query('menuItems')
        .withIndex('by_legacy_id', (q) => q.eq('legacyId', item.legacyId))
        .unique();

      const itemPayload = {
        legacyId: item.legacyId,
        categoryId,
        categorySlug: item.categorySlug,
        categoryLabel: item.categoryLabel,
        name: item.name,
        description: item.description,
        price: item.price,
        currency: item.currency,
        imageKey: item.imageKey,
        image: item.image,
        imageSmall: item.imageSmall,
        imageWidth: item.imageWidth,
        imageHeight: item.imageHeight,
        tag: item.tag,
        isAvailable: item.isAvailable,
        sortOrder: item.sortOrder,
        updatedAt: now,
      };

      if (existing) {
        menuItemIdByLegacyId.set(item.legacyId, existing._id);
        if (forceSync) {
          await ctx.db.patch(existing._id, itemPayload);
          summary.menuItemsUpdated += 1;
        }
      } else {
        const insertedId = await ctx.db.insert('menuItems', itemPayload);
        menuItemIdByLegacyId.set(item.legacyId, insertedId);
        summary.menuItemsInserted += 1;
      }
    }

    // 3. Schedules (local + delivery)
    for (const schedule of INITIAL_SCHEDULES) {
      const existing = await ctx.db
        .query('schedules')
        .withIndex('by_key', (q) => q.eq('key', schedule.key))
        .unique();

      const schedulePayload = {
        key: schedule.key,
        title: schedule.title,
        openTime24: schedule.openTime24,
        closeTime24: schedule.closeTime24,
        openTimeDisplay: schedule.openTimeDisplay,
        closeTimeDisplay: schedule.closeTimeDisplay,
        openMinutes: schedule.openMinutes,
        closeMinutes: schedule.closeMinutes,
        slotIntervalMinutes: schedule.slotIntervalMinutes,
        allowAsapOption: schedule.allowAsapOption,
        asapLabel: schedule.asapLabel,
        quickPresets: schedule.quickPresets,
        advisoryText: schedule.advisoryText,
        isActive: schedule.isActive,
        sortOrder: schedule.sortOrder,
        updatedAt: now,
      };

      if (existing) {
        if (forceSync) {
          await ctx.db.patch(existing._id, schedulePayload);
          summary.schedulesUpdated += 1;
        }
      } else {
        await ctx.db.insert('schedules', schedulePayload);
        summary.schedulesInserted += 1;
      }
    }

    // 4. Daily Offer (Súper Hamburguesa)
    const dailyOfferSource = INITIAL_MENU_ITEMS.find(
      (item) => item.legacyId === INITIAL_DAILY_OFFER_LEGACY_ID
    );
    const dailyOfferMenuItemId = menuItemIdByLegacyId.get(INITIAL_DAILY_OFFER_LEGACY_ID);
    if (!dailyOfferSource || !dailyOfferMenuItemId) {
      throw new Error(`Missing daily offer source item: ${INITIAL_DAILY_OFFER_LEGACY_ID}`);
    }

    const existingOffer = await ctx.db
      .query('dailyOffers')
      .withIndex('by_key', (q) => q.eq('key', INITIAL_DAILY_OFFER_META.key))
      .unique();

    const offerPayload = {
      key: INITIAL_DAILY_OFFER_META.key,
      menuItemId: dailyOfferMenuItemId,
      legacyMenuItemId: dailyOfferSource.legacyId,
      name: dailyOfferSource.name,
      description: dailyOfferSource.description,
      price: dailyOfferSource.price,
      currency: dailyOfferSource.currency,
      categoryLabel: dailyOfferSource.categoryLabel,
      imageKey: dailyOfferSource.imageKey,
      image: dailyOfferSource.image,
      imageSmall: dailyOfferSource.imageSmall,
      imageWidth: dailyOfferSource.imageWidth,
      imageHeight: dailyOfferSource.imageHeight,
      tag: dailyOfferSource.tag,
      badgeText: INITIAL_DAILY_OFFER_META.badgeText,
      eyebrowLabel: INITIAL_DAILY_OFFER_META.eyebrowLabel,
      locationBadge: INITIAL_DAILY_OFFER_META.locationBadge,
      ctaSubtitle: INITIAL_DAILY_OFFER_META.ctaSubtitle,
      isActive: INITIAL_DAILY_OFFER_META.isActive,
      sortOrder: INITIAL_DAILY_OFFER_META.sortOrder,
      updatedAt: now,
    };

    if (existingOffer) {
      if (forceSync) {
        await ctx.db.patch(existingOffer._id, offerPayload);
        summary.dailyOfferUpdated += 1;
      }
    } else {
      await ctx.db.insert('dailyOffers', offerPayload);
      summary.dailyOfferInserted += 1;
    }

    // 5. Featured Products (4 specialty references without duplicating product data)
    const existingFeatured = await ctx.db
      .query('featuredProducts')
      .withIndex('by_section_order', (q) => q.eq('sectionKey', FEATURED_SECTION_KEY))
      .collect();

    if (existingFeatured.length === 0 || forceSync) {
      if (forceSync) {
        for (const row of existingFeatured) {
          await ctx.db.delete(row._id);
        }
      }
      for (let idx = 0; idx < INITIAL_FEATURED_LEGACY_IDS.length; idx++) {
        const legacyId = INITIAL_FEATURED_LEGACY_IDS[idx];
        const menuItemId = menuItemIdByLegacyId.get(legacyId);
        if (!menuItemId) {
          throw new Error(`Missing featured menu item: ${legacyId}`);
        }
        await ctx.db.insert('featuredProducts', {
          sectionKey: FEATURED_SECTION_KEY,
          menuItemId,
          sortOrder: idx + 1,
          isActive: true,
          updatedAt: now,
        });
        summary.featuredInserted += 1;
      }
    } else {
      summary.featuredSkipped = existingFeatured.length;
    }

    // 6. Site Settings
    const existingSettings = await ctx.db
      .query('siteSettings')
      .withIndex('by_key', (q) => q.eq('key', INITIAL_SITE_SETTINGS.key))
      .unique();

    const settingsPayload = {
      ...INITIAL_SITE_SETTINGS,
      updatedAt: now,
    };

    if (existingSettings) {
      if (forceSync) {
        await ctx.db.patch(existingSettings._id, settingsPayload);
        summary.siteSettingsUpdated += 1;
      }
    } else {
      await ctx.db.insert('siteSettings', settingsPayload);
      summary.siteSettingsInserted += 1;
    }

    return summary;
  },
});

/**
 * Verifies that all migrated records match the original web catalog and settings.
 */
export const verifyMigration = internalQuery({
  args: {},
  handler: async (ctx) => {
    const [categories, menuItems, schedules, dailyOffers, featuredProducts, siteSettings] =
      await Promise.all([
        ctx.db.query('categories').collect(),
        ctx.db.query('menuItems').collect(),
        ctx.db.query('schedules').collect(),
        ctx.db.query('dailyOffers').collect(),
        ctx.db.query('featuredProducts').collect(),
        ctx.db.query('siteSettings').collect(),
      ]);

    const menuByLegacyId = new Map(menuItems.map((item) => [item.legacyId, item]));
    const missingItems: string[] = [];
    const mismatchedItems: string[] = [];

    for (const expected of INITIAL_MENU_ITEMS) {
      const actual = menuByLegacyId.get(expected.legacyId);
      if (!actual) {
        missingItems.push(expected.legacyId);
        continue;
      }
      if (
        actual.name !== expected.name ||
        actual.price !== expected.price ||
        actual.description !== expected.description ||
        actual.categorySlug !== expected.categorySlug ||
        actual.image !== expected.image ||
        actual.imageSmall !== expected.imageSmall
      ) {
        mismatchedItems.push(expected.legacyId);
      }
    }

    const activeOffer = dailyOffers.find((offer) => offer.isActive) ?? null;
    const settings = siteSettings[0] ?? null;

    return {
      counts: {
        categories: categories.length,
        menuItems: menuItems.length,
        schedules: schedules.length,
        dailyOffers: dailyOffers.length,
        featuredProducts: featuredProducts.length,
        siteSettings: siteSettings.length,
      },
      expectedCounts: {
        categories: INITIAL_CATEGORIES.length,
        menuItems: INITIAL_MENU_ITEMS.length,
        schedules: INITIAL_SCHEDULES.length,
        dailyOffers: 1,
        featuredProducts: INITIAL_FEATURED_LEGACY_IDS.length,
        siteSettings: 1,
      },
      missingItems,
      mismatchedItems,
      activeDailyOfferMatches:
        activeOffer?.legacyMenuItemId === INITIAL_DAILY_OFFER_LEGACY_ID &&
        activeOffer?.price === 800,
      orderPhoneMatches: settings?.orderPhone === INITIAL_SITE_SETTINGS.orderPhone,
      ok:
        categories.length === INITIAL_CATEGORIES.length &&
        menuItems.length === INITIAL_MENU_ITEMS.length &&
        schedules.length === INITIAL_SCHEDULES.length &&
        dailyOffers.length >= 1 &&
        featuredProducts.length === INITIAL_FEATURED_LEGACY_IDS.length &&
        siteSettings.length === 1 &&
        missingItems.length === 0 &&
        mismatchedItems.length === 0 &&
        activeOffer?.legacyMenuItemId === INITIAL_DAILY_OFFER_LEGACY_ID &&
        settings?.orderPhone === INITIAL_SITE_SETTINGS.orderPhone,
    };
  },
});
