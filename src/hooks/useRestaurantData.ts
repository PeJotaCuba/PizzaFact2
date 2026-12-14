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
import { resolveAssetRef, resolveProductImages } from '../lib/imageResolver';

export interface HomeRestaurantData {
  source: 'convex' | 'fallback';
  isLoading: boolean;
  siteSettings: SiteSettingsData;
  localSchedule: ScheduleInfo;
  deliverySchedule: ScheduleInfo;
  dailyOffer: DailyOfferData | null;
  featuredItems: MenuItem[];
}

export interface MenuCatalogData {
  source: 'convex' | 'fallback';
  isLoading: boolean;
  categories: MenuCategoryItem[];
  items: MenuItem[];
}

function getFallbackDailyOffer(): DailyOfferData {
  const item = MENU_ITEMS.find((entry) => entry.isDailyOffer) ?? MENU_ITEMS[0];
  return {
    item,
    badgeText: 'La oferta del día',
    eyebrowLabel: 'DESDE BAYAMO',
    locationBadge: 'BAYAMO • CUBA',
    ctaSubtitle: 'Llama y pide la tuya',
    isActive: true,
  };
}

function getFallbackFeaturedItems(): MenuItem[] {
  return MENU_ITEMS.filter((entry) => entry.isSpecialty).slice(0, 4);
}

export function useHomeFallbackData(): HomeRestaurantData {
  return useMemo(
    () => ({
      source: 'fallback',
      isLoading: false,
      siteSettings: FALLBACK_SITE_SETTINGS,
      localSchedule: FALLBACK_LOCAL_SCHEDULE,
      deliverySchedule: FALLBACK_DELIVERY_SCHEDULE,
      dailyOffer: getFallbackDailyOffer(),
      featuredItems: getFallbackFeaturedItems(),
    }),
    []
  );
}

export function useHomeConvexData(): HomeRestaurantData {
  const rawSettings = useQuery(api.siteSettings.getSiteSettings);
  const rawSchedules = useQuery(api.schedules.listSchedules, {});
  const rawDeliverySlots = useQuery(api.schedules.getDeliveryTimeSlots);
  const rawDailyOffer = useQuery(api.dailyOffers.getActiveDailyOffer);
  const rawFeatured = useQuery(api.featuredProducts.listFeaturedProducts, {});

  return useMemo(() => {
    const isLoading =
      rawSettings === undefined ||
      rawSchedules === undefined ||
      rawDeliverySlots === undefined ||
      rawDailyOffer === undefined ||
      rawFeatured === undefined;

    const hasAnyConvexData =
      rawSettings !== undefined ||
      rawSchedules !== undefined ||
      rawDailyOffer !== undefined ||
      rawFeatured !== undefined;

    const siteSettings: SiteSettingsData = rawSettings
      ? {
          businessName: rawSettings.businessName,
          shortName: rawSettings.shortName,
          heroHeadline: rawSettings.heroHeadline,
          city: rawSettings.city,
          country: rawSettings.country,
          locationLabel: FALLBACK_SITE_SETTINGS.locationLabel,
          orderPhone: FALLBACK_SITE_SETTINGS.orderPhone,
          whatsappCountryCode: FALLBACK_SITE_SETTINGS.whatsappCountryCode,
          whatsappNumber: FALLBACK_SITE_SETTINGS.whatsappNumber,
          facebookName: rawSettings.facebookName,
          facebookUrl: FALLBACK_SITE_SETTINGS.facebookUrl,
          currency: rawSettings.currency,
          publicUrl: rawSettings.publicUrl,
          brandAssets: {
            logo: resolveAssetRef(
              rawSettings.brandAssets.logo,
              FALLBACK_SITE_SETTINGS.brandAssets.logo
            ),
            heroLogo: resolveAssetRef(
              rawSettings.brandAssets.heroLogo,
              FALLBACK_SITE_SETTINGS.brandAssets.heroLogo
            ),
            bannerImage: resolveAssetRef(
              rawSettings.brandAssets.bannerImage,
              FALLBACK_SITE_SETTINGS.brandAssets.bannerImage
            ),
            bannerImageSmall: resolveAssetRef(
              rawSettings.brandAssets.bannerImageSmall,
              FALLBACK_SITE_SETTINGS.brandAssets.bannerImageSmall
            ),
            developerLogo: resolveAssetRef(
              rawSettings.brandAssets.developerLogo,
              FALLBACK_SITE_SETTINGS.brandAssets.developerLogo
            ),
            ogImage: resolveAssetRef(
              rawSettings.brandAssets.ogImage,
              FALLBACK_SITE_SETTINGS.brandAssets.ogImage
            ),
          },
        }
      : FALLBACK_SITE_SETTINGS;

    let localSchedule = FALLBACK_LOCAL_SCHEDULE;
    let deliverySchedule = FALLBACK_DELIVERY_SCHEDULE;

    if (rawSchedules !== undefined) {
      const localDoc = rawSchedules.find((s) => s.key === 'local');
      if (localDoc) {
        localSchedule = {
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
        };
      }

      const deliveryDoc = rawSchedules.find((s) => s.key === 'delivery');
      if (deliveryDoc) {
        const interval = deliveryDoc.slotIntervalMinutes ?? 15;
        const slots =
          rawDeliverySlots && rawDeliverySlots.slots.length > 0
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
            rawDeliverySlots && rawDeliverySlots.quickPresets.length > 0
              ? rawDeliverySlots.quickPresets
              : deliveryDoc.quickPresets ?? FALLBACK_DELIVERY_SCHEDULE.quickPresets,
          slots,
          advisoryText: deliveryDoc.advisoryText,
          isActive: deliveryDoc.isActive,
        };
      } else if (rawDeliverySlots !== undefined) {
        deliverySchedule = {
          ...FALLBACK_DELIVERY_SCHEDULE,
          isActive: rawDeliverySlots.isActive,
          openTimeDisplay:
            rawDeliverySlots.openTimeDisplay || FALLBACK_DELIVERY_SCHEDULE.openTimeDisplay,
          closeTimeDisplay:
            rawDeliverySlots.closeTimeDisplay || FALLBACK_DELIVERY_SCHEDULE.closeTimeDisplay,
          allowAsapOption: rawDeliverySlots.allowAsapOption,
          asapLabel: rawDeliverySlots.asapLabel ?? 'Lo antes posible',
          quickPresets: rawDeliverySlots.quickPresets,
          slots: rawDeliverySlots.slots,
          advisoryText: rawDeliverySlots.advisoryText,
        };
      }
    }

    let dailyOffer: DailyOfferData | null;
    if (rawDailyOffer === undefined) {
      dailyOffer = getFallbackDailyOffer();
    } else if (rawDailyOffer === null) {
      dailyOffer = null;
    } else {
      const imgs = resolveProductImages({
        imageKey: rawDailyOffer.imageKey,
        image: rawDailyOffer.image,
        imageSmall: rawDailyOffer.imageSmall,
        imageWidth: rawDailyOffer.imageWidth,
        imageHeight: rawDailyOffer.imageHeight,
      });
      dailyOffer = {
        item: {
          id: rawDailyOffer.legacyMenuItemId || String(rawDailyOffer.menuItemId),
          category: rawDailyOffer.menuItem?.categorySlug ?? 'bocaditos',
          categoryLabel: rawDailyOffer.categoryLabel,
          name: rawDailyOffer.name,
          description: rawDailyOffer.description,
          price: rawDailyOffer.price,
          currency: rawDailyOffer.currency,
          image: imgs.image,
          imageSmall: imgs.imageSmall,
          imageWidth: imgs.imageWidth,
          imageHeight: imgs.imageHeight,
          tag: rawDailyOffer.tag,
          isDailyOffer: true,
        },
        badgeText: rawDailyOffer.badgeText,
        eyebrowLabel: rawDailyOffer.eyebrowLabel,
        locationBadge: rawDailyOffer.locationBadge,
        ctaSubtitle: rawDailyOffer.ctaSubtitle,
        isActive: rawDailyOffer.isActive,
      };
    }

    let featuredItems: MenuItem[];
    if (rawFeatured === undefined) {
      featuredItems = getFallbackFeaturedItems();
    } else {
      featuredItems = rawFeatured
        .filter((entry) => entry.menuItem !== null)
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
            category: item.categorySlug,
            categoryLabel: item.categoryLabel,
            name: item.name,
            description: item.description,
            price: item.price,
            currency: item.currency,
            image: imgs.image,
            imageSmall: imgs.imageSmall,
            imageWidth: imgs.imageWidth,
            imageHeight: imgs.imageHeight,
            tag: item.tag,
            isSpecialty: true,
          };
        });
    }

    return {
      source: hasAnyConvexData ? 'convex' : 'fallback',
      isLoading,
      siteSettings,
      localSchedule,
      deliverySchedule,
      dailyOffer,
      featuredItems,
    };
  }, [rawSettings, rawSchedules, rawDeliverySlots, rawDailyOffer, rawFeatured]);
}

export function useMenuCatalogFallback(): MenuCatalogData {
  return useMemo(
    () => ({
      source: 'fallback',
      isLoading: false,
      categories: MENU_CATEGORIES,
      items: MENU_ITEMS,
    }),
    []
  );
}

export function useMenuCatalogConvex(): MenuCatalogData {
  const rawCategories = useQuery(api.categories.listCategories, {});
  const rawItems = useQuery(api.menu.listMenuItems, {});

  return useMemo(() => {
    const isLoading = rawCategories === undefined || rawItems === undefined;

    const categories: MenuCategoryItem[] =
      rawCategories !== undefined
        ? [
            { id: 'all', label: 'Todos' },
            ...rawCategories.map((cat) => ({
              id: cat.slug,
              label: cat.name,
              badgeLabel: cat.badgeLabel,
            })),
          ]
        : MENU_CATEGORIES;

    const items: MenuItem[] =
      rawItems !== undefined
        ? rawItems.map((item) => {
            const imgs = resolveProductImages({
              imageKey: item.imageKey,
              image: item.image,
              imageSmall: item.imageSmall,
              imageWidth: item.imageWidth,
              imageHeight: item.imageHeight,
            });
            return {
              id: item.legacyId || String(item._id),
              category: item.categorySlug,
              categoryLabel: item.categoryLabel,
              name: item.name,
              description: item.description,
              price: item.price,
              currency: item.currency,
              image: imgs.image,
              imageSmall: imgs.imageSmall,
              imageWidth: imgs.imageWidth,
              imageHeight: imgs.imageHeight,
              tag: item.tag,
            };
          })
        : MENU_ITEMS;

    return {
      source: rawItems !== undefined ? 'convex' : 'fallback',
      isLoading,
      categories,
      items,
    };
  }, [rawCategories, rawItems]);
}
