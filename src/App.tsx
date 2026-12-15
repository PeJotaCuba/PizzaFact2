/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Phone,
  Flame,
  Heart,
  Utensils,
  ArrowUpRight,
  MapPin,
  ChevronRight,
  Menu as MenuIcon,
  X,
  ClipboardList,
  Clock,
  Facebook,
  AlertTriangle,
} from 'lucide-react';
import { ConvexProvider } from 'convex/react';
import { ConvexErrorBoundary, formatConvexQueryError } from './components/ConvexErrorBoundary';
import type { OrderStep } from './components/OrderModal';
import {
  DailyOfferData,
  FALLBACK_SITE_SETTINGS,
  MenuItem,
  OrderItem,
  ScheduleInfo,
  SiteSettingsData,
} from './data/menuData';
import { convexClient } from './lib/convexClient';
import {
  QueryLoadStatus,
  useDailyOfferConvex,
  useFeaturedProductsConvex,
  useHomeFallbackData,
  useSchedulesConvex,
  useSiteSettingsConvex,
} from './hooks/useRestaurantData';

// Code-split secondary route and modal to shrink initial JS bundle
const FullMenuPage = lazy(() =>
  import('./components/FullMenuPage').then((m) => ({ default: m.FullMenuPage }))
);
const OrderModal = lazy(() =>
  import('./components/OrderModal').then((m) => ({ default: m.OrderModal }))
);

const HERO_BACKDROP_IMAGE = '/assets/fondohero.jpeg';

function normalizePath(pathname: string): string {
  const cleaned = pathname.replace(/\/+$/, '');
  return cleaned === '' ? '/' : cleaned;
}

interface SchedulesState {
  status: 'loading' | 'ready';
  localSchedule: ScheduleInfo | null;
  deliverySchedule: ScheduleInfo | null;
  error: Error | null;
}

const ConvexSchedulesBridge: React.FC<{
  onUpdate: (state: SchedulesState) => void;
}> = ({ onUpdate }) => {
  const result = useSchedulesConvex();
  useEffect(() => {
    onUpdate({
      status: result.status,
      localSchedule: result.localSchedule,
      deliverySchedule: result.deliverySchedule,
      error: null,
    });
  }, [onUpdate, result.deliverySchedule, result.localSchedule, result.status]);
  return null;
};

interface DailyOfferCardProps {
  dailyOffer: DailyOfferData;
  currency: string;
  city: string;
  brandName: string;
  onOrderDailyOffer: (offer: DailyOfferData) => void;
}

const DailyOfferCard: React.FC<DailyOfferCardProps> = ({
  dailyOffer,
  currency,
  city,
  brandName,
  onOrderDailyOffer,
}) => {
  const hasDistinctSmall = Boolean(
    dailyOffer.item.imageSmall && dailyOffer.item.imageSmall !== dailyOffer.item.image
  );

  return (
    <div className="w-full max-w-md animate-float-slow rounded-2xl bg-[#1F1D1B]/95 border border-white/15 p-5 shadow-2xl text-left">
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/10">
        <div className="flex items-center gap-2 text-xs font-semibold text-[#F5B324] uppercase tracking-wider">
          <span>{dailyOffer.badgeText}</span>
          {city && (
            <>
              <span aria-hidden="true" className="text-white/30">
                ·
              </span>
              <span className="text-[#D6CFC7]">{city}</span>
            </>
          )}
        </div>
      </div>

      <div className="py-4">
        <div className="relative rounded-xl overflow-hidden border border-white/10 aspect-[16/10] bg-[#141311]">
          <img
            src={dailyOffer.item.image}
            srcSet={
              hasDistinctSmall
                ? `${dailyOffer.item.imageSmall} 320w, ${dailyOffer.item.image} 720w`
                : undefined
            }
            sizes={hasDistinctSmall ? '(max-width: 640px) calc(100vw - 4.5rem), 400px' : undefined}
            width={dailyOffer.item.imageWidth}
            height={dailyOffer.item.imageHeight}
            loading="eager"
            decoding="async"
            fetchPriority="high"
            alt={`${dailyOffer.item.name} — ${dailyOffer.badgeText} en ${brandName}`}
            className="w-full h-full object-cover"
          />
          <div className="absolute top-3 right-3 px-3 py-1 rounded-full text-xs font-bold bg-[#141311]/90 text-[#FBBF24] border border-white/15 shadow-md tabular-nums">
            {dailyOffer.item.price} {dailyOffer.item.currency || currency}
          </div>
        </div>
      </div>

      <div className="pt-3 border-t border-white/10 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-serif text-base font-bold text-white truncate">
            {dailyOffer.item.name}
          </h2>
          <p className="text-xs text-[#C8C0B7] truncate">{dailyOffer.ctaSubtitle}</p>
        </div>
        <button
          onClick={() => onOrderDailyOffer(dailyOffer)}
          className="px-5 py-2.5 min-h-[40px] rounded-full text-xs font-bold uppercase tracking-wider text-white bg-[#D93829] hover:bg-[#BF2B1D] active:scale-95 transition-all shrink-0 cursor-pointer"
        >
          Pedir
        </button>
      </div>
    </div>
  );
};

const DailyOfferSkeleton: React.FC = () => (
  <div
    className="w-full max-w-md rounded-2xl bg-[#1F1D1B]/95 border border-white/15 p-5 shadow-2xl animate-pulse"
    aria-label="Cargando oferta del día"
  >
    <div className="pb-3 border-b border-white/10">
      <div className="h-3 w-36 rounded bg-white/15" />
    </div>
    <div className="py-4">
      <div className="rounded-xl aspect-[16/10] bg-white/10" />
    </div>
    <div className="pt-3 border-t border-white/10 flex items-center justify-between gap-3">
      <div className="space-y-2 flex-1">
        <div className="h-4 w-40 rounded bg-white/15" />
        <div className="h-3 w-28 rounded bg-white/10" />
      </div>
      <div className="h-10 w-20 rounded-full bg-white/15" />
    </div>
  </div>
);

const ConvexDailyOfferSlot: React.FC<{
  currency: string;
  city: string;
  brandName: string;
  onOrderDailyOffer: (offer: DailyOfferData) => void;
}> = ({ currency, city, brandName, onOrderDailyOffer }) => {
  const { status, dailyOffer } = useDailyOfferConvex();

  if (status === 'loading') {
    return <DailyOfferSkeleton />;
  }
  if (status === 'empty' || !dailyOffer || !dailyOffer.isActive) {
    return null;
  }
  return (
    <DailyOfferCard
      dailyOffer={dailyOffer}
      currency={currency}
      city={city}
      brandName={brandName}
      onOrderDailyOffer={onOrderDailyOffer}
    />
  );
};

interface FeaturedProductsGridProps {
  status: QueryLoadStatus;
  items: MenuItem[];
  currency: string;
  brandName: string;
  city: string;
  onOrderItem: (item: MenuItem) => void;
}

const FeaturedProductsGrid: React.FC<FeaturedProductsGridProps> = ({
  status,
  items,
  currency,
  brandName,
  city,
  onOrderItem,
}) => {
  if (status === 'loading') {
    return (
      <div
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6"
        aria-label="Cargando especialidades de la casa"
      >
        {[...Array(4)].map((_, idx) => (
          <div
            key={idx}
            className="rounded-2xl overflow-hidden bg-[#252320] border border-white/10 animate-pulse"
          >
            <div className="aspect-[4/3] bg-white/10" />
            <div className="p-5 space-y-3">
              <div className="h-3 w-24 rounded bg-white/10" />
              <div className="h-5 w-36 rounded bg-white/15" />
              <div className="h-3 w-full rounded bg-white/10" />
              <div className="h-4 w-28 rounded bg-white/15 pt-2" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (status === 'empty' || items.length === 0) {
    return (
      <div className="rounded-2xl p-8 text-center bg-[#252320] border border-white/10 text-sm text-[#D6CFC7]">
        No hay especialidades destacadas disponibles en este momento.
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
      {items.map((item) => {
        const hasDistinctSmall = Boolean(item.imageSmall && item.imageSmall !== item.image);
        return (
          <div
            key={item.id}
            className="rounded-2xl overflow-hidden bg-[#252320] border border-white/10 hover:border-[#F5B324]/50 transition-all duration-200 hover:-translate-y-0.5 shadow-lg group flex flex-col justify-between"
          >
            <div>
              <div className="relative aspect-[4/3] overflow-hidden bg-[#141311]">
                <img
                  src={item.image}
                  srcSet={
                    hasDistinctSmall
                      ? `${item.imageSmall} 320w, ${item.image} 720w`
                      : undefined
                  }
                  sizes={
                    hasDistinctSmall
                      ? '(max-width: 640px) calc(100vw - 2rem), (max-width: 1024px) 45vw, 290px'
                      : undefined
                  }
                  width={item.imageWidth}
                  height={item.imageHeight}
                  loading="lazy"
                  decoding="async"
                  alt={`${item.name} en ${brandName}${city ? `, ${city}` : ''}`}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                />
                <div className="absolute top-3 right-3 px-3 py-1 rounded-full text-xs font-bold bg-[#141311]/90 text-[#FBBF24] border border-white/15 tabular-nums">
                  {item.price} {item.currency || currency}
                </div>
              </div>
              <div className="p-5 pb-2 space-y-2">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#F5B324]">
                  {item.categoryLabel}
                </p>
                <h3 className="font-serif text-lg font-bold text-white group-hover:text-[#F5B324] transition-colors">
                  {item.name}
                </h3>
                <p className="text-xs text-[#C8C0B7] leading-relaxed">{item.description}</p>
              </div>
            </div>
            <div className="px-5 pb-4 pt-2">
              <button
                onClick={() => onOrderItem(item)}
                className="text-xs font-bold text-[#F5B324] group-hover:text-white inline-flex items-center gap-1 py-2 transition-colors cursor-pointer"
              >
                <span>Pedir especialidad</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
};

const ConvexFeaturedProductsSlot: React.FC<{
  currency: string;
  brandName: string;
  city: string;
  onOrderItem: (item: MenuItem) => void;
}> = ({ currency, brandName, city, onOrderItem }) => {
  const { status, items } = useFeaturedProductsConvex();
  return (
    <FeaturedProductsGrid
      status={status}
      items={items}
      currency={currency}
      brandName={brandName}
      city={city}
      onOrderItem={onOrderItem}
    />
  );
};

interface RestaurantAppShellProps {
  useConvex: boolean;
  settingsStatus: QueryLoadStatus;
  siteSettings: SiteSettingsData | null;
  settingsError: Error | null;
  schedulesState: SchedulesState;
  fallbackDailyOffer?: DailyOfferData | null;
  fallbackFeaturedItems?: MenuItem[];
}

function RestaurantAppShell({
  useConvex,
  settingsStatus,
  siteSettings,
  settingsError,
  schedulesState,
  fallbackDailyOffer = null,
  fallbackFeaturedItems = [],
}: RestaurantAppShellProps) {
  const effectiveSettings =
    settingsStatus === 'ready' && siteSettings
      ? siteSettings
      : !useConvex
        ? FALLBACK_SITE_SETTINGS
        : null;

  const isSettingsLoading = useConvex && settingsStatus === 'loading';
  const isSettingsMissing = useConvex && settingsStatus === 'empty';

  const brandName = effectiveSettings?.businessName ?? 'Pizza Factory';
  const heroHeadline = effectiveSettings?.heroHeadline ?? '';
  const city = effectiveSettings?.city ?? '';
  const locationLabel = effectiveSettings?.locationLabel ?? '';
  const orderPhone = effectiveSettings?.orderPhone ?? '';
  const facebookName = effectiveSettings?.facebookName || brandName;
  const facebookUrl = effectiveSettings?.facebookUrl ?? '';
  const currency = effectiveSettings?.currency ?? 'CUP';
  const brandAssets = effectiveSettings?.brandAssets;

  const { localSchedule, deliverySchedule, error: schedulesError } = schedulesState;

  const [currentPath, setCurrentPath] = useState<string>(() =>
    normalizePath(window.location.pathname)
  );
  const [orderModalOpen, setOrderModalOpen] = useState(false);
  const [orderMode, setOrderMode] = useState<'menu' | 'daily-offer'>('menu');
  const [orderStep, setOrderStep] = useState<OrderStep>('delivery');
  const [orderItems, setOrderItems] = useState<OrderItem[]>([]);
  const [selectedDailyOffer, setSelectedDailyOffer] = useState<DailyOfferData | null>(null);
  const [dailyOfferQty, setDailyOfferQty] = useState<number>(1);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showFloatingOrder, setShowFloatingOrder] = useState(false);
  const heroSectionRef = useRef<HTMLElement | null>(null);
  const finalBannerRef = useRef<HTMLElement | null>(null);
  const footerRef = useRef<HTMLElement | null>(null);

  const isMenuPage = currentPath === '/carta';

  useEffect(() => {
    const handlePopState = () => {
      setCurrentPath(normalizePath(window.location.pathname));
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Sync page title, meta description, canonical URL, Open Graph, and JSON-LD per route
  useEffect(() => {
    if (!effectiveSettings) return;

    const origin =
      effectiveSettings.publicUrl.replace(/\/+$/, '') || window.location.origin;
    const canonicalPath = isMenuPage ? '/carta' : '/';
    const canonicalUrl = `${origin}${canonicalPath}`;
    const rawOgImage = effectiveSettings.brandAssets.ogImage || HERO_BACKDROP_IMAGE;
    const ogImageUrl =
      rawOgImage.startsWith('http://') || rawOgImage.startsWith('https://')
        ? rawOgImage
        : `${origin}${rawOgImage.startsWith('/') ? rawOgImage : `/${rawOgImage}`}`;

    const title = isMenuPage
      ? `La Carta | ${effectiveSettings.businessName} — ${effectiveSettings.city}`
      : `${effectiveSettings.businessName} | ${effectiveSettings.heroHeadline} — ${effectiveSettings.city}`;
    const description = isMenuPage
      ? `Explora la carta completa de ${effectiveSettings.businessName} en ${effectiveSettings.city} con precios en ${effectiveSettings.currency}. Pide al ${effectiveSettings.orderPhone}.`
      : `Disfruta pizzas recién horneadas, espaguetis, hamburguesas y bebidas frías en ${effectiveSettings.businessName}, ${effectiveSettings.city}. ${effectiveSettings.heroHeadline}. Pedidos a domicilio al ${effectiveSettings.orderPhone}.`;

    document.title = title;

    const setMeta = (attr: 'name' | 'property', key: string, content: string) => {
      let tag = document.head.querySelector(`meta[${attr}="${key}"]`) as HTMLMetaElement | null;
      if (!tag) {
        tag = document.createElement('meta');
        tag.setAttribute(attr, key);
        document.head.appendChild(tag);
      }
      tag.setAttribute('content', content);
    };

    setMeta('name', 'description', description);
    setMeta('property', 'og:site_name', effectiveSettings.businessName);
    setMeta('property', 'og:url', canonicalUrl);
    setMeta('property', 'og:title', title);
    setMeta('property', 'og:description', description);
    setMeta('property', 'og:image', ogImageUrl);
    setMeta('name', 'twitter:title', title);
    setMeta('name', 'twitter:description', description);
    setMeta('name', 'twitter:image', ogImageUrl);

    let canonicalLink = document.head.querySelector(
      'link[rel="canonical"]'
    ) as HTMLLinkElement | null;
    if (!canonicalLink) {
      canonicalLink = document.createElement('link');
      canonicalLink.setAttribute('rel', 'canonical');
      document.head.appendChild(canonicalLink);
    }
    canonicalLink.setAttribute('href', canonicalUrl);

    const ldScript = document.getElementById('structured-data');
    if (ldScript?.textContent) {
      try {
        const schema = JSON.parse(ldScript.textContent);
        schema.name = effectiveSettings.businessName;
        schema.url = `${origin}/`;
        schema.image = ogImageUrl;
        schema.telephone = `+${effectiveSettings.whatsappCountryCode}${effectiveSettings.orderPhone}`;
        schema.sameAs = effectiveSettings.facebookUrl ? [effectiveSettings.facebookUrl] : [];
        schema.address = {
          '@type': 'PostalAddress',
          streetAddress: effectiveSettings.locationLabel,
          addressLocality: effectiveSettings.city,
          addressCountry: 'CU',
        };
        if (schema.hasMenu && typeof schema.hasMenu === 'object') {
          schema.hasMenu.name = `Carta de ${effectiveSettings.businessName}`;
          schema.hasMenu.url = `${origin}/carta`;
        }
        ldScript.textContent = JSON.stringify(schema);
      } catch {
        // Ignore malformed JSON-LD
      }
    }
  }, [effectiveSettings, isMenuPage]);

  // Zero-reflow IntersectionObserver tracking for floating CTA visibility
  useEffect(() => {
    let heroPassed = false;
    let finalBannerVisible = false;
    let footerVisible = false;

    const syncVisibility = () => {
      if (footerVisible || finalBannerVisible) {
        setShowFloatingOrder(false);
        return;
      }
      setShowFloatingOrder(isMenuPage || heroPassed);
    };

    syncVisibility();

    const observers: IntersectionObserver[] = [];

    if (footerRef.current) {
      const footerObserver = new IntersectionObserver(
        ([entry]) => {
          footerVisible = entry.isIntersecting;
          syncVisibility();
        },
        { threshold: 0 }
      );
      footerObserver.observe(footerRef.current);
      observers.push(footerObserver);
    }

    if (!isMenuPage) {
      if (heroSectionRef.current) {
        const heroObserver = new IntersectionObserver(
          ([entry]) => {
            heroPassed = !entry.isIntersecting && entry.boundingClientRect.top < 80;
            syncVisibility();
          },
          { rootMargin: '-80px 0px 0px 0px', threshold: 0 }
        );
        heroObserver.observe(heroSectionRef.current);
        observers.push(heroObserver);
      }

      if (finalBannerRef.current) {
        const bannerObserver = new IntersectionObserver(
          ([entry]) => {
            finalBannerVisible = entry.isIntersecting;
            syncVisibility();
          },
          { threshold: 0 }
        );
        bannerObserver.observe(finalBannerRef.current);
        observers.push(bannerObserver);
      }
    }

    return () => {
      observers.forEach((observer) => observer.disconnect());
    };
  }, [isMenuPage]);

  const navigateTo = useCallback((path: string, hash?: string) => {
    const normalized = normalizePath(path);
    if (normalizePath(window.location.pathname) !== normalized) {
      window.history.pushState({}, '', hash ? `${normalized}${hash}` : normalized);
      setCurrentPath(normalized);
    } else if (hash) {
      window.history.replaceState({}, '', `${normalized}${hash}`);
    }

    if (hash) {
      const targetId = hash.replace('#', '');
      setTimeout(() => {
        const el = document.getElementById(targetId);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth' });
        }
      }, 60);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  const handleAddItemToOrder = useCallback((item: MenuItem) => {
    setOrderMode('menu');
    setOrderItems((prev) => {
      const existing = prev.find((entry) => entry.item.id === item.id);
      if (existing) {
        return prev.map((entry) =>
          entry.item.id === item.id ? { ...entry, quantity: entry.quantity + 1 } : entry
        );
      }
      return [...prev, { item, quantity: 1 }];
    });
    setOrderStep('build');
    setOrderModalOpen(true);
  }, []);

  const handleOpenDailyOffer = useCallback((offer: DailyOfferData) => {
    setSelectedDailyOffer(offer);
    setOrderMode('daily-offer');
    setDailyOfferQty(1);
    setOrderStep('build');
    setOrderModalOpen(true);
  }, []);

  const handleUpdateQuantity = useCallback(
    (itemId: string, delta: number) => {
      if (orderMode === 'daily-offer') {
        setDailyOfferQty((prev) => Math.max(1, prev + delta));
        return;
      }
      setOrderItems((prev) =>
        prev
          .map((entry) =>
            entry.item.id === itemId
              ? { ...entry, quantity: entry.quantity + delta }
              : entry
          )
          .filter((entry) => entry.quantity > 0)
      );
    },
    [orderMode]
  );

  const handleRemoveItem = useCallback((itemId: string) => {
    setOrderItems((prev) => prev.filter((entry) => entry.item.id !== itemId));
  }, []);

  const handleClearOrder = useCallback(() => {
    if (orderMode === 'daily-offer') {
      setDailyOfferQty(1);
      return;
    }
    setOrderItems([]);
  }, [orderMode]);

  const handleOpenOrder = useCallback(
    (item?: MenuItem) => {
      if (item) {
        handleAddItemToOrder(item);
        return;
      }
      setOrderMode('menu');
      setOrderStep(orderItems.length > 0 ? 'build' : 'delivery');
      setOrderModalOpen(true);
    },
    [handleAddItemToOrder, orderItems.length]
  );

  const handleOpenMenuReview = useCallback(() => {
    setOrderMode('menu');
    setOrderStep(orderItems.length > 0 ? 'review' : 'delivery');
    setOrderModalOpen(true);
  }, [orderItems.length]);

  const handleNavigateHome = useCallback(() => {
    navigateTo('/');
  }, [navigateTo]);

  const handleCloseModal = useCallback(() => {
    setOrderModalOpen(false);
    if (orderMode === 'daily-offer') {
      setDailyOfferQty(1);
    }
  }, [orderMode]);

  const { totalOrderCount, totalOrderAmount } = useMemo(() => {
    let count = 0;
    let amount = 0;
    for (const entry of orderItems) {
      count += entry.quantity;
      amount += entry.item.price * entry.quantity;
    }
    return { totalOrderCount: count, totalOrderAmount: amount };
  }, [orderItems]);

  const hasBannerPair = Boolean(
    brandAssets?.bannerImageSmall && brandAssets.bannerImageSmall !== brandAssets.bannerImage
  );

  const settingsErrorInfo = settingsError
    ? formatConvexQueryError(settingsError, 'api.siteSettings.getSiteSettings')
    : null;
  const schedulesErrorInfo = schedulesError
    ? formatConvexQueryError(schedulesError, 'api.schedules.listSchedules')
    : null;

  return (
    <div className="relative min-h-screen bg-[#1C1B19] text-[#F3EEE8] overflow-x-clip selection:bg-[#C83223]/30 selection:text-white">
      {/* FIXED TOP BAR — 3-zone Top Bar Contract */}
      <header className="fixed top-0 inset-x-0 z-40 w-full bg-[#1C1B19]/95 backdrop-blur-md border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 sm:h-20 flex items-center justify-between gap-4 sm:gap-8">
          {/* Zone 1: Brand Wordmark + Logo from siteSettings */}
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              navigateTo('/');
            }}
            className="flex items-center gap-2.5 group whitespace-nowrap shrink-0"
          >
            {isSettingsLoading ? (
              <>
                <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-white/10 animate-pulse shrink-0" />
                <div className="h-5 w-32 rounded bg-white/10 animate-pulse" />
              </>
            ) : (
              <>
                {brandAssets?.logo && (
                  <img
                    src={brandAssets.logo}
                    width={1600}
                    height={1600}
                    loading="eager"
                    decoding="sync"
                    alt={`Logo oficial de ${brandName}`}
                    className="w-10 h-10 sm:w-12 sm:h-12 aspect-square object-contain shrink-0 transition-transform duration-200 group-hover:scale-105"
                  />
                )}
                <span className="font-serif font-bold text-lg sm:text-xl text-white tracking-tight whitespace-nowrap shrink-0">
                  {brandName}
                </span>
              </>
            )}
          </a>

          {/* Zone 2: Clean Single-Line Nav Links */}
          <nav className="hidden lg:flex items-center gap-7 text-sm font-medium text-[#D6CFC7]">
            <a
              href="/carta"
              onClick={(e) => {
                e.preventDefault();
                navigateTo('/carta');
              }}
              className={`hover:text-white transition-colors whitespace-nowrap shrink-0 ${
                isMenuPage ? 'text-[#F5B324] font-semibold' : ''
              }`}
            >
              Menú
            </a>
            <a
              href="/#especialidades"
              onClick={(e) => {
                e.preventDefault();
                navigateTo('/', '#especialidades');
              }}
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Especialidades
            </a>
            <a
              href="/#la-casa"
              onClick={(e) => {
                e.preventDefault();
                navigateTo('/', '#la-casa');
              }}
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              La Casa
            </a>
            <a
              href="/#como-pedir"
              onClick={(e) => {
                e.preventDefault();
                navigateTo('/', '#como-pedir');
              }}
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Cómo pedir
            </a>
            <a
              href="#contacto"
              onClick={(e) => {
                e.preventDefault();
                const el = document.getElementById('contacto');
                if (el) el.scrollIntoView({ behavior: 'smooth' });
              }}
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Contacto
            </a>
          </nav>

          {/* Zone 3: Single Primary Action + Mobile Hamburger */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {isSettingsLoading ? (
              <div className="hidden sm:block h-9 w-36 rounded-full bg-white/10 animate-pulse" />
            ) : (
              <button
                onClick={() => handleOpenOrder()}
                disabled={!orderPhone && totalOrderCount === 0}
                className="hidden sm:inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-xs font-bold text-[#1A140E] bg-[#EB8C00] hover:bg-[#D98000] active:scale-[0.98] disabled:opacity-50 shadow-md transition-all whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Phone className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {totalOrderCount > 0
                    ? `Pedido (${totalOrderCount})`
                    : orderPhone
                      ? `Pedir: ${orderPhone}`
                      : 'Pedir'}
                </span>
              </button>
            )}

            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="lg:hidden min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-white hover:bg-white/10 transition-colors cursor-pointer"
              aria-label="Abrir menú de navegación"
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <MenuIcon className="w-6 h-6" />}
            </button>
          </div>
        </div>

        {/* Mobile & Tablet dropdown */}
        {mobileMenuOpen && (
          <div className="lg:hidden bg-[#1C1B19] border-b border-white/15 px-5 py-4 space-y-1 max-h-[calc(100dvh-4rem)] overflow-y-auto">
            <a
              href="/carta"
              onClick={(e) => {
                e.preventDefault();
                setMobileMenuOpen(false);
                navigateTo('/carta');
              }}
              className={`flex items-center min-h-[44px] text-sm hover:text-white py-2 ${
                isMenuPage ? 'text-[#F5B324] font-semibold' : 'text-[#E6DFD7]'
              }`}
            >
              Menú completo
            </a>
            <a
              href="/#especialidades"
              onClick={(e) => {
                e.preventDefault();
                setMobileMenuOpen(false);
                navigateTo('/', '#especialidades');
              }}
              className="flex items-center min-h-[44px] text-sm text-[#E6DFD7] hover:text-white py-2"
            >
              Especialidades
            </a>
            <a
              href="/#la-casa"
              onClick={(e) => {
                e.preventDefault();
                setMobileMenuOpen(false);
                navigateTo('/', '#la-casa');
              }}
              className="flex items-center min-h-[44px] text-sm text-[#E6DFD7] hover:text-white py-2"
            >
              La Casa
            </a>
            <a
              href="/#como-pedir"
              onClick={(e) => {
                e.preventDefault();
                setMobileMenuOpen(false);
                navigateTo('/', '#como-pedir');
              }}
              className="flex items-center min-h-[44px] text-sm text-[#E6DFD7] hover:text-white py-2"
            >
              Cómo pedir
            </a>
            <a
              href="#contacto"
              onClick={(e) => {
                e.preventDefault();
                setMobileMenuOpen(false);
                const el = document.getElementById('contacto');
                if (el) el.scrollIntoView({ behavior: 'smooth' });
              }}
              className="flex items-center min-h-[44px] text-sm text-[#E6DFD7] hover:text-white py-2"
            >
              Contacto
            </a>
            {orderPhone && (
              <button
                onClick={() => {
                  setMobileMenuOpen(false);
                  handleOpenOrder();
                }}
                className="sm:hidden w-full flex items-center justify-center gap-2 py-3 rounded-full text-xs font-bold text-[#1A140E] bg-[#EB8C00] hover:bg-[#D98000] mt-2 cursor-pointer"
              >
                <Phone className="w-3.5 h-3.5" />
                <span>Pedir: {orderPhone}</span>
              </button>
            )}
          </div>
        )}
      </header>

      <main id="inicio" className="pt-16 sm:pt-20">
        {(settingsErrorInfo || isSettingsMissing) && (
          <div className="bg-[#7F1D1D] text-white border-b border-white/15 px-4 py-3 text-xs sm:text-sm">
            <div className="max-w-7xl mx-auto flex items-center gap-2.5">
              <AlertTriangle className="w-4 h-4 text-[#FBBF24] shrink-0" />
              <span>
                {settingsErrorInfo
                  ? settingsErrorInfo.message
                  : 'No se encontró el documento siteSettings con key: "default" en Convex.'}
              </span>
            </div>
          </div>
        )}

        {isMenuPage ? (
          <Suspense fallback={<div className="min-h-[75vh] bg-[#FAF7F2]" />}>
            <FullMenuPage
              useConvex={useConvex}
              siteSettings={effectiveSettings}
              orderItems={orderItems}
              onAddItem={handleAddItemToOrder}
              onOpenOrderReview={handleOpenMenuReview}
              onNavigateHome={handleNavigateHome}
            />
          </Suspense>
        ) : (
          <>
            {/* HERO SECTION */}
            <section
              ref={heroSectionRef}
              className="relative overflow-hidden pt-10 pb-14 sm:pt-14 sm:pb-20 md:pt-16 md:pb-24 bg-[#161513]"
            >
              <div
                className="absolute inset-0 z-0 pointer-events-none select-none overflow-hidden"
                aria-hidden="true"
              >
                <img
                  src={HERO_BACKDROP_IMAGE}
                  loading="eager"
                  decoding="async"
                  fetchPriority="high"
                  alt=""
                  className="w-full h-full object-cover object-center opacity-65 contrast-[1.03] brightness-[0.98]"
                />
                <div className="absolute inset-0 bg-[#141311]/28" />
                <div className="absolute inset-0 bg-gradient-to-b from-[#1C1B19]/60 via-transparent to-[#1C1B19]/90" />
                <div className="hidden lg:block absolute inset-0 bg-[radial-gradient(ellipse_68%_60%_at_74%_44%,rgba(20,19,17,0.52)_0%,transparent_72%)]" />
              </div>

              <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
                  {/* Left Column */}
                  <div className="lg:col-span-6 flex flex-col items-center text-center space-y-6 sm:space-y-7">
                    {isSettingsLoading ? (
                      <div className="h-7 w-64 rounded bg-white/15 animate-pulse" />
                    ) : (
                      heroHeadline && (
                        <p className="font-serif italic font-bold text-lg sm:text-2xl tracking-wider uppercase text-[#F5B324] drop-shadow-[0_2px_10px_rgba(0,0,0,0.85)]">
                          {heroHeadline}
                        </p>
                      )
                    )}

                    <div className="flex justify-center w-full">
                      {isSettingsLoading ? (
                        <div className="w-56 h-56 sm:w-72 sm:h-72 rounded-full bg-white/10 animate-pulse" />
                      ) : (
                        brandAssets?.heroLogo && (
                          <img
                            src={brandAssets.heroLogo}
                            width={1600}
                            height={1600}
                            loading="eager"
                            decoding="sync"
                            fetchPriority="high"
                            alt={`${brandName}${heroHeadline ? ` — ${heroHeadline}` : ''}`}
                            className="w-56 h-56 sm:w-72 sm:h-72 aspect-square object-contain drop-shadow-[0_18px_36px_rgba(0,0,0,0.75)]"
                          />
                        )
                      )}
                    </div>

                    <div className="flex flex-col sm:flex-row items-center justify-center gap-3.5 w-full max-w-md sm:max-w-none">
                      <a
                        href="/carta"
                        onClick={(e) => {
                          e.preventDefault();
                          navigateTo('/carta');
                        }}
                        className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-8 py-4 rounded-full text-xs sm:text-sm font-bold uppercase tracking-wider text-white bg-[#D93829] hover:bg-[#BF2B1D] active:scale-[0.98] transition-all shadow-xl shadow-black/50 whitespace-nowrap"
                      >
                        <span>Ver la carta</span>
                        <ArrowUpRight className="w-4 h-4 shrink-0" />
                      </a>
                      {isSettingsLoading ? (
                        <div className="w-full sm:w-44 h-12 rounded-full bg-white/10 animate-pulse" />
                      ) : (
                        orderPhone && (
                          <button
                            onClick={() => handleOpenOrder()}
                            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-8 py-4 rounded-full text-xs sm:text-sm font-bold uppercase tracking-wider text-white bg-black/35 hover:bg-white/15 border-[1.5px] border-white/85 backdrop-blur-sm active:scale-[0.98] transition-all whitespace-nowrap cursor-pointer"
                          >
                            <Phone className="w-4 h-4 shrink-0" />
                            <span>Pedir · {orderPhone}</span>
                          </button>
                        )
                      )}
                    </div>
                  </div>

                  {/* Right Column */}
                  <div className="lg:col-span-6 flex flex-col items-center lg:items-start text-center lg:text-left space-y-7">
                    <div className="max-w-xl space-y-4">
                      <h1 className="font-serif text-4xl sm:text-5xl lg:text-6xl font-bold text-white tracking-tight leading-[1.08] [text-wrap:balance]">
                        Horneado al momento
                        {city && (
                          <span className="block mt-1 font-normal italic text-[#F5B324]">
                            para compartir en {city}
                          </span>
                        )}
                      </h1>

                      <p className="text-sm sm:text-base text-[#E6DFD7] leading-relaxed">
                        Pizzas con abundante queso al salir del horno, espaguetis calientes, hamburguesas generosas y bebidas bien frías. Un punto de encuentro para disfrutar en el local o recibir caliente en casa.
                      </p>
                    </div>

                    {/* Schedule Block */}
                    {schedulesState.status === 'loading' ? (
                      <div className="w-full max-w-md rounded-2xl bg-[#1C1B19]/90 border border-white/15 px-5 py-4 animate-pulse">
                        <div className="h-4 w-48 rounded bg-white/15" />
                      </div>
                    ) : schedulesErrorInfo ? (
                      <div className="w-full max-w-md rounded-2xl bg-[#1C1B19]/90 border border-[#FCA5A5]/40 px-5 py-3.5 text-xs text-[#FCA5A5]">
                        {schedulesErrorInfo.message}
                      </div>
                    ) : (
                      localSchedule &&
                      localSchedule.isActive && (
                        <div className="w-full max-w-md rounded-2xl bg-[#1C1B19]/90 border border-white/15 px-5 py-3.5 shadow-lg">
                          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-center sm:text-left">
                            <span className="text-xs font-semibold tracking-wider uppercase text-[#F5B324]">
                              {localSchedule.title}
                            </span>
                            <div className="flex items-center justify-center sm:justify-end gap-2.5 text-sm font-medium text-white tabular-nums">
                              <Clock className="w-4 h-4 text-[#F5B324] shrink-0" />
                              <span>
                                {localSchedule.openTimeDisplay} — {localSchedule.closeTimeDisplay}
                              </span>
                            </div>
                          </div>
                        </div>
                      )
                    )}

                    {/* Daily Offer Card (Reactive from Convex; hidden if none active) */}
                    {useConvex ? (
                      <ConvexErrorBoundary
                        fallback={(error, reset) => {
                          const info = formatConvexQueryError(
                            error,
                            'api.dailyOffers.getActiveDailyOffer'
                          );
                          return (
                            <div className="w-full max-w-md rounded-2xl bg-[#1F1D1B]/95 border border-[#FCA5A5]/40 p-4 text-left space-y-2">
                              <div className="flex items-center gap-2 text-xs font-semibold text-[#FCA5A5]">
                                <AlertTriangle className="w-4 h-4 shrink-0" />
                                <span>No se pudo cargar la oferta del día</span>
                              </div>
                              <p className="text-xs text-[#E6DFD7]">{info.message}</p>
                              <button
                                type="button"
                                onClick={reset}
                                className="text-xs font-bold text-[#F5B324] hover:underline cursor-pointer"
                              >
                                Reintentar
                              </button>
                            </div>
                          );
                        }}
                      >
                        <ConvexDailyOfferSlot
                          currency={currency}
                          city={city}
                          brandName={brandName}
                          onOrderDailyOffer={handleOpenDailyOffer}
                        />
                      </ConvexErrorBoundary>
                    ) : (
                      fallbackDailyOffer &&
                      fallbackDailyOffer.isActive && (
                        <DailyOfferCard
                          dailyOffer={fallbackDailyOffer}
                          currency={currency}
                          city={city}
                          brandName={brandName}
                          onOrderDailyOffer={handleOpenDailyOffer}
                        />
                      )
                    )}
                  </div>
                </div>
              </div>
            </section>

            {/* MARQUEE RIBBON */}
            <section className="relative overflow-hidden py-3.5 bg-[#C83223] border-y border-white/15">
              <div className="animate-marquee flex items-center whitespace-nowrap text-white font-bold text-xs sm:text-sm tracking-[0.2em] uppercase select-none">
                {[...Array(4)].map((_, i) => (
                  <span key={i} className="flex items-center gap-8 px-4">
                    <span>{brandName.toUpperCase()}</span>
                    {heroHeadline && (
                      <>
                        <span className="text-[#F5B324]">•</span>
                        <span>{heroHeadline.toUpperCase()}</span>
                      </>
                    )}
                    <span className="text-[#F5B324]">•</span>
                    <span>PIZZAS</span>
                    <span className="text-[#F5B324]">•</span>
                    <span>ESPAGUETIS</span>
                    <span className="text-[#F5B324]">•</span>
                    <span>HAMBURGUESAS</span>
                    {city && (
                      <>
                        <span className="text-[#F5B324]">•</span>
                        <span>{city.toUpperCase()}</span>
                      </>
                    )}
                    <span className="text-[#F5B324]">•</span>
                  </span>
                ))}
              </div>
            </section>

            {/* SECCIÓN "LA CASA" */}
            <section
              id="la-casa"
              className="bg-[#FAF7F2] text-[#1C1B19] py-16 sm:py-20 md:py-24 px-4 sm:px-6 lg:px-8"
            >
              <div className="max-w-7xl mx-auto">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 items-end mb-10 md:mb-14">
                  <div className="lg:col-span-7 space-y-2">
                    <span className="text-xs uppercase tracking-[0.2em] font-bold text-[#C83223]">
                      La casa
                    </span>
                    <h2 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-bold text-[#1C1B19] [text-wrap:balance]">
                      Un rincón de {city || 'la ciudad'}
                      {heroHeadline && (
                        <span className="block mt-1.5 font-normal italic text-[#C83223]">
                          {heroHeadline.toLowerCase()}
                        </span>
                      )}
                    </h2>
                  </div>
                  <div className="lg:col-span-5">
                    <p className="text-base text-[#575049] leading-relaxed">
                      Aquí vienes a disfrutar comida caliente preparada al momento, compartir en familia y vivir un ambiente cercano sin complicaciones.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  <div className="rounded-2xl p-7 bg-white border border-[#E7E1D8] shadow-sm flex flex-col justify-between">
                    <div>
                      <div className="w-12 h-12 rounded-xl bg-[#FDF1EE] text-[#C83223] flex items-center justify-center mb-5">
                        <Flame className="w-6 h-6" />
                      </div>
                      <h3 className="font-serif text-xl font-bold text-[#1C1B19] mb-2.5">
                        Horneado y al momento
                      </h3>
                      <p className="text-sm text-[#575049] leading-relaxed mb-6">
                        Pizzas con abundante queso, espaguetis con salsa casera y variedad de agregados para todos los gustos.
                      </p>
                    </div>
                    <div className="pt-4 border-t border-[#EEE8E0]">
                      <span className="text-xs font-semibold text-[#78716C]">
                        {brandName}
                        {city ? ` · ${city}` : ''}
                      </span>
                    </div>
                  </div>

                  <div className="rounded-2xl p-7 bg-white border border-[#E7E1D8] shadow-sm flex flex-col justify-between">
                    <div>
                      <div className="w-12 h-12 rounded-xl bg-[#FDF1EE] text-[#C83223] flex items-center justify-center mb-5">
                        <Utensils className="w-6 h-6" />
                      </div>
                      <h3 className="font-serif text-xl font-bold text-[#1C1B19] mb-2.5">
                        Bebidas frías
                      </h3>
                      <p className="text-sm text-[#575049] leading-relaxed mb-6">
                        Refrescos gaseados, jugos de cajita, maltas y cervezas bien frías para acompañar cada pedido.
                      </p>
                    </div>
                    <div className="pt-4 border-t border-[#EEE8E0]">
                      <span className="text-xs font-semibold text-[#78716C]">
                        {brandName}
                        {city ? ` · ${city}` : ''}
                      </span>
                    </div>
                  </div>

                  <div className="rounded-2xl p-7 bg-white border border-[#E7E1D8] shadow-sm flex flex-col justify-between">
                    <div>
                      <div className="w-12 h-12 rounded-xl bg-[#FDF1EE] text-[#C83223] flex items-center justify-center mb-5">
                        <Heart className="w-6 h-6" />
                      </div>
                      <h3 className="font-serif text-xl font-bold text-[#1C1B19] mb-2.5">
                        Para compartir en casa o en mesa
                      </h3>
                      <p className="text-sm text-[#575049] leading-relaxed mb-6">
                        Ideal para reuniones con amigos, cenas en familia o recibir tu pedido directo en la puerta de tu hogar.
                      </p>
                    </div>
                    <div className="pt-4 border-t border-[#EEE8E0]">
                      <span className="text-xs font-semibold text-[#78716C]">
                        {brandName}
                        {city ? ` · ${city}` : ''}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* SECCIÓN "ESPECIALIDADES DE LA CASA" */}
            <section
              id="especialidades"
              className="py-16 sm:py-20 md:py-24 px-4 sm:px-6 lg:px-8 bg-[#1C1B19] border-y border-white/10"
            >
              <div className="max-w-7xl mx-auto">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 items-end mb-10 md:mb-14">
                  <div className="lg:col-span-7 space-y-2">
                    <span className="text-xs uppercase tracking-[0.2em] font-bold text-[#F5B324]">
                      Especialidades de la casa
                    </span>
                    <h2 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-bold text-white [text-wrap:balance]">
                      Los favoritos que
                      <span className="block mt-1.5 font-normal italic text-[#F5B324]">
                        siempre piden de nuevo
                      </span>
                    </h2>
                  </div>
                  <div className="lg:col-span-5">
                    <p className="text-base text-[#D6CFC7] leading-relaxed">
                      Los destacados seleccionados de nuestra carta. Toca cualquiera para armar tu pedido al instante.
                    </p>
                  </div>
                </div>

                {useConvex ? (
                  <ConvexErrorBoundary
                    fallback={(error, reset) => {
                      const info = formatConvexQueryError(
                        error,
                        'api.featuredProducts.listFeaturedProducts'
                      );
                      return (
                        <div className="rounded-2xl p-8 text-center bg-[#252320] border border-[#FCA5A5]/40 space-y-3">
                          <div className="inline-flex items-center gap-2 text-sm font-semibold text-[#FCA5A5]">
                            <AlertTriangle className="w-4 h-4 shrink-0" />
                            <span>No se pudieron cargar los productos destacados desde Convex</span>
                          </div>
                          <p className="text-xs text-[#E6DFD7]">{info.message}</p>
                          <button
                            type="button"
                            onClick={reset}
                            className="px-5 py-2 rounded-full text-xs font-bold uppercase tracking-wider text-white bg-[#D93829] hover:bg-[#BF2B1D] transition-colors cursor-pointer"
                          >
                            Reintentar
                          </button>
                        </div>
                      );
                    }}
                  >
                    <ConvexFeaturedProductsSlot
                      currency={currency}
                      brandName={brandName}
                      city={city}
                      onOrderItem={handleOpenOrder}
                    />
                  </ConvexErrorBoundary>
                ) : (
                  <FeaturedProductsGrid
                    status={fallbackFeaturedItems.length > 0 ? 'ready' : 'empty'}
                    items={fallbackFeaturedItems}
                    currency={currency}
                    brandName={brandName}
                    city={city}
                    onOrderItem={handleOpenOrder}
                  />
                )}

                <div className="mt-12 flex justify-center">
                  <a
                    href="/carta"
                    onClick={(e) => {
                      e.preventDefault();
                      navigateTo('/carta');
                    }}
                    className="inline-flex items-center justify-center gap-2.5 px-8 py-4 rounded-full text-xs sm:text-sm font-bold uppercase tracking-wider text-white bg-[#D93829] hover:bg-[#BF2B1D] active:scale-[0.98] transition-all shadow-lg"
                  >
                    <span>Ver carta completa</span>
                    <ArrowUpRight className="w-4 h-4" />
                  </a>
                </div>
              </div>
            </section>

            {/* SECCIÓN "CÓMO PEDIR" */}
            <section
              id="como-pedir"
              className="py-16 sm:py-20 md:py-24 px-4 sm:px-6 lg:px-8 bg-[#FAF7F2] text-[#1C1B19]"
            >
              <div className="max-w-7xl mx-auto space-y-10 md:space-y-14">
                <div className="space-y-2 text-center max-w-2xl mx-auto">
                  <span className="text-xs uppercase tracking-[0.2em] font-bold text-[#C83223]">
                    Cómo pedir
                  </span>
                  <h2 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-bold text-[#1C1B19] [text-wrap:balance]">
                    Tan fácil como
                    <span className="block mt-1.5 font-normal italic text-[#C83223]">
                      elegir y recibirlo caliente
                    </span>
                  </h2>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  <div className="rounded-2xl p-7 bg-white border border-[#E7E1D8] shadow-sm space-y-4">
                    <div className="w-11 h-11 rounded-full bg-[#C83223] text-white font-bold text-base flex items-center justify-center tabular-nums">
                      1
                    </div>
                    <h3 className="font-serif text-xl font-bold text-[#1C1B19]">
                      {orderPhone ? `Llama al ${orderPhone}` : 'Llámanos por teléfono'}
                    </h3>
                    <p className="text-sm text-[#575049] leading-relaxed">
                      {deliverySchedule && deliverySchedule.isActive
                        ? `Haz tu pedido antes de las ${deliverySchedule.closeTimeDisplay} para que tu domicilio salga a tiempo y llegue caliente.`
                        : 'Haz tu pedido por teléfono o WhatsApp para que salga a tiempo y llegue caliente.'}
                    </p>
                  </div>

                  <div className="rounded-2xl p-7 bg-white border border-[#E7E1D8] shadow-sm space-y-4">
                    <div className="w-11 h-11 rounded-full bg-[#C83223] text-white font-bold text-base flex items-center justify-center tabular-nums">
                      2
                    </div>
                    <h3 className="font-serif text-xl font-bold text-[#1C1B19]">
                      Arma tu pedido en la carta
                    </h3>
                    <p className="text-sm text-[#575049] leading-relaxed">
                      Elige tus pizzas, espaguetis, hamburguesas o bebidas favoritas y envíanos el detalle directo por llamada o WhatsApp.
                    </p>
                  </div>

                  <div className="rounded-2xl p-7 bg-white border border-[#E7E1D8] shadow-sm space-y-4">
                    <div className="w-11 h-11 rounded-full bg-[#C83223] text-white font-bold text-base flex items-center justify-center tabular-nums">
                      3
                    </div>
                    <h3 className="font-serif text-xl font-bold text-[#1C1B19]">
                      Te lo llevamos a casa
                    </h3>
                    <p className="text-sm text-[#575049] leading-relaxed">
                      Quédate cómodo en casa. Nosotros nos encargamos de preparar tu orden al momento y llevarla hasta tu puerta.
                    </p>
                  </div>
                </div>
              </div>
            </section>

            {/* BANNER FINAL */}
            <section
              ref={finalBannerRef}
              className="relative overflow-hidden py-16 sm:py-24 md:py-28 px-4 sm:px-6 lg:px-8 bg-[#141311]"
            >
              <div className="absolute inset-0 z-0">
                {brandAssets?.bannerImage && (
                  <img
                    src={brandAssets.bannerImage}
                    srcSet={
                      hasBannerPair
                        ? `${brandAssets.bannerImageSmall} 720w, ${brandAssets.bannerImage} 1280w`
                        : undefined
                    }
                    sizes={hasBannerPair ? '100vw' : undefined}
                    width={1280}
                    height={714}
                    loading="lazy"
                    decoding="async"
                    alt={`Espagueti y especialidades calientes de ${brandName}${city ? ` en ${city}` : ''}`}
                    className="w-full h-full object-cover object-center"
                  />
                )}
                <div className="absolute inset-0 bg-gradient-to-r from-[#141311] via-[#141311]/90 to-[#141311]/55" />
              </div>

              <div className="relative z-10 max-w-7xl mx-auto">
                <div className="max-w-2xl space-y-6">
                  <h2 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-bold text-white leading-tight [text-wrap:balance]">
                    Hoy se come caliente
                    <span className="block mt-1 font-normal italic text-[#F5B324]">
                      en {brandName}.
                    </span>
                  </h2>

                  <p className="text-base sm:text-lg text-[#E6DFD7] leading-relaxed">
                    El horno está encendido y nuestra cocina lista para atenderte. Pasa a compartir con nosotros o solicita tu domicilio.
                  </p>

                  <div className="flex flex-col sm:flex-row gap-3.5 pt-2">
                    {orderPhone && (
                      <button
                        onClick={() => handleOpenOrder()}
                        className="inline-flex items-center justify-center gap-2.5 px-8 py-4 rounded-full text-xs sm:text-sm font-bold uppercase tracking-wider text-white bg-[#D93829] hover:bg-[#BF2B1D] active:scale-[0.98] shadow-xl transition-all cursor-pointer"
                      >
                        <Phone className="w-4 h-4" />
                        <span>Llamar: {orderPhone}</span>
                      </button>
                    )}
                    <a
                      href="/carta"
                      onClick={(e) => {
                        e.preventDefault();
                        navigateTo('/carta');
                      }}
                      className="inline-flex items-center justify-center gap-2 px-8 py-4 rounded-full text-xs sm:text-sm font-bold uppercase tracking-wider text-white bg-black/40 hover:bg-white/15 border-[1.5px] border-white/85 backdrop-blur-sm transition-all text-center"
                    >
                      <span>Ver la carta</span>
                      <ArrowUpRight className="w-4 h-4" />
                    </a>
                  </div>
                </div>
              </div>
            </section>
          </>
        )}
      </main>

      {/* FOOTER / CONTACTO */}
      <footer
        ref={footerRef}
        id="contacto"
        className="bg-[#141311] border-t border-white/10 pt-12 pb-10 sm:pt-16 sm:pb-12 px-4 sm:px-6 lg:px-8 text-[#E6DFD7]"
      >
        <div className="max-w-7xl mx-auto space-y-10 sm:space-y-12">
          <h2 className="sr-only">Información y contacto de {brandName}</h2>
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 sm:gap-10">
            {/* Brand */}
            <div className="md:col-span-5 space-y-4">
              <div className="flex items-center gap-3.5">
                {brandAssets?.logo && (
                  <img
                    src={brandAssets.logo}
                    width={1600}
                    height={1600}
                    loading="lazy"
                    decoding="async"
                    alt={`Logo de ${brandName}`}
                    className="w-16 h-16 aspect-square object-contain shrink-0"
                  />
                )}
                <div>
                  <p className="font-serif text-xl font-bold text-white tracking-tight">
                    {brandName}
                  </p>
                  {heroHeadline && (
                    <p className="text-xs tracking-[0.18em] uppercase text-[#F5B324] font-semibold">
                      {heroHeadline}
                    </p>
                  )}
                </div>
              </div>
              <p className="text-sm text-[#C8C0B7] leading-relaxed max-w-md">
                Pizzas artesanales, espaguetis, hamburguesas y bebidas bien frías
                {city ? ` en ${city}` : ''}.
              </p>
            </div>

            {/* Contact */}
            <div className="md:col-span-4 space-y-2.5">
              <h3 className="text-xs font-bold uppercase tracking-[0.2em] text-[#F5B324]">
                CONTACTO
              </h3>
              {isSettingsLoading ? (
                <div className="space-y-2 pt-1">
                  <div className="h-4 w-56 rounded bg-white/10 animate-pulse" />
                  <div className="h-4 w-32 rounded bg-white/10 animate-pulse" />
                  <div className="h-4 w-40 rounded bg-white/10 animate-pulse" />
                </div>
              ) : (
                <>
                  {locationLabel && (
                    <p className="text-sm text-[#E6DFD7] flex items-center gap-2 py-0.5">
                      <MapPin className="w-4 h-4 text-[#F5B324] shrink-0" />
                      <span>{locationLabel}</span>
                    </p>
                  )}
                  {orderPhone && (
                    <p className="text-sm text-white flex items-center gap-2 font-mono">
                      <Phone className="w-4 h-4 text-[#F5B324] shrink-0" />
                      <a
                        href={`tel:${orderPhone}`}
                        className="hover:text-[#F5B324] font-bold text-base py-1 inline-block transition-colors tabular-nums"
                      >
                        {orderPhone}
                      </a>
                    </p>
                  )}
                  {facebookUrl && (
                    <p className="text-sm text-[#E6DFD7] flex items-center gap-2">
                      <Facebook className="w-4 h-4 text-[#F5B324] shrink-0" />
                      <a
                        href={facebookUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="hover:text-[#F5B324] transition-colors inline-flex items-center gap-1 py-1"
                      >
                        <span>{facebookName}</span>
                        <ArrowUpRight className="w-3.5 h-3.5 text-[#F5B324] shrink-0" />
                      </a>
                    </p>
                  )}
                </>
              )}
            </div>

            {/* Delivery Schedule */}
            <div className="md:col-span-3 space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-[0.2em] text-[#F5B324]">
                HORARIO DE DOMICILIO
              </h3>
              {schedulesState.status === 'loading' ? (
                <div className="h-4 w-44 rounded bg-white/10 animate-pulse" />
              ) : deliverySchedule && deliverySchedule.isActive ? (
                <p className="text-sm text-[#C8C0B7] leading-relaxed">
                  Pedidos a domicilio antes de las{' '}
                  <strong className="text-white tabular-nums">
                    {deliverySchedule.closeTimeDisplay}
                  </strong>
                  .
                </p>
              ) : (
                <p className="text-sm text-[#C8C0B7] leading-relaxed">
                  Horario de domicilio no disponible actualmente.
                </p>
              )}
            </div>
          </div>

          <div className="pt-8 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#A8A098] text-center sm:text-left">
            <span>
              © 2026 {brandName}
              {locationLabel ? ` — ${locationLabel}` : ''}
            </span>
            {brandAssets?.developerLogo && (
              <span className="inline-flex items-center gap-1.5 text-[#C8C0B7]">
                <span>Desarrollado por</span>
                <img
                  src={brandAssets.developerLogo}
                  width={240}
                  height={61}
                  loading="lazy"
                  decoding="async"
                  alt="Desarrollado por Nectys"
                  className="h-5 sm:h-[22px] w-auto object-contain translate-y-[1.5px]"
                />
              </span>
            )}
          </div>
        </div>
      </footer>

      {/* FLOATING ORDER BUTTON */}
      <div
        aria-hidden={!showFloatingOrder}
        className={`fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-40 max-w-[calc(100vw-2rem)] transition-all duration-300 ${
          showFloatingOrder
            ? 'opacity-100 translate-y-0 pointer-events-auto'
            : 'opacity-0 translate-y-6 pointer-events-none'
        }`}
      >
        {(totalOrderCount > 0 || orderPhone) && (
          <button
            onClick={() => handleOpenOrder()}
            tabIndex={showFloatingOrder ? 0 : -1}
            className="flex items-center gap-2 px-5 py-3 rounded-full text-xs sm:text-sm font-bold text-[#1A140E] bg-[#EB8C00] hover:bg-[#D98000] border border-white/20 shadow-2xl hover:-translate-y-0.5 active:translate-y-0 transition-all duration-200 cursor-pointer max-w-full"
            aria-label={
              totalOrderCount > 0
                ? `Ver tu pedido (${totalOrderCount} productos)`
                : `Pedir por teléfono al ${orderPhone}`
            }
          >
            {totalOrderCount > 0 ? (
              <>
                <ClipboardList className="w-4 h-4 shrink-0" />
                <span className="tracking-wide truncate tabular-nums">
                  Tu pedido ({totalOrderCount}) · ${totalOrderAmount} {currency}
                </span>
              </>
            ) : (
              <>
                <Phone className="w-4 h-4 fill-current shrink-0" />
                <span className="tracking-wide whitespace-nowrap tabular-nums">
                  Pedir · {orderPhone}
                </span>
              </>
            )}
          </button>
        )}
      </div>

      {/* Order / Call Modal (code-split & mounted on demand) */}
      {orderModalOpen && (
        <Suspense fallback={null}>
          <OrderModal
            isOpen={orderModalOpen}
            mode={orderMode}
            step={orderStep}
            orderItems={
              orderMode === 'daily-offer' && selectedDailyOffer
                ? [{ item: selectedDailyOffer.item, quantity: dailyOfferQty }]
                : orderItems
            }
            siteSettings={effectiveSettings}
            deliverySchedule={deliverySchedule}
            onChangeStep={setOrderStep}
            onUpdateQuantity={handleUpdateQuantity}
            onRemoveItem={handleRemoveItem}
            onClearOrder={handleClearOrder}
            onClose={handleCloseModal}
          />
        </Suspense>
      )}
    </div>
  );
}

const ConvexSiteSettingsBridge: React.FC<{
  onUpdate: (result: { status: QueryLoadStatus; siteSettings: SiteSettingsData | null }) => void;
}> = ({ onUpdate }) => {
  const result = useSiteSettingsConvex();
  useEffect(() => {
    onUpdate(result);
  }, [onUpdate, result]);
  return null;
};

function ConvexConnectedApp() {
  const [settingsState, setSettingsState] = useState<{
    status: QueryLoadStatus;
    siteSettings: SiteSettingsData | null;
    error: Error | null;
  }>({
    status: 'loading',
    siteSettings: null,
    error: null,
  });

  const [schedulesState, setSchedulesState] = useState<SchedulesState>({
    status: 'loading',
    localSchedule: null,
    deliverySchedule: null,
    error: null,
  });

  const handleSettingsUpdate = useCallback(
    (res: { status: QueryLoadStatus; siteSettings: SiteSettingsData | null }) => {
      setSettingsState({ status: res.status, siteSettings: res.siteSettings, error: null });
    },
    []
  );

  const handleSchedulesUpdate = useCallback((next: SchedulesState) => {
    setSchedulesState(next);
  }, []);

  const handleSettingsError = useCallback((err: Error) => {
    setSettingsState({ status: 'empty', siteSettings: null, error: err });
  }, []);

  const handleSchedulesError = useCallback((err: Error) => {
    setSchedulesState({
      status: 'ready',
      localSchedule: null,
      deliverySchedule: null,
      error: err,
    });
  }, []);

  return (
    <>
      <ConvexErrorBoundary
        fallback={(error) => (
          <SettingsErrorReporter error={error} onReport={handleSettingsError} />
        )}
      >
        <ConvexSiteSettingsBridge onUpdate={handleSettingsUpdate} />
      </ConvexErrorBoundary>

      <ConvexErrorBoundary
        fallback={(error) => (
          <SchedulesErrorReporter error={error} onReport={handleSchedulesError} />
        )}
      >
        <ConvexSchedulesBridge onUpdate={handleSchedulesUpdate} />
      </ConvexErrorBoundary>

      <RestaurantAppShell
        useConvex={true}
        settingsStatus={settingsState.status}
        siteSettings={settingsState.siteSettings}
        settingsError={settingsState.error}
        schedulesState={schedulesState}
      />
    </>
  );
}

const SettingsErrorReporter: React.FC<{
  error: Error;
  onReport: (err: Error) => void;
}> = ({ error, onReport }) => {
  useEffect(() => {
    onReport(error);
  }, [error, onReport]);
  return null;
};

const SchedulesErrorReporter: React.FC<{
  error: Error;
  onReport: (err: Error) => void;
}> = ({ error, onReport }) => {
  useEffect(() => {
    onReport(error);
  }, [error, onReport]);
  return null;
};

function FallbackApp() {
  const fallback = useHomeFallbackData();
  const schedulesState: SchedulesState = useMemo(
    () => ({
      status: 'ready',
      localSchedule: fallback.localSchedule,
      deliverySchedule: fallback.deliverySchedule,
      error: null,
    }),
    [fallback.deliverySchedule, fallback.localSchedule]
  );

  return (
    <RestaurantAppShell
      useConvex={false}
      settingsStatus="ready"
      siteSettings={fallback.siteSettings}
      settingsError={null}
      schedulesState={schedulesState}
      fallbackDailyOffer={fallback.dailyOffer}
      fallbackFeaturedItems={fallback.featuredItems}
    />
  );
}

export default function App() {
  if (!convexClient) {
    return <FallbackApp />;
  }

  return (
    <ConvexProvider client={convexClient}>
      <ConvexConnectedApp />
    </ConvexProvider>
  );
}
