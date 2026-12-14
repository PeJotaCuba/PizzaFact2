import { query } from './_generated/server';
import { FEATURED_SECTION_KEY } from './lib/validators';

/**
 * Composite reactive query for Web & Android apps.
 * Returns all public landing/menu configuration in a single reactive subscription.
 */
export const getLandingSnapshot = query({
  args: {},
  handler: async (ctx) => {
    const [settings, allCategories, allMenuItems, allSchedules, activeOffers, featuredEntries] =
      await Promise.all([
        ctx.db
          .query('siteSettings')
          .withIndex('by_key', (q) => q.eq('key', 'default'))
          .unique(),
        ctx.db.query('categories').withIndex('by_sort_order').order('asc').collect(),
        ctx.db.query('menuItems').withIndex('by_sort_order').order('asc').collect(),
        ctx.db.query('schedules').withIndex('by_sort_order').order('asc').collect(),
        ctx.db
          .query('dailyOffers')
          .withIndex('by_active', (q) => q.eq('isActive', true))
          .order('asc')
          .collect(),
        ctx.db
          .query('featuredProducts')
          .withIndex('by_section_order', (q) => q.eq('sectionKey', FEATURED_SECTION_KEY))
          .order('asc')
          .collect(),
      ]);

    const availableCategories = allCategories.filter((cat) => cat.isAvailable);
    const availableCategoryIds = new Set(availableCategories.map((cat) => cat._id));
    const availableMenuItems = allMenuItems.filter(
      (item) => item.isAvailable && availableCategoryIds.has(item.categoryId)
    );

    const menuItemById = new Map(allMenuItems.map((item) => [item._id, item]));
    const activeDailyOfferRaw = activeOffers[0] ?? null;
    const activeDailyOffer = activeDailyOfferRaw
      ? {
          ...activeDailyOfferRaw,
          menuItem: menuItemById.get(activeDailyOfferRaw.menuItemId) ?? null,
        }
      : null;

    const featuredProducts = featuredEntries
      .filter((entry) => entry.isActive)
      .map((entry) => {
        const menuItem = menuItemById.get(entry.menuItemId) ?? null;
        if (!menuItem || !menuItem.isAvailable || !availableCategoryIds.has(menuItem.categoryId)) {
          return null;
        }
        return {
          _id: entry._id,
          sectionKey: entry.sectionKey,
          sortOrder: entry.sortOrder,
          menuItem,
        };
      })
      .filter((entry): entry is NonNullable<typeof entry> => entry !== null);

    return {
      siteSettings: settings,
      categories: availableCategories,
      menuItems: availableMenuItems,
      schedules: allSchedules.filter((schedule) => schedule.isActive),
      dailyOffer: activeDailyOffer,
      featuredProducts,
    };
  },
});
