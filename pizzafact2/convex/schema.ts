import { defineSchema, defineTable } from 'convex/server';
import { v } from 'convex/values';

export const modulePermissionValidator = v.object({
  read: v.boolean(),
  create: v.boolean(),
  update: v.boolean(),
  delete: v.boolean(),
});

export const permissionsMapValidator = v.object({
  menu: modulePermissionValidator,
  categories: modulePermissionValidator,
  dailyOffers: modulePermissionValidator,
  featuredProducts: modulePermissionValidator,
  schedules: modulePermissionValidator,
  siteSettings: modulePermissionValidator,
  users: modulePermissionValidator,
  devices: modulePermissionValidator,
  updates: modulePermissionValidator,
  files: modulePermissionValidator,
});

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
    startsAt: v.optional(v.number()),
    endsAt: v.optional(v.number()),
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
    address: v.optional(v.string()),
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

  users: defineTable({
    username: v.string(),
    displayName: v.string(),
    pinHash: v.string(),
    pinSalt: v.string(),
    role: v.union(
      v.literal('ADMINISTRADOR'),
      v.literal('GERENTE'),
      v.literal('DEPENDIENTE')
    ),
    permissions: permissionsMapValidator,
    isActive: v.boolean(),
    maxDevices: v.optional(v.number()),
    failedAttempts: v.number(),
    lockedUntil: v.optional(v.number()),
    mustChangePin: v.boolean(),
    createdAt: v.number(),
    updatedAt: v.number(),
  }).index('by_username', ['username']),

  devices: defineTable({
    installationId: v.string(),
    userId: v.id('users'),
    deviceName: v.string(),
    platform: v.string(),
    appVersion: v.optional(v.string()),
    isAuthorized: v.boolean(),
    lastSeenAt: v.number(),
    revokedAt: v.optional(v.number()),
    createdAt: v.number(),
  })
    .index('by_installation_user', ['installationId', 'userId'])
    .index('by_installation', ['installationId'])
    .index('by_user', ['userId']),

  sessions: defineTable({
    userId: v.id('users'),
    deviceId: v.id('devices'),
    tokenHash: v.string(),
    expiresAt: v.number(),
    revokedAt: v.optional(v.number()),
    lastUsedAt: v.number(),
    createdAt: v.number(),
  })
    .index('by_token_hash', ['tokenHash'])
    .index('by_user', ['userId'])
    .index('by_device', ['deviceId']),

  securityPolicies: defineTable({
    key: v.string(),
    defaultMaxDevicesPerUser: v.number(),
    sessionTtlMs: v.number(),
    maxFailedPinAttempts: v.number(),
    lockoutDurationMs: v.number(),
    customizedByUser: v.optional(v.boolean()),
    updatedAt: v.number(),
  }).index('by_key', ['key']),

  appReleases: defineTable({
    versionCode: v.number(),
    versionName: v.string(),
    releaseNotes: v.string(),
    downloadUrl: v.optional(v.string()),
    apkStorageId: v.optional(v.id('_storage')),
    isMandatory: v.boolean(),
    isActive: v.boolean(),
    publishedAt: v.number(),
    publishedByUserId: v.optional(v.id('users')),
  }).index('by_version_code', ['versionCode']),

  pinRecoveryTokens: defineTable({
    userId: v.id('users'),
    codeHash: v.string(),
    expiresAt: v.number(),
    usedAt: v.optional(v.number()),
    issuedByUserId: v.optional(v.id('users')),
    createdAt: v.number(),
  })
    .index('by_user', ['userId'])
    .index('by_code_hash', ['codeHash']),

  pinRecoveryRequests: defineTable({
    userId: v.id('users'),
    username: v.string(),
    userDisplayName: v.string(),
    userRole: v.union(
      v.literal('ADMINISTRADOR'),
      v.literal('GERENTE'),
      v.literal('DEPENDIENTE')
    ),
    installationId: v.string(),
    deviceName: v.string(),
    note: v.optional(v.string()),
    status: v.union(
      v.literal('PENDING'),
      v.literal('COMPLETED'),
      v.literal('DISMISSED')
    ),
    createdAt: v.number(),
    resolvedAt: v.optional(v.number()),
    resolvedByUserId: v.optional(v.id('users')),
  })
    .index('by_status', ['status'])
    .index('by_user', ['userId']),
});
