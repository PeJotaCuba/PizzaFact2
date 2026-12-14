import { defineSchema, defineTable } from 'convex/server';
import { v } from 'convex/values';

export default defineSchema({
  categories: defineTable({
    slug: v.string(),
    name: v.string(),
    badgeLabel: v.string(),
    sortOrder: v.number(),
    isAvailable: v.boolean(),
    updatedAt: v.number(),
  })
    .index('by_slug', ['slug'])
    .index('by_sort_order', ['sortOrder']),

  menuItems: defineTable({
    legacyId: v.string(),
    categoryId: v.id('categories'),
    categorySlug: v.string(),
    categoryLabel: v.string(),
    name: v.string(),
    description: v.string(),
    price: v.number(),
    currency: v.string(),
    imageKey: v.string(),
    image: v.string(),
    imageSmall: v.string(),
    imageWidth: v.number(),
    imageHeight: v.number(),
    storageId: v.optional(v.id('_storage')),
    tag: v.optional(v.string()),
    isAvailable: v.boolean(),
    sortOrder: v.number(),
    updatedAt: v.number(),
  })
    .index('by_legacy_id', ['legacyId'])
    .index('by_category_order', ['categoryId', 'sortOrder'])
    .index('by_category_slug_order', ['categorySlug', 'sortOrder'])
    .index('by_available_order', ['isAvailable', 'sortOrder'])
    .index('by_sort_order', ['sortOrder']),

  schedules: defineTable({
    key: v.string(),
    title: v.string(),
    openTime24: v.string(),
    closeTime24: v.string(),
    openTimeDisplay: v.string(),
    closeTimeDisplay: v.string(),
    openMinutes: v.number(),
    closeMinutes: v.number(),
    slotIntervalMinutes: v.optional(v.number()),
    allowAsapOption: v.optional(v.boolean()),
    asapLabel: v.optional(v.string()),
    quickPresets: v.optional(v.array(v.string())),
    advisoryText: v.optional(v.string()),
    daysNote: v.optional(v.string()),
    isActive: v.boolean(),
    sortOrder: v.number(),
    updatedAt: v.number(),
  })
    .index('by_key', ['key'])
    .index('by_sort_order', ['sortOrder']),

  dailyOffers: defineTable({
    key: v.string(),
    menuItemId: v.id('menuItems'),
    legacyMenuItemId: v.string(),
    name: v.string(),
    description: v.string(),
    price: v.number(),
    currency: v.string(),
    categoryLabel: v.string(),
    imageKey: v.string(),
    image: v.string(),
    imageSmall: v.string(),
    imageWidth: v.number(),
    imageHeight: v.number(),
    storageId: v.optional(v.id('_storage')),
    tag: v.optional(v.string()),
    badgeText: v.string(),
    eyebrowLabel: v.string(),
    locationBadge: v.string(),
    ctaSubtitle: v.string(),
    isActive: v.boolean(),
    sortOrder: v.number(),
    updatedAt: v.number(),
  })
    .index('by_key', ['key'])
    .index('by_active', ['isActive', 'sortOrder'])
    .index('by_menu_item', ['menuItemId']),

  featuredProducts: defineTable({
    sectionKey: v.string(),
    menuItemId: v.id('menuItems'),
    sortOrder: v.number(),
    isActive: v.boolean(),
    updatedAt: v.number(),
  })
    .index('by_section_order', ['sectionKey', 'sortOrder'])
    .index('by_menu_item', ['menuItemId']),

  siteSettings: defineTable({
    key: v.string(),
    businessName: v.string(),
    shortName: v.string(),
    heroHeadline: v.string(),
    city: v.string(),
    country: v.string(),
    locationLabel: v.string(),
    orderPhone: v.string(),
    whatsappCountryCode: v.string(),
    whatsappNumber: v.string(),
    facebookName: v.string(),
    facebookUrl: v.string(),
    currency: v.string(),
    publicUrl: v.string(),
    brandAssets: v.object({
      logo: v.string(),
      heroLogo: v.string(),
      bannerImage: v.string(),
      bannerImageSmall: v.string(),
      developerLogo: v.string(),
      ogImage: v.string(),
    }),
    updatedAt: v.number(),
  }).index('by_key', ['key']),
});
