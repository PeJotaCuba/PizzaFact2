import React, { memo, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ClipboardList,
  Coffee,
  Flame,
  Pizza,
  Plus,
  Sandwich,
  Search,
  Utensils,
  Wine,
  X,
} from 'lucide-react';
import { MenuCategoryItem, MenuItem, OrderItem } from '../data/menuData';
import { useMenuCatalogConvex, useMenuCatalogFallback } from '../hooks/useRestaurantData';

interface FullMenuPageProps {
  useConvex?: boolean;
  orderItems: OrderItem[];
  onAddItem: (item: MenuItem) => void;
  onOpenOrderReview: () => void;
  onNavigateHome: () => void;
}

interface FullMenuContentProps extends Omit<FullMenuPageProps, 'useConvex'> {
  categories: MenuCategoryItem[];
  items: MenuItem[];
}

function getCategoryIcon(categoryId: string) {
  switch (categoryId) {
    case 'pizzas':
      return <Pizza className="w-5 h-5" />;
    case 'cafe':
      return <Coffee className="w-5 h-5" />;
    case 'bocaditos':
      return <Sandwich className="w-5 h-5" />;
    case 'bebidas':
      return <Wine className="w-5 h-5" />;
    default:
      return <Utensils className="w-5 h-5" />;
  }
}

const FullMenuPageContent: React.FC<FullMenuContentProps> = memo(
  ({ categories, items, orderItems, onAddItem, onOpenOrderReview, onNavigateHome }) => {
    const [activeCategory, setActiveCategory] = useState<string>('all');
    const [searchQuery, setSearchQuery] = useState<string>('');

    const resolvedCategory = useMemo(() => {
      if (activeCategory === 'all') return 'all';
      return categories.some((cat) => cat.id === activeCategory) ? activeCategory : 'all';
    }, [activeCategory, categories]);

    const countByCategory = useMemo(() => {
      const counts = new Map<string, number>();
      counts.set('all', items.length);
      for (const item of items) {
        counts.set(item.category, (counts.get(item.category) ?? 0) + 1);
      }
      return counts;
    }, [items]);

    const normalizedQuery = searchQuery.trim().toLowerCase();

    const filteredItems = useMemo(() => {
      return items.filter((item) => {
        const matchesCategory =
          resolvedCategory === 'all' || item.category === resolvedCategory;
        if (!matchesCategory) return false;
        if (!normalizedQuery) return true;
        return (
          item.name.toLowerCase().includes(normalizedQuery) ||
          item.description.toLowerCase().includes(normalizedQuery) ||
          item.categoryLabel.toLowerCase().includes(normalizedQuery)
        );
      });
    }, [items, resolvedCategory, normalizedQuery]);

    const categoryLabel = useMemo(() => {
      const activeCategoryObj = categories.find((c) => c.id === resolvedCategory);
      return activeCategoryObj ? activeCategoryObj.label : 'Todos';
    }, [categories, resolvedCategory]);

    const { totalCount, totalAmount, qtyById } = useMemo(() => {
      const map = new Map<string, number>();
      let count = 0;
      let amount = 0;
      for (const entry of orderItems) {
        map.set(entry.item.id, entry.quantity);
        count += entry.quantity;
        amount += entry.item.price * entry.quantity;
      }
      return { totalCount: count, totalAmount: amount, qtyById: map };
    }, [orderItems]);

    const visibleCategoryCount = Math.max(0, categories.length - 1);

    return (
      <section
        id="carta"
        className="bg-[#FAF7F2] text-[#1C1B19] pt-6 pb-20 sm:pt-10 sm:pb-24 md:pt-12 md:pb-28 px-4 sm:px-6 lg:px-8 min-h-[80vh]"
      >
        <div className="max-w-7xl mx-auto">
          {/* Top navigation row */}
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                onNavigateHome();
              }}
              className="inline-flex items-center gap-2 py-2 text-xs sm:text-sm font-semibold text-[#575049] hover:text-[#C83223] transition-colors"
            >
              <ArrowLeft className="w-4 h-4 shrink-0" />
              <span>Volver a la página principal</span>
            </a>
          </div>

          {/* Centered Title + Official Logo + Amber Pill CTA */}
          <div className="text-center max-w-2xl mx-auto mb-8 sm:mb-10 space-y-4">
            <div className="inline-flex items-center justify-center gap-3">
              <h1 className="font-serif text-3xl sm:text-5xl font-bold text-[#1C1B19] tracking-tight">
                La Carta
              </h1>
              <img
                src="/assets/Logo.png"
                width={1600}
                height={1600}
                loading="eager"
                decoding="async"
                alt="Logo de Pizza Factory"
                className="w-11 h-11 sm:w-14 sm:h-14 aspect-square object-contain shrink-0"
              />
            </div>

            <p className="text-sm sm:text-base text-[#575049]">
              Toca cualquier producto para armar tu pedido y revisarlo antes de pedir o mostrarlo al dependiente.
            </p>

            <div className="pt-1">
              <button
                type="button"
                onClick={onOpenOrderReview}
                className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full text-xs sm:text-sm font-bold uppercase tracking-wider text-[#1A140E] bg-[#EB8C00] hover:bg-[#D98000] active:scale-[0.98] transition-all shadow-sm cursor-pointer"
              >
                <ClipboardList className="w-4 h-4 shrink-0" />
                <span>
                  {totalCount > 0
                    ? `Revisar pedido (${totalCount}) · $${totalAmount} CUP`
                    : 'Solicitar pedido'}
                </span>
              </button>
            </div>
          </div>

          {/* Category Selector Header */}
          <div className="flex items-center justify-between gap-2 mb-3.5 px-0.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.16em] text-[#575049]">
              <Flame className="w-3.5 h-3.5 text-[#EB8C00] shrink-0" />
              <span>Seleccionar categoría</span>
            </div>
            <span className="text-xs font-medium text-[#78716C] tabular-nums">
              {visibleCategoryCount} {visibleCategoryCount === 1 ? 'categoría' : 'categorías'}
            </span>
          </div>

          {/* Category Cards Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4 mb-6">
            {categories.map((cat) => {
              const isActive = resolvedCategory === cat.id;
              const itemCount = countByCategory.get(cat.id) ?? 0;
              return (
                <button
                  type="button"
                  key={cat.id}
                  onClick={() => setActiveCategory(cat.id)}
                  className={`text-left rounded-2xl p-4 border transition-all duration-200 cursor-pointer flex flex-col justify-between min-h-[112px] ${
                    isActive
                      ? 'bg-[#C83223] text-white border-[#B2281A] shadow-md'
                      : 'bg-white text-[#1C1B19] border-[#E7E1D8] hover:border-[#C83223]/45 shadow-sm'
                  }`}
                >
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center mb-3 ${
                      isActive ? 'bg-white/15 text-white' : 'bg-[#F4EFEA] text-[#575049]'
                    }`}
                  >
                    {getCategoryIcon(cat.id)}
                  </div>
                  <div className="space-y-0.5">
                    <div
                      className={`font-serif text-sm sm:text-base font-bold leading-snug ${
                        isActive ? 'text-white' : 'text-[#1C1B19]'
                      }`}
                    >
                      {cat.label}
                    </div>
                    <div
                      className={`text-xs tabular-nums ${
                        isActive ? 'text-white/85' : 'text-[#78716C]'
                      }`}
                    >
                      {itemCount} {itemCount === 1 ? 'variedad' : 'variedades'}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Search Bar */}
          <div className="mb-6">
            <label htmlFor="menu-search" className="sr-only">
              Buscar productos en la carta
            </label>
            <div className="relative flex items-center bg-white border border-[#E7E1D8] focus-within:border-[#C83223] rounded-2xl shadow-sm transition-colors">
              <Search className="w-4 h-4 text-[#78716C] ml-4 shrink-0" />
              <input
                id="menu-search"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar pizzas, espaguetis, hamburguesas, cafés..."
                className="w-full px-3.5 py-3.5 bg-transparent text-sm text-[#1C1B19] placeholder:text-[#8A8178] focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Limpiar búsqueda"
                  className="mr-2 min-w-[36px] min-h-[36px] flex items-center justify-center rounded-xl text-[#78716C] hover:text-[#1C1B19] hover:bg-[#F4EFEA] transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          {/* Counter info */}
          <div className="flex items-center justify-between text-xs text-[#78716C] mb-5 px-0.5">
            <span className="tabular-nums">
              Mostrando {filteredItems.length}{' '}
              {filteredItems.length === 1 ? 'producto' : 'productos'} · {categoryLabel}
            </span>
            <span className="hidden sm:inline">Precios en CUP · Toca para agregar</span>
          </div>

          {/* Product Grid */}
          <h2 className="sr-only">Productos de la carta — {categoryLabel}</h2>
          {filteredItems.length === 0 ? (
            <div className="rounded-2xl p-8 text-center bg-white border border-[#E7E1D8] shadow-sm space-y-3">
              <p className="text-sm text-[#575049]">
                No se encontraron productos que coincidan con tu búsqueda en esta categoría.
              </p>
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setActiveCategory('all');
                  }}
                  className="px-5 py-2.5 rounded-full text-xs font-bold uppercase tracking-wider text-white bg-[#C83223] hover:bg-[#B2281A] transition-colors cursor-pointer"
                >
                  Ver toda la carta
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {filteredItems.map((item, index) => {
                const qtyInOrder = qtyById.get(item.id) ?? 0;
                return (
                  <button
                    type="button"
                    key={item.id}
                    onClick={() => onAddItem(item)}
                    className={`text-left cursor-pointer group rounded-2xl bg-white transition-all duration-200 shadow-sm hover:shadow-md hover:-translate-y-0.5 flex flex-col overflow-hidden border ${
                      qtyInOrder > 0
                        ? 'border-[#C83223] ring-1 ring-[#C83223]/30'
                        : 'border-[#E7E1D8] hover:border-[#C83223]/45'
                    }`}
                  >
                    {/* Product Image with dark charcoal price badge matching reference */}
                    <div className="relative w-full aspect-[4/3] sm:h-48 overflow-hidden bg-[#F4EFEA]">
                      <img
                        src={item.image}
                        srcSet={`${item.imageSmall} 320w, ${item.image} 720w`}
                        sizes="(max-width: 640px) calc(100vw - 2rem), (max-width: 1024px) 46vw, 380px"
                        width={item.imageWidth}
                        height={item.imageHeight}
                        loading={index < 4 ? 'eager' : 'lazy'}
                        fetchPriority={index < 2 ? 'high' : 'auto'}
                        decoding="async"
                        alt={`${item.name} — ${item.categoryLabel.toLowerCase()} en Pizza Factory`}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />

                      <div className="absolute top-3 right-3 px-3 py-1.5 rounded-full text-xs font-bold bg-[#1C1B19]/90 text-[#FBBF24] shadow-md tabular-nums">
                        {item.price} {item.currency || 'CUP'}
                      </div>

                      {qtyInOrder > 0 && (
                        <div className="absolute top-3 left-3 px-2.5 py-1 rounded-full text-xs font-bold bg-[#C83223] text-white shadow-md tabular-nums">
                          ×{qtyInOrder}
                        </div>
                      )}
                    </div>

                    {/* Card Body */}
                    <div className="flex-1 flex flex-col justify-between p-4 sm:p-5">
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#78716C]">
                          <span>{item.categoryLabel}</span>
                          {item.tag && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-[#C83223]">{item.tag}</span>
                            </>
                          )}
                        </div>

                        <h3 className="font-serif text-lg font-bold text-[#1C1B19] group-hover:text-[#C83223] transition-colors leading-snug">
                          {item.name}
                        </h3>

                        <p className="text-xs sm:text-sm text-[#575049] leading-relaxed line-clamp-2">
                          {item.description}
                        </p>
                      </div>

                      <div className="pt-3.5 mt-4 border-t border-[#F0EAE1] flex items-center justify-between gap-2">
                        <span className="font-serif text-lg font-bold text-[#1C1B19] tabular-nums">
                          ${item.price}{' '}
                          <span className="font-sans text-[11px] font-semibold text-[#78716C] uppercase">
                            {item.currency || 'CUP'}
                          </span>
                        </span>
                        <span className="inline-flex items-center gap-1 text-xs font-bold text-[#C83223] group-hover:text-[#A32215]">
                          <Plus className="w-3.5 h-3.5" />
                          <span>Agregar</span>
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </section>
    );
  }
);

FullMenuPageContent.displayName = 'FullMenuPageContent';

const FullMenuPageConvex: React.FC<Omit<FullMenuPageProps, 'useConvex'>> = (props) => {
  const catalog = useMenuCatalogConvex();
  return <FullMenuPageContent {...props} categories={catalog.categories} items={catalog.items} />;
};

const FullMenuPageFallback: React.FC<Omit<FullMenuPageProps, 'useConvex'>> = (props) => {
  const catalog = useMenuCatalogFallback();
  return <FullMenuPageContent {...props} categories={catalog.categories} items={catalog.items} />;
};

export const FullMenuPage: React.FC<FullMenuPageProps> = ({ useConvex = false, ...props }) => {
  if (useConvex) {
    return <FullMenuPageConvex {...props} />;
  }
  return <FullMenuPageFallback {...props} />;
};
