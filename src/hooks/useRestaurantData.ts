import { useMemo } from 'react';
import { useQuery } from 'convex/react';
import { api } from '../../convex/_generated/api';
import {
  buildTimeSlotsFromRange,
  DailyOfferData,
  FALLBACK_DELIVERY_SCHEDULE,
  FALLBACK_LOCAL_SCHEDULE,
  FALLBACK_SITE_SETTINGS,
  MENU_CATEGORIES,
  MENU_ITEMS,
  MenuCategoryItem,
  MenuItem,
  ScheduleInfo,
  SiteSettingsData,
} from '../data/menuData';
import {
  resolveAssetRef,
  resolveBannerImagePair,
  resolveProductImages,
} from '../lib/imageResolver';

export type QueryLoadStatus = 'loading' | 'empty' | 'ready';

export interface SiteSettingsQueryResult {
  status: QueryLoadStatus;
  siteSettings: SiteSettingsData | null;
}

export interface SchedulesQueryResult {
  status: 'loading' | 'ready';
  localSchedule: ScheduleInfo | null;
  deliverySchedule: ScheduleInfo | null;
}

export interface DailyOfferQueryResult {
  status: QueryLoadStatus;
  dailyOffer: DailyOfferData | null;
}

export interface FeaturedProductsQueryResult {
  status: QueryLoadStatus;
  items: MenuItem[];
}

export interface MenuCatalogData {
  source: 'convex' | 'fallback';
  status: QueryLoadStatus;
  isLoading: boolean;
  categories: MenuCategoryItem[];
  items: MenuItem[];
}

export interface HomeFallbackData {
  siteSettings: SiteSettingsData;
  localSchedule: ScheduleInfo;
  deliverySchedule: ScheduleInfo;
  dailyOffer: DailyOfferData | null;
  featuredItems: MenuItem[];
}

export const FEATURED_HOME_SECTION_KEY = 'featured-home';

export function useHomeFallbackData(): HomeFallbackData {
  return useMemo(() => {
    const dailyItem = MENU_ITEMS.find((entry) => entry.isDailyOffer) ?? MENU_ITEMS[0];
    return {
      siteSettings: FALLBACK_SITE_SETTINGS,
      localSchedule: FALLBACK_LOCAL_SCHEDULE,
      deliverySchedule: FALLBACK_DELIVERY_SCHEDULE,
      dailyOffer: {
        item: dailyItem,
        badgeText: 'La oferta del día',
        eyebrowLabel: 'DESDE BAYAMO',
        locationBadge: 'BAYAMO • CUBA',
        ctaSubtitle: 'Llama y pide la tuya',
        isActive: true,
      },
      featuredItems: MENU_ITEMS.filter((entry) => entry.isSpecialty).slice(0, 4),
    };
  }, []);
}

export function useSiteSettingsConvex(): SiteSettingsQueryResult {
  const rawSettings = useQuery(api.siteSettings.getSiteSettings);

  return useMemo(() => {
    if (rawSettings === undefined) {
      return { status: 'loading', siteSettings: null };
    }
    if (rawSettings === null) {
      return { status: 'empty', siteSettings: null };
    }

    const bannerPair = resolveBannerImagePair(
      rawSettings.brandAssets?.bannerImage,
      rawSettings.brandAssets?.bannerImageSmall,
      FALLBACK_SITE_SETTINGS.brandAssets.bannerImage,
      FALLBACK_SITE_SETTINGS.brandAssets.bannerImageSmall
    );

    const siteSettings: SiteSettingsData = {
      businessName: rawSettings.businessName,
      shortName: rawSettings.shortName,
      heroHeadline: rawSettings.heroHeadline,
      city: rawSettings.city,
      country: rawSettings.country,
      locationLabel: rawSettings.locationLabel,
      orderPhone: rawSettings.orderPhone,
      whatsappCountryCode: rawSettings.whatsappCountryCode,
      whatsappNumber: rawSettings.whatsappNumber,
      facebookName: rawSettings.facebookName,
      facebookUrl: rawSettings.facebookUrl,
      currency: rawSettings.currency,
      publicUrl: rawSettings.publicUrl,
      brandAssets: {
        logo: resolveAssetRef(
          rawSettings.brandAssets?.logo,
          FALLBACK_SITE_SETTINGS.brandAssets.logo
        ),
        heroLogo: resolveAssetRef(
          rawSettings.brandAssets?.heroLogo,
          FALLBACK_SITE_SETTINGS.brandAssets.heroLogo
        ),
        bannerImage: bannerPair.bannerImage,
        bannerImageSmall: bannerPair.bannerImageSmall,
        developerLogo: resolveAssetRef(
          rawSettings.brandAssets?.developerLogo,
          FALLBACK_SITE_SETTINGS.brandAssets.developerLogo
        ),
        ogImage: resolveAssetRef(
          rawSettings.brandAssets?.ogImage,
          FALLBACK_SITE_SETTINGS.brandAssets.ogImage
        ),
      },
    };

    return { status: 'ready', siteSettings };
  }, [rawSettings]);
}

export function useSchedulesConvex(): SchedulesQueryResult {
  const rawSchedules = useQuery(api.schedules.listSchedules, {
    includeInactive: false,
  });
  const rawDeliverySlots = useQuery(api.schedules.getDeliveryTimeSlots);

  return useMemo(() => {
    if (rawSchedules === undefined || rawDeliverySlots === undefined) {
      return {
        status: 'loading',
        localSchedule: null,
        deliverySchedule: null,
      };
    }

    const sortedSchedules = [...rawSchedules].sort(
      (a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0)
    );

    const localDoc = sortedSchedules.find((s) => s.key === 'local' && s.isActive);
    const localSchedule: ScheduleInfo | null = localDoc
      ? {
          key: localDoc.key,
          title: localDoc.title,
          openTime24: localDoc.openTime24,
          closeTime24: localDoc.closeTime24,
          openTimeDisplay: localDoc.openTimeDisplay,
          closeTimeDisplay: localDoc.closeTimeDisplay,
          openMinutes: localDoc.openMinutes,
          closeMinutes: localDoc.closeMinutes,
          slotIntervalMinutes: localDoc.slotIntervalMinutes ?? 15,
          allowAsapOption: localDoc.allowAsapOption ?? false,
          asapLabel: localDoc.asapLabel ?? 'Lo antes posible',
          quickPresets: localDoc.quickPresets ?? [],
          slots: [],
          advisoryText: localDoc.advisoryText,
          isActive: localDoc.isActive,
        }
      : null;

    const deliveryDoc = sortedSchedules.find((s) => s.key === 'delivery' && s.isActive);
    let deliverySchedule: ScheduleInfo | null = null;

    if (deliveryDoc) {
      const interval = deliveryDoc.slotIntervalMinutes ?? 15;
      const slots =
        rawDeliverySlots.slots.length > 0
          ? rawDeliverySlots.slots
          : buildTimeSlotsFromRange(deliveryDoc.openMinutes, deliveryDoc.closeMinutes, interval);

      deliverySchedule = {
        key: deliveryDoc.key,
        title: deliveryDoc.title,
        openTime24: deliveryDoc.openTime24,
        closeTime24: deliveryDoc.closeTime24,
        openTimeDisplay: deliveryDoc.openTimeDisplay,
        closeTimeDisplay: deliveryDoc.closeTimeDisplay,
        openMinutes: deliveryDoc.openMinutes,
        closeMinutes: deliveryDoc.closeMinutes,
        slotIntervalMinutes: interval,
        allowAsapOption: deliveryDoc.allowAsapOption ?? true,
        asapLabel: deliveryDoc.asapLabel ?? 'Lo antes posible',
        quickPresets:
          rawDeliverySlots.quickPresets.length > 0
            ? rawDeliverySlots.quickPresets
            : deliveryDoc.quickPresets ?? [],
        slots,
        advisoryText: deliveryDoc.advisoryText,
        isActive: deliveryDoc.isActive,
      };
    } else if (rawDeliverySlots.isActive) {
      deliverySchedule = {
        key: 'delivery',
        title: 'Horario de domicilio',
        openTime24: '',
        closeTime24: '',
        openTimeDisplay: rawDeliverySlots.openTimeDisplay,
        closeTimeDisplay: rawDeliverySlots.closeTimeDisplay,
        openMinutes: 0,
        closeMinutes: 0,
        slotIntervalMinutes: 15,
        allowAsapOption: rawDeliverySlots.allowAsapOption,
        asapLabel: rawDeliverySlots.asapLabel ?? 'Lo antes posible',
        quickPresets: rawDeliverySlots.quickPresets,
        slots: rawDeliverySlots.slots,
        advisoryText: rawDeliverySlots.advisoryText,
        isActive: rawDeliverySlots.isActive,
      };
    }

    return {
      status: 'ready',
      localSchedule,
      deliverySchedule,
    };
  }, [rawSchedules, rawDeliverySlots]);
}

export function useDailyOfferConvex(): DailyOfferQueryResult {
  const rawDailyOffer = useQuery(api.dailyOffers.getActiveDailyOffer);

  return useMemo(() => {
    if (rawDailyOffer === undefined) {
      return { status: 'loading', dailyOffer: null };
    }

    if (rawDailyOffer === null || !rawDailyOffer.isActive) {
      return { status: 'empty', dailyOffer: null };
    }

    const linkedItem = rawDailyOffer.menuItem ?? null;
    const imgs = resolveProductImages({
      imageKey: rawDailyOffer.imageKey || linkedItem?.imageKey,
      image: rawDailyOffer.image || linkedItem?.image,
      imageSmall: rawDailyOffer.imageSmall || linkedItem?.imageSmall,
      imageWidth: rawDailyOffer.imageWidth ?? linkedItem?.imageWidth,
      imageHeight: rawDailyOffer.imageHeight ?? linkedItem?.imageHeight,
    });

    const dailyOffer: DailyOfferData = {
      item: {
        id: rawDailyOffer.legacyMenuItemId || String(rawDailyOffer.menuItemId),
        category: linkedItem?.categorySlug ?? 'pizzas',
        categoryId: linkedItem ? String(linkedItem.categoryId) : undefined,
        categoryLabel: rawDailyOffer.categoryLabel || linkedItem?.categoryLabel || '',
        name: rawDailyOffer.name || linkedItem?.name || '',
        description: rawDailyOffer.description || linkedItem?.description || '',
        price: rawDailyOffer.price ?? linkedItem?.price ?? 0,
        currency: rawDailyOffer.currency || linkedItem?.currency || 'CUP',
        image: imgs.image,
        imageSmall: imgs.imageSmall,
        imageWidth: imgs.imageWidth,
        imageHeight: imgs.imageHeight,
        tag: rawDailyOffer.tag ?? linkedItem?.tag,
        isDailyOffer: true,
      },
      badgeText: rawDailyOffer.badgeText,
      eyebrowLabel: rawDailyOffer.eyebrowLabel,
      locationBadge: rawDailyOffer.locationBadge,
      ctaSubtitle: rawDailyOffer.ctaSubtitle,
      isActive: rawDailyOffer.isActive,
    };

    return { status: 'ready', dailyOffer };
  }, [rawDailyOffer]);
}

export function useFeaturedProductsConvex(): FeaturedProductsQueryResult {
  const rawFeatured = useQuery(api.featuredProducts.listFeaturedProducts, {
    sectionKey: FEATURED_HOME_SECTION_KEY,
    includeUnavailable: false,
  });

  return useMemo(() => {
    if (rawFeatured === undefined) {
      return { status: 'loading', items: [] };
    }

    const validItems = [...rawFeatured]
      .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
      .filter(
        (entry) =>
          entry.isActive &&
          entry.menuItem !== null &&
          entry.menuItem.isAvailable !== false &&
          (!entry.category || entry.category.isAvailable !== false)
      )
      .map((entry) => {
        const item = entry.menuItem!;
        const imgs = resolveProductImages({
          imageKey: item.imageKey,
          image: item.image,
          imageSmall: item.imageSmall,
          imageWidth: item.imageWidth,
          imageHeight: item.imageHeight,
        });
        return {
          id: item.legacyId || String(item._id),
          category: entry.category?.slug || item.categorySlug,
          categoryId: String(item.categoryId),
          categoryLabel: entry.category?.badgeLabel || item.categoryLabel,
          name: item.name,
          description: item.description,
          price: item.price,
          currency: item.currency,
          image: imgs.image,
          imageSmall: imgs.imageSmall,
          imageWidth: imgs.imageWidth,
          imageHeight: imgs.imageHeight,
          tag: item.tag,
          sortOrder: entry.sortOrder,
          isSpecialty: true,
        };
      });

    if (validItems.length === 0) {
      return { status: 'empty', items: [] };
    }

    return { status: 'ready', items: validItems };
  }, [rawFeatured]);
}

export function useMenuCatalogFallback(): MenuCatalogData {
  return useMemo(
    () => ({
      source: 'fallback',
      status: 'ready',
      isLoading: false,
      categories: MENU_CATEGORIES,
      items: MENU_ITEMS,
    }),
    []
  );
}

export function useMenuCatalogConvex(): MenuCatalogData {
  const rawCategories = useQuery(api.categories.listCategories, {
    includeUnavailable: false,
  });
  const rawItems = useQuery(api.menu.listMenuItems, {
    includeUnavailable: false,
  });

  return useMemo(() => {
    if (rawCategories === undefined || rawItems === undefined) {
      return {
        source: 'convex',
        status: 'loading',
        isLoading: true,
        categories: [],
        items: [],
      };
    }

    const availableCategories = [...rawCategories]
      .filter((cat) => cat.isAvailable !== false)
      .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));

    const categoryById = new Map(
      availableCategories.map((cat) => [String(cat._id), cat])
    );
    const categoryBySlug = new Map(
      availableCategories.map((cat) => [cat.slug.trim().toLowerCase(), cat])
    );

    const mappedCategories: MenuCategoryItem[] =
      availableCategories.length > 0
        ? [
            { id: 'all', label: 'Todos' },
            ...availableCategories.map((cat) => ({
              id: cat.slug,
              docId: String(cat._id),
              label: cat.name,
              badgeLabel: cat.badgeLabel,
              sortOrder: cat.sortOrder,
            })),
          ]
        : [];

    const mappedItems: MenuItem[] = [...rawItems]
      .filter((item) => item.isAvailable !== false)
      .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
      .reduce<MenuItem[]>((acc, item) => {
        const matchedCategory =
          categoryById.get(String(item.categoryId)) ??
          categoryBySlug.get(item.categorySlug.trim().toLowerCase());

        if (!matchedCategory) {
          return acc;
        }

        const imgs = resolveProductImages({
          imageKey: item.imageKey,
          image: item.image,
          imageSmall: item.imageSmall,
          imageWidth: item.imageWidth,
          imageHeight: item.imageHeight,
        });

        acc.push({
          id: item.legacyId || String(item._id),
          category: matchedCategory.slug,
          categoryId: String(matchedCategory._id),
          categoryLabel: matchedCategory.badgeLabel || item.categoryLabel || matchedCategory.name,
          name: item.name,
          description: item.description,
          price: item.price,
          currency: item.currency,
          image: imgs.image,
          imageSmall: imgs.imageSmall,
          imageWidth: imgs.imageWidth,
          imageHeight: imgs.imageHeight,
          tag: item.tag,
          sortOrder: item.sortOrder,
        });
        return acc;
      }, []);

    const isEmpty = availableCategories.length === 0 || mappedItems.length === 0;

    return {
      source: 'convex',
      status: isEmpty && availableCategories.length === 0 && mappedItems.length === 0 ? 'empty' : 'ready',
      isLoading: false,
      categories: mappedCategories,
      items: mappedItems,
    };
  }, [rawCategories, rawItems]);
}
