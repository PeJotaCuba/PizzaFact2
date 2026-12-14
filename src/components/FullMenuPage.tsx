import React, { memo, useMemo, useState } from 'react';
import { ArrowLeft, ClipboardList, Plus } from 'lucide-react';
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

const FullMenuPageContent: React.FC<FullMenuContentProps> = memo(({
  categories,
  items,
  orderItems,
  onAddItem,
  onOpenOrderReview,
  onNavigateHome,
}) => {
  const [activeCategory, setActiveCategory] = useState<string>('all');

  const resolvedCategory = useMemo(() => {
    if (activeCategory === 'all') return 'all';
    return categories.some((cat) => cat.id === activeCategory) ? activeCategory : 'all';
  }, [activeCategory, categories]);

  const filteredItems = useMemo(
    () =>
      resolvedCategory === 'all'
        ? items
        : items.filter((item) => item.category === resolvedCategory),
    [items, resolvedCategory]
  );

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

  return (
    <section
      id="carta"
      className="pt-6 pb-20 sm:pt-10 sm:pb-24 md:pt-14 md:pb-28 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto min-h-[75vh]"
    >
      {/* Back to landing link */}
      <div className="mb-6 sm:mb-8 flex flex-wrap items-center justify-between gap-3 sm:gap-4">
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            onNavigateHome();
          }}
          className="inline-flex items-center gap-2 py-2 text-xs sm:text-sm font-medium text-[#D4A359] hover:text-white transition-colors"
        >
          <ArrowLeft className="w-4 h-4 flex-shrink-0" />
          <span>Volver a la página principal</span>
        </a>

        {totalCount > 0 && (
          <button
            onClick={onOpenOrderReview}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold text-[#1A0D04] bg-gradient-to-r from-[#F7D99A] via-[#E5B869] to-[#C5913D] hover:brightness-110 active:scale-[0.98] transition-all shadow-md shadow-[#D4A359]/25 cursor-pointer"
          >
            <ClipboardList className="w-4 h-4 flex-shrink-0" />
            <span>
              Revisar pedido ({totalCount}) • ${totalAmount} CUP
            </span>
          </button>
        )}
      </div>

      {/* Header Centered */}
      <div className="text-center max-w-3xl mx-auto mb-8 sm:mb-10 space-y-2">
        <span className="text-xs uppercase tracking-[0.25em] font-semibold text-[#D4A359]">
          La carta completa
        </span>
        <h1 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-bold text-white">
          Todo lo rico,{' '}
          <span className="font-serif font-normal italic text-[#F7D99A]">
            con su precio claro
          </span>
        </h1>
        <p className="text-sm sm:text-base text-[#D5C2B1] pt-1">
          Toca cualquier producto para ir armando tu pedido y revisarlo antes de pedir o mostrarlo al dependiente.
        </p>
      </div>

      {/* Filter Pills */}
      <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-2.5 mb-6 sm:mb-8">
        {categories.map((cat) => {
          const isActive = resolvedCategory === cat.id;
          return (
            <button
              key={cat.id}
              onClick={() => setActiveCategory(cat.id)}
              className={`px-4 sm:px-5 py-2 sm:py-2.5 rounded-full text-xs font-semibold transition-all active:scale-95 cursor-pointer ${
                isActive
                  ? 'bg-gradient-to-r from-[#F7D99A] via-[#E5B869] to-[#C5913D] text-[#1A0D04] shadow-md shadow-[#D4A359]/30 sm:scale-105'
                  : 'bg-[#180D06] text-[#D5C2B1] border border-[#D4A359]/25 hover:border-[#D4A359]/70 hover:text-white'
              }`}
            >
              {cat.label}
            </button>
          );
        })}
      </div>

      {/* Counter info */}
      <div className="flex items-center justify-between text-xs text-[#A8927F] mb-6 px-1">
        <span>
          Mostrando {filteredItems.length} productos • {categoryLabel}
        </span>
        <span className="hidden sm:inline">Precios en CUP • Toca para agregar</span>
      </div>

      {/* Full-width Menu Grid */}
      <h2 className="sr-only">Productos de la carta — {categoryLabel}</h2>
      {filteredItems.length === 0 ? (
        <div className="rounded-2xl p-8 text-center bg-[#1C0E07]/70 border border-[#D4A359]/25 text-sm text-[#C8B29E]">
          No hay productos disponibles en esta categoría en este momento.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
          {filteredItems.map((item, index) => {
            const qtyInOrder = qtyById.get(item.id) ?? 0;
            return (
              <button
                type="button"
                key={item.id}
                onClick={() => onAddItem(item)}
                className={`text-left cursor-pointer group rounded-2xl p-3 sm:p-0 bg-[#1C0E07]/80 hover:bg-[#25130A] active:scale-[0.99] border transition-all duration-300 shadow-md hover:shadow-xl hover:shadow-black/70 flex flex-row sm:flex-col items-stretch gap-3 sm:gap-0 overflow-hidden ${
                  qtyInOrder > 0
                    ? 'border-[#E5B869] ring-1 ring-[#E5B869]/40'
                    : 'border-[#D4A359]/25 hover:border-[#E5B869]'
                }`}
              >
                {/* Product Image: Left square on Mobile, Top wide banner on Tablet/PC */}
                <div className="relative w-[88px] h-[88px] sm:w-full sm:h-44 rounded-xl sm:rounded-none overflow-hidden bg-[#0A0503] flex-shrink-0 self-center sm:self-auto">
                  <img
                    src={item.image}
                    srcSet={`${item.imageSmall} 320w, ${item.image} 720w`}
                    sizes="(max-width: 640px) 88px, (max-width: 1024px) 46vw, 380px"
                    width={item.imageWidth}
                    height={item.imageHeight}
                    loading={index < 4 ? 'eager' : 'lazy'}
                    fetchPriority={index < 2 ? 'high' : 'auto'}
                    decoding="async"
                    alt={`${item.name} — ${item.categoryLabel.toLowerCase()} en Coffee Bar Romeo y Julieta`}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                  {qtyInOrder > 0 ? (
                    <div className="absolute top-1.5 right-1.5 sm:top-3 sm:right-3 px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-full text-[11px] font-bold bg-[#E5B869] text-[#1A0D04] shadow-md">
                      ×{qtyInOrder}
                    </div>
                  ) : (
                    <div className="hidden sm:flex absolute top-3 right-3 w-7 h-7 rounded-full items-center justify-center bg-[#0C0603]/75 text-[#F7D99A] border border-[#D4A359]/40 opacity-0 group-hover:opacity-100 transition-opacity">
                      <Plus className="w-4 h-4" />
                    </div>
                  )}
                </div>

                {/* Card Body */}
                <div className="flex-1 flex flex-col justify-between min-w-0 sm:p-5">
                  <div className="space-y-1.5">
                    {/* Category & Tag */}
                    <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[#D4A359] leading-tight">
                        {item.categoryLabel}
                      </span>
                      {item.tag && (
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-[#D4A359]/20 text-[#F7D99A] border border-[#D4A359]/40 flex-shrink-0">
                          {item.tag}
                        </span>
                      )}
                    </div>

                    {/* Name */}
                    <h3 className="font-serif text-base sm:text-[18px] font-bold text-white group-hover:text-[#F7D99A] transition-colors leading-snug">
                      {item.name}
                    </h3>

                    {/* Description 2 lines */}
                    <p className="text-xs text-[#C8B29E] leading-relaxed line-clamp-2">
                      {item.description}
                    </p>
                  </div>

                  {/* Price Row */}
                  <div className="pt-2.5 sm:pt-4 mt-2 sm:mt-3 border-t border-[#D4A359]/15 flex items-baseline justify-between">
                    <div className="flex items-baseline gap-1.5">
                      <span className="font-serif text-xl sm:text-[26px] font-bold text-[#FFF5EB] tracking-tight tabular-nums">
                        ${item.price}
                      </span>
                      <span className="text-[11px] font-semibold text-[#D4A359] tracking-wider uppercase">
                        {item.currency || 'CUP'}
                      </span>
                    </div>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
});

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
