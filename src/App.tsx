/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { 
  Phone, 
  Coffee, 
  Flame, 
  Heart, 
  Star, 
  ArrowUpRight, 
  MapPin, 
  ChevronRight,
  Menu as MenuIcon,
  X,
  ClipboardList,
  Moon,
  Facebook
} from 'lucide-react';
import { ConvexProvider } from 'convex/react';
import { SmokeColumns } from './components/SmokeColumns';
import { ConvexErrorBoundary } from './components/ConvexErrorBoundary';
import type { OrderStep } from './components/OrderModal';
import { MenuItem, OrderItem } from './data/menuData';
import { convexClient } from './lib/convexClient';
import {
  HomeRestaurantData,
  useHomeConvexData,
  useHomeFallbackData,
} from './hooks/useRestaurantData';

// Code-split secondary route and modal to shrink initial JS bundle
const FullMenuPage = lazy(() =>
  import('./components/FullMenuPage').then((m) => ({ default: m.FullMenuPage }))
);
const OrderModal = lazy(() =>
  import('./components/OrderModal').then((m) => ({ default: m.OrderModal }))
);

function normalizePath(pathname: string): string {
  const cleaned = pathname.replace(/\/+$/, '');
  return cleaned === '' ? '/' : cleaned;
}

interface RestaurantAppContentProps {
  data: HomeRestaurantData;
  useConvex: boolean;
}

function RestaurantAppContent({ data, useConvex }: RestaurantAppContentProps) {
  const { siteSettings, localSchedule, deliverySchedule, dailyOffer, featuredItems } = data;
  const orderPhone = siteSettings.orderPhone;
  const brandAssets = siteSettings.brandAssets;

  const [currentPath, setCurrentPath] = useState<string>(() =>
    normalizePath(window.location.pathname)
  );
  const [orderModalOpen, setOrderModalOpen] = useState(false);
  const [orderMode, setOrderMode] = useState<'menu' | 'daily-offer'>('menu');
  const [orderStep, setOrderStep] = useState<OrderStep>('delivery');
  const [orderItems, setOrderItems] = useState<OrderItem[]>([]);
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

  // Sync page title, meta description, canonical URL, Open Graph, and JSON-LD URLs per route
  useEffect(() => {
    const origin = siteSettings.publicUrl.replace(/\/+$/, '') || 'https://romeoyjulieta.vercel.app';
    const canonicalPath = isMenuPage ? '/carta' : '/';
    const canonicalUrl = `${origin}${canonicalPath}`;
    const ogImageUrl = `${origin}/og-image.jpg`;

    const title = isMenuPage
      ? `La Carta | ${siteSettings.businessName} — ${siteSettings.city}`
      : `${siteSettings.businessName} | Café y Comida en ${siteSettings.city}`;
    const description = isMenuPage
      ? `Explora la carta completa de ${siteSettings.businessName} en ${siteSettings.city}: cafés, hamburguesas, pizzas, espaguetis y bebidas con precios en ${siteSettings.currency}. Pide al ${orderPhone}.`
      : `Disfruta café cubano recién colado, hamburguesas, pizzas, espaguetis y batidos en ${siteSettings.businessName}, ${siteSettings.city}. Pedidos a domicilio al ${orderPhone}.`;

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
    setMeta('property', 'og:url', canonicalUrl);
    setMeta('property', 'og:title', title);
    setMeta('property', 'og:description', description);
    setMeta('property', 'og:image', ogImageUrl);
    setMeta('name', 'twitter:title', title);
    setMeta('name', 'twitter:description', description);
    setMeta('name', 'twitter:image', ogImageUrl);

    let canonicalLink = document.head.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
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
        schema.url = `${origin}/`;
        schema.image = ogImageUrl;
        schema.telephone = `+${siteSettings.whatsappCountryCode}${orderPhone}`;
        schema.sameAs = [siteSettings.facebookUrl];
        if (schema.hasMenu && typeof schema.hasMenu === 'object') {
          schema.hasMenu.url = `${origin}/carta`;
        }
        ldScript.textContent = JSON.stringify(schema);
      } catch {
        // Ignore malformed JSON-LD
      }
    }
  }, [isMenuPage, orderPhone, siteSettings]);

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
            heroPassed = !entry.isIntersecting && entry.boundingClientRect.top < 96;
            syncVisibility();
          },
          { rootMargin: '-96px 0px 0px 0px', threshold: 0 }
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

  const handleOpenDailyOffer = useCallback(() => {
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
    setOrderStep('review');
    setOrderModalOpen(true);
  }, []);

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

  return (
    <div className="relative min-h-screen bg-[#0C0603] text-[#EEDCC9] overflow-x-clip selection:bg-[#D4A359]/30 selection:text-[#FFF5EB]">
      {/* 2 Lateral Smoke Columns with particles */}
      <SmokeColumns />

      {/* FIXED TOP BAR */}
      <header className="fixed top-0 inset-x-0 z-40 w-full backdrop-blur-md bg-[#0C0603]/85 border-b border-[#D4A359]/20 transition-all">
        <div className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 h-20 flex items-center justify-between gap-3 sm:gap-4">
          {/* Brand */}
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              navigateTo('/');
            }}
            className="flex items-center gap-2.5 sm:gap-3 group min-w-0"
          >
            <div className="relative h-11 sm:h-14 aspect-[1080/758] flex-shrink-0 drop-shadow-[0_3px_10px_rgba(212,163,89,0.28)]">
              <img
                src={brandAssets.logo}
                width={360}
                height={253}
                loading="eager"
                decoding="sync"
                alt="Logo de Coffee Bar Romeo y Julieta en Bayamo"
                className="w-full h-full object-contain logo-plaque-mask group-hover:scale-105 transition-transform duration-300"
              />
            </div>
            <div className="flex flex-col min-w-0">
              <span className="text-[10px] sm:text-[11px] uppercase tracking-widest text-[#D4A359] leading-tight">Coffee Bar</span>
              <span className="font-serif font-bold text-[15px] sm:text-lg text-white leading-tight tracking-wide truncate">
                ROMEO Y JULIETA
              </span>
              <span className="text-[9px] uppercase tracking-[0.2em] text-[#C5913D] leading-none mt-0.5">
                {siteSettings.city.toUpperCase()} • {siteSettings.country.toUpperCase()}
              </span>
            </div>
          </a>

          {/* Desktop Nav (lg+ avoids crowding on 768px-1023px tablets) */}
          <nav className="hidden lg:flex items-center gap-7 xl:gap-8 text-sm font-medium text-[#C8B29E]">
            <a
              href="/carta"
              onClick={(e) => {
                e.preventDefault();
                navigateTo('/carta');
              }}
              className={`hover:text-white transition-colors whitespace-nowrap ${isMenuPage ? 'text-[#F7D99A]' : ''}`}
            >
              Menú
            </a>
            <a
              href="/#especialidades"
              onClick={(e) => {
                e.preventDefault();
                navigateTo('/', '#especialidades');
              }}
              className="hover:text-white transition-colors"
            >
              Especialidades
            </a>
            <a
              href="/#la-casa"
              onClick={(e) => {
                e.preventDefault();
                navigateTo('/', '#la-casa');
              }}
              className="hover:text-white transition-colors"
            >
              La Casa
            </a>
            <a
              href="/#como-pedir"
              onClick={(e) => {
                e.preventDefault();
                navigateTo('/', '#como-pedir');
              }}
              className="hover:text-white transition-colors"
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
              className="hover:text-white transition-colors"
            >
              Contacto
            </a>
          </nav>

          {/* Top Bar CTA + Mobile/Tablet Hamburger */}
          <div className="flex items-center gap-2 sm:gap-3 flex-shrink-0">
            <div className="hidden sm:flex items-center">
              <button
                onClick={() => handleOpenOrder()}
                className="flex items-center gap-2 px-4 sm:px-5 py-2.5 rounded-full text-xs font-semibold text-[#1B0D04] bg-gradient-to-r from-[#F7D99A] via-[#E5B869] to-[#C5913D] hover:brightness-110 active:scale-95 shadow-md shadow-[#D4A359]/25 transition-all whitespace-nowrap cursor-pointer"
              >
                <Phone className="w-3.5 h-3.5" />
                <span>Pedir: {orderPhone}</span>
              </button>
            </div>

            <div className="flex lg:hidden items-center">
              <button
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[#E5B869] hover:text-white hover:bg-white/5 transition-colors cursor-pointer"
                aria-label="Abrir menú de navegación"
              >
                {mobileMenuOpen ? <X className="w-6 h-6" /> : <MenuIcon className="w-6 h-6" />}
              </button>
            </div>
          </div>
        </div>

        {/* Mobile & Tablet dropdown */}
        {mobileMenuOpen && (
          <div className="lg:hidden bg-[#160B05] border-b border-[#D4A359]/30 px-5 sm:px-6 py-4 space-y-1 max-h-[calc(100dvh-5rem)] overflow-y-auto">
            <a 
              href="/carta"
              onClick={(e) => {
                e.preventDefault();
                setMobileMenuOpen(false);
                navigateTo('/carta');
              }}
              className={`flex items-center min-h-[44px] text-sm hover:text-white py-2 ${isMenuPage ? 'text-[#F7D99A] font-semibold' : 'text-[#D5C2B1]'}`}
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
              className="flex items-center min-h-[44px] text-sm text-[#D5C2B1] hover:text-white py-2"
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
              className="flex items-center min-h-[44px] text-sm text-[#D5C2B1] hover:text-white py-2"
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
              className="flex items-center min-h-[44px] text-sm text-[#D5C2B1] hover:text-white py-2"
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
              className="flex items-center min-h-[44px] text-sm text-[#D5C2B1] hover:text-white py-2"
            >
              Contacto
            </a>
            <button
              onClick={() => {
                setMobileMenuOpen(false);
                handleOpenOrder();
              }}
              className="sm:hidden w-full flex items-center justify-center gap-2 py-3 rounded-full text-xs font-semibold text-[#1B0D04] bg-[#E5B869] mt-2 cursor-pointer"
            >
              <Phone className="w-3.5 h-3.5" />
              <span>Pedir: {orderPhone}</span>
            </button>
          </div>
        )}
      </header>

      <main id="inicio" className="pt-20">
        {isMenuPage ? (
          <Suspense fallback={<div className="min-h-[75vh]" />}>
            <FullMenuPage
              useConvex={useConvex}
              orderItems={orderItems}
              onAddItem={handleAddItemToOrder}
              onOpenOrderReview={handleOpenMenuReview}
              onNavigateHome={handleNavigateHome}
            />
          </Suspense>
        ) : (
          <>
        {/* 4. HERO SECTION */}
        <section
          ref={heroSectionRef}
          className="relative overflow-hidden pt-6 pb-12 sm:pt-8 sm:pb-16 md:pt-12 md:pb-20"
        >
          {/* Ambient background photo of the Romeo y Julieta venue (~50% transparency, calibrated for PC & Mobile) */}
          <div className="absolute inset-0 z-0 pointer-events-none select-none overflow-hidden" aria-hidden="true">
            {/* Layer 1: Ambient atmospheric glow of the venue extending full height */}
            <div className="absolute inset-0 overflow-hidden pointer-events-none select-none" aria-hidden="true">
              <img
                src="/assets/aistudio/WhatsApp_Image_2026-11-21_at_6.12.10_PM_254ec1ea.jpeg"
                width={1280}
                height={960}
                loading="eager"
                decoding="async"
                alt=""
                className="w-full h-full object-cover object-center opacity-25 blur-2xl scale-105 saturate-[1.1] brightness-[0.85]"
              />
              <div className="absolute inset-0 bg-[#0C0603]/35" />
            </div>

            {/* Layer 2: True perspective venue photo (50% opacity, optimized for mobile vertical & PC panoramic) */}
            <div className="absolute inset-x-0 top-0 h-[460px] sm:h-full overflow-hidden pointer-events-none select-none" aria-hidden="true">
              <img
                src="/assets/aistudio/WhatsApp_Image_2026-11-21_at_6.12.10_PM_254ec1ea.jpeg"
                width={1280}
                height={960}
                loading="eager"
                decoding="async"
                fetchPriority="high"
                alt=""
                className="w-full h-full object-cover object-[center_18%] sm:object-[center_28%] opacity-50 saturate-[0.92] contrast-[1.05] brightness-[0.92]"
              />
              {/* Warm espresso wash to harmonize lighting with the gold & dark-coffee palette */}
              <div className="absolute inset-0 bg-[#1B0D05]/20 mix-blend-multiply" />
              {/* Soft radial scrim behind typography on desktop */}
              <div className="hidden sm:block absolute inset-0 bg-[radial-gradient(ellipse_75%_65%_at_68%_34%,rgba(12,6,3,0.44)_0%,rgba(12,6,3,0.10)_58%,rgba(12,6,3,0.25)_100%)]" />
              {/* Soft radial scrim on mobile behind hero logo */}
              <div className="sm:hidden absolute inset-0 bg-[radial-gradient(ellipse_80%_60%_at_50%_35%,rgba(12,6,3,0.35)_0%,transparent_80%)]" />
              {/* Top fade into header */}
              <div className="absolute inset-x-0 top-0 h-16 sm:h-20 bg-gradient-to-b from-[#0C0603] to-transparent" />
              {/* Bottom fade into dark background */}
              <div className="absolute inset-x-0 bottom-0 h-28 sm:h-32 bg-gradient-to-t from-[#0C0603] via-[#0C0603]/60 to-transparent" />
              {/* Subtle lateral edge fades */}
              <div className="absolute inset-y-0 left-0 w-8 sm:w-16 bg-gradient-to-r from-[#0C0603] to-transparent" />
              <div className="absolute inset-y-0 right-0 w-8 sm:w-16 bg-gradient-to-l from-[#0C0603] to-transparent" />
            </div>
          </div>

          {/* Subtle warm glow background elements */}
          <div className="hidden sm:block absolute top-1/4 right-5 w-72 sm:w-96 h-72 sm:h-96 max-w-full bg-[#D4A359]/10 rounded-full blur-3xl pointer-events-none z-[1]" />
          <div className="hidden sm:block absolute bottom-10 left-5 w-64 sm:w-80 h-64 sm:h-80 max-w-full bg-[#8E5124]/15 rounded-full blur-3xl pointer-events-none z-[1]" />

          <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 sm:gap-10 lg:gap-12 items-center">
            {/* Left Column on PC (Top on Mobile): Logo + Action Buttons */}
            <div className="lg:col-span-6 lg:self-start lg:pt-2 flex flex-col items-center text-center space-y-6 sm:space-y-8 md:space-y-10">
              {/* 1. Large Transparent Brand Logo */}
              <div className="flex justify-center w-full">
                <img
                  src={brandAssets.heroLogo}
                  width={532}
                  height={603}
                  loading="eager"
                  decoding="sync"
                  fetchPriority="high"
                  alt="Coffee Bar Romeo y Julieta — Café y comida en Bayamo, Cuba"
                  className="w-[224px] sm:w-[266px] h-auto aspect-[266/225] max-w-full object-contain drop-shadow-[0_14px_34px_rgba(212,163,89,0.24)]"
                />
              </div>

              {/* 2. Action Buttons directly below the logo */}
              <div className="flex flex-col sm:flex-row flex-wrap items-center justify-center gap-3.5 sm:gap-4 w-full sm:w-auto">
                <button
                  onClick={() => handleOpenOrder()}
                  className="w-full sm:w-auto flex items-center justify-center gap-2.5 px-5 sm:px-7 py-3.5 rounded-xl text-sm sm:text-base font-semibold text-[#1A0D04] bg-gradient-to-r from-[#F7D99A] via-[#E5B869] to-[#C5913D] hover:brightness-110 active:scale-[0.98] transition-all shadow-xl shadow-[#D4A359]/25 cursor-pointer"
                >
                  <Phone className="w-4 h-4 flex-shrink-0" />
                  <span>Pedir a domicilio — {orderPhone}</span>
                </button>
                <a
                  href="/carta"
                  onClick={(e) => {
                    e.preventDefault();
                    navigateTo('/carta');
                  }}
                  className="w-full sm:w-auto flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl text-sm sm:text-base font-medium text-[#EEDCC9] bg-[#1A0F08]/80 hover:bg-[#28170D] border border-[#D4A359]/35 hover:border-[#D4A359] transition-all text-center"
                >
                  <span>Ver la carta</span>
                  <ArrowUpRight className="w-4 h-4 text-[#D4A359]" />
                </a>
              </div>
            </div>

            {/* Right Column on PC (Bottom on Mobile): Presentation Text + Daily Offer Card */}
            <div className="lg:col-span-6 flex flex-col items-center lg:items-start text-center lg:text-left space-y-8 md:space-y-10">
              {/* 3. Presentation Title & Description */}
              <div className="max-w-2xl mx-auto lg:mx-0 space-y-4 pt-2 lg:pt-0">
                <div className="space-y-1">
                  <h1 className="font-serif text-4xl sm:text-5xl lg:text-6xl font-bold text-white tracking-tight leading-[1.1]">
                    Donde el café
                    <span className="block mt-1 font-normal italic bg-gradient-to-r from-[#FFF5EB] via-[#F7D99A] to-[#D4A359] bg-clip-text text-transparent leading-[1.15]">
                      huele a historia
                    </span>
                  </h1>
                </div>

                <p className="text-base sm:text-lg text-[#D5C2B1] max-w-xl mx-auto lg:mx-0 leading-relaxed space-y-3">
                  <span className="block">
                    Imagina un amanecer, una tarde o una noche de luna que acompañas con café y buena comida hecha con los sabores de casa.
                  </span>
                  <span className="block">
                    El calor de la familia para degustar delicias y crear buenos recuerdos.
                  </span>
                  <span className="block">
                    La complicidad de la pareja que comparte momentos inolvidables.
                  </span>
                  <span className="block">
                    La cercanía de los amigos que se encuentran para preservar lo que los une.
                  </span>
                </p>
              </div>

              {/* Business Hours Block */}
              {localSchedule.isActive && (
                <div className="w-full max-w-md mx-auto lg:mx-0 rounded-2xl bg-[#160B05]/85 border border-[#D4A359]/30 px-5 py-3.5 shadow-lg shadow-black/50">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 text-center sm:text-left">
                    <span className="text-[11px] uppercase tracking-[0.2em] font-semibold text-[#D4A359]">
                      {localSchedule.title}
                    </span>
                    <div className="flex items-center justify-center sm:justify-end gap-3 text-sm font-medium text-[#F7D99A]">
                      <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                        <span aria-hidden="true">☀️</span>
                        <span className="text-white font-semibold tabular-nums">
                          {localSchedule.openTimeDisplay}
                        </span>
                      </span>
                      <span className="text-[#D4A359]/60" aria-hidden="true">—</span>
                      <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                        <span aria-hidden="true" className="inline-flex items-center text-sky-400">
                          <Moon className="w-4 h-4 fill-sky-400/30" />
                        </span>
                        <span className="text-white font-semibold tabular-nums">
                          {localSchedule.closeTimeDisplay}
                        </span>
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {/* 4. Floating Daily Offer Card (centered, larger dish photo, no logo) */}
              {dailyOffer && dailyOffer.isActive && (
                <div className="w-full max-w-md flex justify-center lg:justify-start relative pt-2 lg:ml-4">
                  {/* Outer Tilted Sticker 1: Top-Left */}
                  <div className="absolute -top-2 -left-1 sm:-left-5 z-20 transform -rotate-4 bg-gradient-to-r from-[#F7D99A] via-[#E5B869] to-[#C5913D] text-[#1A0D04] text-[10px] sm:text-[11px] font-extrabold tracking-wider px-3.5 sm:px-4 py-1.5 rounded-md shadow-lg border border-[#FFF5EB]/50 uppercase pointer-events-none">
                    {dailyOffer.badgeText}
                  </div>

                  {/* Outer Tilted Sticker 2: Bottom-Right */}
                  <div className="absolute -bottom-3.5 -right-1 sm:-right-4 z-20 transform rotate-3 bg-[#FFFBF5] text-[#241205] text-[10px] sm:text-[11px] font-bold tracking-wider px-3 sm:px-3.5 py-1.5 rounded-md shadow-xl border border-[#D4A359]/50 uppercase pointer-events-none">
                    {dailyOffer.locationBadge}
                  </div>

                  {/* Main Floating Card */}
                  <div className="animate-float-slow w-full rounded-3xl bg-gradient-to-b from-[#1E1108] via-[#150A05] to-[#0A0503] border-2 border-[#D4A359]/45 p-5 sm:p-6 shadow-2xl shadow-black/90 relative overflow-hidden text-left">
                    <h2 className="sr-only">{dailyOffer.badgeText}</h2>
                    {/* Subtle sheen highlight */}
                    <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#F7D99A] to-transparent opacity-70" />

                    {/* Card Top: Location & Stars */}
                    <div className="flex items-center justify-between pb-3.5 sm:pb-4 border-b border-[#D4A359]/20">
                      <span className="text-xs font-semibold tracking-widest text-[#D4A359] uppercase">
                        {dailyOffer.eyebrowLabel}
                      </span>
                      <div className="flex items-center gap-1 text-[#E5B869]" aria-hidden="true">
                        {[...Array(5)].map((_, i) => (
                          <Star key={i} className="w-3.5 h-3.5 fill-[#E5B869] stroke-none" />
                        ))}
                      </div>
                    </div>

                    {/* Card Center: Larger Centered Daily Offer Dish Photo */}
                    <div className="py-4 sm:py-5 flex justify-center">
                      <div className="w-full relative rounded-2xl overflow-hidden border border-[#D4A359]/35 aspect-[16/10] bg-[#120703] shadow-lg">
                        <img
                          src={dailyOffer.item.image}
                          srcSet={`${dailyOffer.item.imageSmall} 320w, ${dailyOffer.item.image} 720w`}
                          sizes="(max-width: 640px) calc(100vw - 4.5rem), 400px"
                          width={dailyOffer.item.imageWidth}
                          height={dailyOffer.item.imageHeight}
                          loading="eager"
                          decoding="async"
                          fetchPriority="high"
                          alt={`${dailyOffer.item.name} — Oferta del día en ${siteSettings.businessName}, ${siteSettings.city}`}
                          className="w-full h-full object-cover"
                        />
                      </div>
                    </div>

                    {/* Card Bottom Bar: Dish Name & Price from Menu */}
                    <div className="mt-1 sm:mt-2 pt-3 border-t border-[#D4A359]/20 bg-[#0F0703]/80 -mx-5 sm:-mx-6 -mb-5 sm:-mb-6 p-4 px-5 sm:px-6 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="text-sm font-semibold text-white truncate">
                          {dailyOffer.item.name}
                        </h3>
                        <p className="text-xs text-[#C5B09E]">
                          <strong className="text-[#F7D99A] font-semibold tabular-nums">
                            ${dailyOffer.item.price} {dailyOffer.item.currency || siteSettings.currency}
                          </strong>{' '}
                          • {dailyOffer.ctaSubtitle}
                        </p>
                      </div>
                      <button
                        onClick={handleOpenDailyOffer}
                        className="px-4 py-2 min-h-[38px] rounded-lg text-xs font-semibold text-[#1A0D04] bg-[#E5B869] hover:bg-[#F7D99A] active:scale-95 transition-all shadow-sm flex-shrink-0 cursor-pointer"
                      >
                        Pedir
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
            </div>
          </div>
        </section>

        {/* 5. CINTA DORADA EN MOVIMIENTO (INFINITE MARQUEE) */}
        <section className="relative overflow-hidden py-3.5 bg-gradient-to-r from-[#8E5124] via-[#E5B869] to-[#8E5124] border-y border-[#F7D99A]/50 shadow-inner">
          <div className="animate-marquee flex items-center whitespace-nowrap text-[#241205] font-extrabold text-sm sm:text-base tracking-widest select-none">
            {[...Array(4)].map((_, i) => (
              <span key={i} className="flex items-center gap-8 px-4">
                <span>CAFÉ CUBANO</span>
                <span>•</span>
                <span>HAMBURGUESAS</span>
                <span>•</span>
                <span>PIZZAS</span>
                <span>•</span>
                <span>ESPAGUETIS</span>
                <span>•</span>
                <span>BATIDOS</span>
                <span>•</span>
                <span>BAYAMO</span>
                <span>•</span>
              </span>
            ))}
          </div>
        </section>

        {/* 6. SECCIÓN "LA CASA" */}
        <section id="la-casa" className="py-14 sm:py-20 md:py-24 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 items-end mb-10 md:mb-14">
            <div className="lg:col-span-7 space-y-2">
              <span className="text-xs uppercase tracking-[0.25em] font-semibold text-[#D4A359]">
                La casa
              </span>
              <h2 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-bold text-white">
                Un rincón de Bayamo
                <span className="block mt-2 font-normal italic text-[#F7D99A]">
                  donde se queda el corazón
                </span>
              </h2>
            </div>
            <div className="lg:col-span-5">
              <p className="text-base text-[#D5C2B1] leading-relaxed">
                Aquí no solo se viene a comer: se viene a conversar, a compartir con los que quieres y a dejar que la tarde pase despacito, con el aroma del café en el aire.
              </p>
            </div>
          </div>

          {/* Three Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Card 1 */}
            <div className="rounded-3xl p-7 bg-gradient-to-b from-[#1C0F08] to-[#120703] border border-[#D4A359]/25 hover:border-[#E5B869]/60 transition-all flex flex-col justify-between group">
              <div>
                <div className="w-12 h-12 rounded-2xl bg-[#E5B869]/10 border border-[#E5B869]/30 flex items-center justify-center text-[#E5B869] mb-5 group-hover:scale-110 transition-transform">
                  <Coffee className="w-6 h-6" />
                </div>
                <h3 className="font-serif text-xl font-bold text-white mb-2.5">
                  Café de verdad
                </h3>
                <p className="text-sm text-[#C8B29E] leading-relaxed mb-6">
                  Recién colado, con el punto justo y el aroma que se siente desde la puerta. El de todos los días, hecho como debe ser.
                </p>
              </div>
              <div className="pt-4 border-t border-[#D4A359]/15">
                <span className="text-[11px] font-bold tracking-[0.25em] text-[#D4A359] uppercase">
                  ROMEO & JULIETA
                </span>
              </div>
            </div>

            {/* Card 2 */}
            <div className="rounded-3xl p-7 bg-gradient-to-b from-[#1C0F08] to-[#120703] border border-[#D4A359]/25 hover:border-[#E5B869]/60 transition-all flex flex-col justify-between group">
              <div>
                <div className="w-12 h-12 rounded-2xl bg-[#E5B869]/10 border border-[#E5B869]/30 flex items-center justify-center text-[#E5B869] mb-5 group-hover:scale-110 transition-transform">
                  <Flame className="w-6 h-6" />
                </div>
                <h3 className="font-serif text-xl font-bold text-white mb-2.5">
                  Comida caliente al momento
                </h3>
                <p className="text-sm text-[#C8B29E] leading-relaxed mb-6">
                  Hamburguesas, pizzas y espaguetis que salen del fogón para tu mesa o para tu casa, sin vueltas y con buen sabor.
                </p>
              </div>
              <div className="pt-4 border-t border-[#D4A359]/15">
                <span className="text-[11px] font-bold tracking-[0.25em] text-[#D4A359] uppercase">
                  ROMEO & JULIETA
                </span>
              </div>
            </div>

            {/* Card 3 */}
            <div className="rounded-3xl p-7 bg-gradient-to-b from-[#1C0F08] to-[#120703] border border-[#D4A359]/25 hover:border-[#E5B869]/60 transition-all flex flex-col justify-between group">
              <div>
                <div className="w-12 h-12 rounded-2xl bg-[#E5B869]/10 border border-[#E5B869]/30 flex items-center justify-center text-[#E5B869] mb-5 group-hover:scale-110 transition-transform">
                  <Heart className="w-6 h-6" />
                </div>
                <h3 className="font-serif text-xl font-bold text-white mb-2.5">
                  Para compartir en familia
                </h3>
                <p className="text-sm text-[#C8B29E] leading-relaxed mb-6">
                  Meriendas que se convierten en recuerdos, cenas sin apuro y un lugar donde todos caben con cariño.
                </p>
              </div>
              <div className="pt-4 border-t border-[#D4A359]/15">
                <span className="text-[11px] font-bold tracking-[0.25em] text-[#D4A359] uppercase">
                  ROMEO & JULIETA
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* 7. SECCIÓN "ESPECIALIDADES DE LA CASA" */}
        <section id="especialidades" className="py-14 sm:py-20 md:py-24 px-4 sm:px-6 lg:px-8 bg-[#1E1108]/90 border-y border-[#D4A359]/20">
          <div className="max-w-7xl mx-auto">
            {/* Header */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 items-end mb-10 md:mb-14">
              <div className="lg:col-span-7 space-y-2">
                <span className="text-xs uppercase tracking-[0.25em] font-semibold text-[#D4A359]">
                  Especialidades de la casa
                </span>
                <h2 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-bold text-white">
                  Los que siempre
                  <span className="block mt-2 font-normal italic text-[#F7D99A]">
                    piden de nuevo
                  </span>
                </h2>
              </div>
              <div className="lg:col-span-5">
                <p className="text-base text-[#D5C2B1] leading-relaxed">
                  Cuatro clásicos que ya son parte de la casa. Si es tu primera vez, empieza por aquí.
                </p>
              </div>
            </div>

            {/* 4 Cards in a Row (synced directly with Convex featuredProducts) */}
            {featuredItems.length === 0 ? (
              <div className="rounded-2xl p-8 text-center bg-[#160B05] border border-[#D4A359]/25 text-sm text-[#C8B29E]">
                No hay especialidades destacadas disponibles en este momento.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                {featuredItems.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-3xl overflow-hidden bg-[#160B05] border border-[#D4A359]/30 hover:border-[#E5B869] transition-all duration-300 hover:-translate-y-1 shadow-lg group flex flex-col justify-between"
                  >
                    <div>
                      <div className="relative aspect-[4/3] overflow-hidden bg-[#0A0503]">
                        <img
                          src={item.image}
                          srcSet={`${item.imageSmall} 320w, ${item.image} 720w`}
                          sizes="(max-width: 640px) calc(100vw - 2rem), (max-width: 1024px) 45vw, 290px"
                          width={item.imageWidth}
                          height={item.imageHeight}
                          loading="lazy"
                          decoding="async"
                          alt={`${item.name} en ${siteSettings.businessName}, ${siteSettings.city}`}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                        />
                        <div className="absolute top-3 right-3 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#0C0603]/85 text-[#F7D99A] border border-[#D4A359]/40 backdrop-blur-sm tabular-nums">
                          ${item.price}
                        </div>
                      </div>
                      <div className="p-5 pb-2 space-y-2">
                        <h3 className="font-serif text-lg font-bold text-white group-hover:text-[#F7D99A] transition-colors">
                          {item.name}
                        </h3>
                        <p className="text-xs text-[#C8B29E] leading-relaxed">
                          {item.description}
                        </p>
                      </div>
                    </div>
                    <div className="px-5 pb-4 pt-1">
                      <button
                        onClick={() => handleOpenOrder(item)}
                        className="text-xs font-semibold text-[#D4A359] group-hover:text-white inline-flex items-center gap-1 py-2 transition-colors cursor-pointer"
                      >
                        <span>Pedir especialidad</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Centered CTA to standalone full menu page */}
            <div className="mt-12 flex justify-center">
              <a
                href="/carta"
                onClick={(e) => {
                  e.preventDefault();
                  navigateTo('/carta');
                }}
                className="inline-flex items-center justify-center gap-2.5 px-8 py-3.5 rounded-xl font-semibold text-[#1A0D04] bg-gradient-to-r from-[#F7D99A] via-[#E5B869] to-[#C5913D] hover:brightness-110 active:scale-[0.98] transition-all shadow-xl shadow-[#D4A359]/25"
              >
                <span>Ver carta completa</span>
                <ArrowUpRight className="w-4 h-4" />
              </a>
            </div>
          </div>
        </section>

        {/* 9. SECCIÓN "CÓMO PEDIR" */}
        <section id="como-pedir" className="py-14 sm:py-20 md:py-24 px-4 sm:px-6 lg:px-8 bg-[#1E1108]/90 border-t border-[#D4A359]/20">
          <div className="max-w-7xl mx-auto space-y-10 md:space-y-14">
            {/* Header */}
            <div className="space-y-2 text-center max-w-2xl mx-auto">
              <span className="text-xs uppercase tracking-[0.25em] font-semibold text-[#D4A359]">
                Cómo pedir
              </span>
              <h2 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-bold text-white">
                Tan fácil como
                <span className="block mt-2 font-normal italic text-[#F7D99A]">
                  llamar y esperar un poco
                </span>
              </h2>
            </div>

            {/* Three Step Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {/* Step 1 */}
              <div className="relative overflow-hidden rounded-3xl p-7 bg-[#150A04] border border-[#D4A359]/30 hover:border-[#E5B869] transition-all flex flex-col justify-between">
                {/* Giant watermark number behind */}
                <div className="absolute right-3 -bottom-5 font-serif text-9xl font-black text-[#D4A359]/10 select-none pointer-events-none">
                  1
                </div>

                <div className="relative z-10 space-y-4">
                  <div className="w-12 h-12 rounded-full bg-[#E5B869] text-[#1A0D04] font-bold text-lg flex items-center justify-center shadow-md">
                    1
                  </div>
                  <h3 className="font-serif text-xl font-bold text-white">
                    Llama al {orderPhone}
                  </h3>
                  <p className="text-sm text-[#C8B29E] leading-relaxed">
                    Haz tu pedido antes de las {deliverySchedule.closeTimeDisplay} para que tu domicilio salga a tiempo y llegue caliente.
                  </p>
                </div>
              </div>

              {/* Step 2 */}
              <div className="relative overflow-hidden rounded-3xl p-7 bg-[#150A04] border border-[#D4A359]/30 hover:border-[#E5B869] transition-all flex flex-col justify-between">
                {/* Giant watermark number behind */}
                <div className="absolute right-3 -bottom-5 font-serif text-9xl font-black text-[#D4A359]/10 select-none pointer-events-none">
                  2
                </div>

                <div className="relative z-10 space-y-4">
                  <div className="w-12 h-12 rounded-full bg-[#E5B869] text-[#1A0D04] font-bold text-lg flex items-center justify-center shadow-md">
                    2
                  </div>
                  <h3 className="font-serif text-xl font-bold text-white">
                    Elige tu café y tu comida
                  </h3>
                  <p className="text-sm text-[#C8B29E] leading-relaxed">
                    Cuéntanos tu antojo: un expreso, una súper hamburguesa, pizza para compartir o lo que pida la tarde.
                  </p>
                </div>
              </div>

              {/* Step 3 */}
              <div className="relative overflow-hidden rounded-3xl p-7 bg-[#150A04] border border-[#D4A359]/30 hover:border-[#E5B869] transition-all flex flex-col justify-between">
                {/* Giant watermark number behind */}
                <div className="absolute right-3 -bottom-5 font-serif text-9xl font-black text-[#D4A359]/10 select-none pointer-events-none">
                  3
                </div>

                <div className="relative z-10 space-y-4">
                  <div className="w-12 h-12 rounded-full bg-[#E5B869] text-[#1A0D04] font-bold text-lg flex items-center justify-center shadow-md">
                    3
                  </div>
                  <h3 className="font-serif text-xl font-bold text-white">
                    Te lo llevamos a casa
                  </h3>
                  <p className="text-sm text-[#C8B29E] leading-relaxed">
                    Quédate cómodo en el lugar que más disfrutes de tu hogar. Nosotros nos encargamos de que tu pedido llegue caliente y exactamente como lo soñaste.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 10. BANNER FINAL */}
        <section
          ref={finalBannerRef}
          className="relative overflow-hidden py-16 sm:py-24 md:py-32 px-4 sm:px-6 lg:px-8"
        >
          {/* Background image: Hot Spaghetti */}
          <div className="absolute inset-0 z-0">
            <img
              src={brandAssets.bannerImage}
              srcSet={`${brandAssets.bannerImageSmall} 720w, ${brandAssets.bannerImage} 1280w`}
              sizes="100vw"
              width={1280}
              height={714}
              loading="lazy"
              decoding="async"
              alt="Espagueti caliente casero servido en Coffee Bar Romeo y Julieta, Bayamo"
              className="w-full h-full object-cover object-center"
            />
            {/* Dark gradient overlay from left to right */}
            <div className="absolute inset-0 bg-gradient-to-r from-[#0C0603] via-[#0C0603]/90 to-[#0C0603]/50" />
          </div>

          <div className="relative z-10 max-w-7xl mx-auto">
            <div className="max-w-2xl space-y-6">
              {/* Giant Title */}
              <div className="space-y-1">
                <h2 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-bold text-white leading-tight">
                  Hoy se come caliente
                  <span className="block mt-1 font-normal italic text-[#F7D99A] leading-tight">
                    en Romeo y Julieta.
                  </span>
                </h2>
              </div>

              {/* Paragraph */}
              <p className="text-base sm:text-lg text-[#EEDCC9] leading-relaxed">
                Te esperamos con la mesa puesta, el café en el colador y la comida a punto de salir de nuestras cocinas. Ven a merendar o pide a domicilio.
              </p>

              {/* Two buttons */}
              <div className="flex flex-col sm:flex-row gap-4 pt-2">
                <button
                  onClick={() => handleOpenOrder()}
                  className="flex items-center justify-center gap-2.5 px-8 py-3.5 rounded-xl font-semibold text-[#1A0D04] bg-gradient-to-r from-[#F7D99A] via-[#E5B869] to-[#C5913D] hover:brightness-110 active:scale-95 shadow-xl shadow-[#D4A359]/30 transition-all"
                >
                  <Phone className="w-4 h-4" />
                  <span>Llamar: {orderPhone}</span>
                </button>
                <a
                  href="/carta"
                  onClick={(e) => {
                    e.preventDefault();
                    navigateTo('/carta');
                  }}
                  className="flex items-center justify-center gap-2 px-7 py-3.5 rounded-xl font-medium text-white bg-black/40 hover:bg-black/60 border border-white/30 backdrop-blur-md transition-all text-center"
                >
                  <span>Volver a la carta</span>
                  <ArrowUpRight className="w-4 h-4 text-[#D4A359]" />
                </a>
              </div>
            </div>
          </div>
        </section>
          </>
        )}
      </main>

      {/* 11. FOOTER / CONTACTO */}
      <footer
        ref={footerRef}
        id="contacto"
        className="bg-[#0F0703] border-t-2 border-[#D4A359]/30 pt-12 pb-10 sm:pt-16 sm:pb-12 px-4 sm:px-6 lg:px-8"
      >
        <div className="max-w-7xl mx-auto space-y-10 sm:space-y-12">
          <h2 className="sr-only">Información y contacto de Coffee Bar Romeo y Julieta</h2>
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 sm:gap-10">
            {/* Left Column: Brand */}
            <div className="md:col-span-5 space-y-4">
              <div className="flex items-center gap-3.5">
                <div className="w-20 sm:w-24 aspect-[1080/758] flex-shrink-0 drop-shadow-[0_6px_14px_rgba(0,0,0,0.8)]">
                  <img
                    src={brandAssets.logo}
                    width={360}
                    height={253}
                    loading="lazy"
                    decoding="async"
                    alt="Emblema de Coffee Bar Romeo y Julieta, Bayamo"
                    className="w-full h-full object-contain logo-plaque-mask"
                  />
                </div>
                <div>
                  <p className="font-serif text-lg font-bold text-white tracking-wide">
                    Romeo <span className="text-[#D4A359]">&</span> Julieta
                  </p>
                  <p className="text-[10px] tracking-[0.2em] uppercase text-[#D4A359] font-medium">
                    COFFEE-BAR • {siteSettings.city.toUpperCase()}
                  </p>
                </div>
              </div>
              <p className="text-sm text-[#C8B29E] leading-relaxed max-w-md">
                Café recién colado, comida caliente y el calor de la familia. Un punto de encuentro en {siteSettings.city} para merendar, cenar y compartir.
              </p>
            </div>

            {/* Center Column: CONTACTO */}
            <div className="md:col-span-4 space-y-2.5">
              <h3 className="text-xs font-bold uppercase tracking-[0.2em] text-[#D4A359]">
                CONTACTO
              </h3>
              <p className="text-sm text-[#EEDCC9] flex items-center gap-2 py-0.5">
                <MapPin className="w-4 h-4 text-[#E5B869] flex-shrink-0" />
                <span>{siteSettings.locationLabel}</span>
              </p>
              <p className="text-sm text-white flex items-center gap-2 font-mono">
                <Phone className="w-4 h-4 text-[#E5B869] flex-shrink-0" />
                <a href={`tel:${orderPhone}`} className="hover:text-[#F7D99A] font-bold text-base py-1 inline-block transition-colors">
                  {orderPhone}
                </a>
              </p>
              <p className="text-sm text-[#EEDCC9] flex items-center gap-2">
                <Facebook className="w-4 h-4 text-[#E5B869] flex-shrink-0" />
                <a
                  href={siteSettings.facebookUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-[#F7D99A] transition-colors inline-flex items-center gap-1 py-1"
                >
                  <span>{siteSettings.facebookName}</span>
                  <ArrowUpRight className="w-3.5 h-3.5 text-[#D4A359] flex-shrink-0" />
                </a>
              </p>
            </div>

            {/* Right Column: HORARIO DE DOMICILIO */}
            <div className="md:col-span-3 space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-[0.2em] text-[#D4A359]">
                HORARIO DE DOMICILIO
              </h3>
              <p className="text-sm text-[#C8B29E] leading-relaxed">
                Pedidos a domicilio antes de las <strong>{deliverySchedule.closeTimeDisplay}</strong>.
              </p>
            </div>
          </div>

          {/* Bottom copyright line */}
          <div className="pt-8 border-t border-[#D4A359]/15 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#A8927F] text-center sm:text-left">
            <span>© 2026 Romeo y Julieta Coffee Bar — {siteSettings.locationLabel}</span>
            <span className="inline-flex items-center gap-1.5 text-[#C8B29E]">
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
          </div>
        </div>
      </footer>

      {/* 12. FLOATING ORDER BUTTON */}
      <div
        aria-hidden={!showFloatingOrder}
        className={`fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-40 max-w-[calc(100vw-2rem)] transition-all duration-300 ${
          showFloatingOrder
            ? 'opacity-100 translate-y-0 pointer-events-auto'
            : 'opacity-0 translate-y-6 pointer-events-none'
        }`}
      >
        <button
          onClick={() => handleOpenOrder()}
          tabIndex={showFloatingOrder ? 0 : -1}
          className="flex items-center gap-2 sm:gap-2.5 px-4 sm:px-6 py-3 sm:py-3.5 rounded-full text-sm sm:text-base font-bold text-[#1A0D04] bg-gradient-to-r from-[#F7D99A] via-[#E5B869] to-[#C5913D] border border-white/30 shadow-2xl shadow-black/80 hover:-translate-y-1 active:translate-y-0 transition-transform duration-200 cursor-pointer max-w-full"
          aria-label={
            totalOrderCount > 0
              ? `Ver tu pedido (${totalOrderCount} productos)`
              : `Pedir por teléfono al ${orderPhone}`
          }
        >
          {totalOrderCount > 0 ? (
            <>
              <ClipboardList className="w-4 h-4 flex-shrink-0" />
              <span className="tracking-wide truncate">
                Tu pedido ({totalOrderCount}) • ${totalOrderAmount} CUP
              </span>
            </>
          ) : (
            <>
              <Phone className="w-4 h-4 fill-current flex-shrink-0" />
              <span className="tracking-wide whitespace-nowrap">Pedir • {orderPhone}</span>
            </>
          )}
        </button>
      </div>

      {/* Order / Call Modal (code-split & mounted on demand) */}
      {orderModalOpen && (
        <Suspense fallback={null}>
          <OrderModal
            isOpen={orderModalOpen}
            mode={orderMode}
            step={orderStep}
            orderItems={
              orderMode === 'daily-offer' && dailyOffer
                ? [{ item: dailyOffer.item, quantity: dailyOfferQty }]
                : orderItems
            }
            siteSettings={siteSettings}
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

function ConvexConnectedApp() {
  const data = useHomeConvexData();
  return <RestaurantAppContent data={data} useConvex={true} />;
}

function FallbackApp() {
  const data = useHomeFallbackData();
  return <RestaurantAppContent data={data} useConvex={false} />;
}

export default function App() {
  if (!convexClient) {
    return <FallbackApp />;
  }

  return (
    <ConvexErrorBoundary fallback={<FallbackApp />}>
      <ConvexProvider client={convexClient}>
        <ConvexConnectedApp />
      </ConvexProvider>
    </ConvexErrorBoundary>
  );
}
