import React, { useState } from 'react';
import {
  Phone,
  Copy,
  Check,
  X,
  Clock,
  MessageSquare,
  Plus,
  Minus,
  Trash2,
  ArrowLeft,
  ClipboardCheck,
  UserCheck,
  Truck,
  ShoppingBag,
  MapPin,
  User,
} from 'lucide-react';
import {
  FALLBACK_DELIVERY_SCHEDULE,
  FALLBACK_SITE_SETTINGS,
  OrderItem,
  ScheduleInfo,
  SiteSettingsData,
} from '../data/menuData';

export type OrderStep = 'build' | 'review' | 'counter' | 'delivery' | 'whatsapp-form';

interface OrderModalProps {
  isOpen: boolean;
  mode?: 'menu' | 'daily-offer';
  step: OrderStep;
  orderItems: OrderItem[];
  siteSettings?: SiteSettingsData | null;
  deliverySchedule?: ScheduleInfo | null;
  onChangeStep: (step: OrderStep) => void;
  onUpdateQuantity: (itemId: string, delta: number) => void;
  onRemoveItem: (itemId: string) => void;
  onClearOrder: () => void;
  onClose: () => void;
}

export const OrderModal: React.FC<OrderModalProps> = ({
  isOpen,
  mode = 'menu',
  step,
  orderItems,
  siteSettings,
  deliverySchedule,
  onChangeStep,
  onUpdateQuantity,
  onRemoveItem,
  onClearOrder,
  onClose,
}) => {
  const isDailyOfferMode = mode === 'daily-offer';
  const [copied, setCopied] = useState(false);
  const [customerName, setCustomerName] = useState('');
  const [address, setAddress] = useState('');
  const [deliveryTime, setDeliveryTime] = useState('');
  const [formError, setFormError] = useState('');

  const effectiveSettings = siteSettings ?? FALLBACK_SITE_SETTINGS;
  const brandName = effectiveSettings.businessName;
  const brandLogo = effectiveSettings.brandAssets.logo;
  const defaultCurrency = effectiveSettings.currency || 'CUP';
  const phoneNumber = effectiveSettings.orderPhone;
  const whatsappTarget = (
    effectiveSettings.whatsappNumber ||
    `${effectiveSettings.whatsappCountryCode}${phoneNumber}`
  ).replace(/\D/g, '');
  const hasActiveDeliverySchedule = Boolean(deliverySchedule && deliverySchedule.isActive);
  const effectiveSchedule = deliverySchedule ?? {
    ...FALLBACK_DELIVERY_SCHEDULE,
    isActive: false,
    slots: [],
    quickPresets: [],
  };
  const deliveryTimeSlots = effectiveSchedule.slots;
  const quickTimes = effectiveSchedule.quickPresets;
  const asapLabel = effectiveSchedule.asapLabel || 'Lo antes posible';
  const openDisplay = effectiveSchedule.openTimeDisplay;
  const closeDisplay = effectiveSchedule.closeTimeDisplay;

  if (!isOpen) return null;

  const totalCount = orderItems.reduce((sum, entry) => sum + entry.quantity, 0);
  const totalAmount = orderItems.reduce(
    (sum, entry) => sum + entry.item.price * entry.quantity,
    0
  );

  const handleCopy = () => {
    navigator.clipboard.writeText(phoneNumber);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const trimmedName = customerName.trim();
  const trimmedAddress = address.trim();
  const trimmedTime = deliveryTime.trim();
  const isDeliveryTimeAllowed = hasActiveDeliverySchedule
    ? (effectiveSchedule.allowAsapOption && trimmedTime === asapLabel) ||
      deliveryTimeSlots.includes(trimmedTime)
    : true;
  const isWhatsAppFormValid =
    trimmedName.length > 0 && trimmedAddress.length > 0 && isDeliveryTimeAllowed;

  const buildWhatsAppMessage = () => {
    const lines: string[] = [
      `Hola ${brandName}, solicito un domicilio con los siguientes datos:`,
      '',
      `Cliente: ${trimmedName}`,
      `Dirección: ${trimmedAddress}`,
    ];
    if (trimmedTime) {
      lines.push(`Hora deseada: ${trimmedTime}`);
    }

    if (orderItems.length > 0) {
      lines.push('', 'Pedido:');
      orderItems.forEach(({ item, quantity }) => {
        const subtotal = item.price * quantity;
        lines.push(
          `- ${quantity}x ${item.name} ($${item.price} c/u) = $${subtotal} ${item.currency || defaultCurrency}`
        );
      });
      lines.push('', `Total a pagar: $${totalAmount} ${defaultCurrency}`);
    }

    return lines.join('\n');
  };

  const whatsappUrl = `https://wa.me/${whatsappTarget}?text=${encodeURIComponent(
    buildWhatsAppMessage()
  )}`;

  const handleWhatsAppAcceptClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (!isWhatsAppFormValid) {
      e.preventDefault();
      setFormError(
        hasActiveDeliverySchedule
          ? `Por favor completa tu nombre, dirección y elige un horario de domicilio entre ${openDisplay} y ${closeDisplay}.`
          : 'Por favor completa tu nombre y dirección.'
      );
      return;
    }
    setFormError('');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/75 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="relative w-full sm:max-w-lg max-h-[90dvh] sm:max-h-[88dvh] flex flex-col overflow-hidden rounded-t-3xl sm:rounded-3xl bg-[#FAF7F2] text-[#1C1B19] border border-[#E7E1D8] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close button */}
        <button
          onClick={onClose}
          className="absolute top-3 right-3 z-20 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full text-white/80 hover:text-white hover:bg-white/15 transition-colors cursor-pointer"
          aria-label="Cerrar"
        >
          <X className="w-5 h-5" />
        </button>

        {/* STEP 1: BUILD ORDER */}
        {step === 'build' && (
          <>
            <div className="px-5 sm:px-6 pt-6 pb-4 bg-[#1C1B19] text-white border-b border-white/10 pr-14">
              <p className="text-[11px] uppercase tracking-[0.2em] text-[#F5B324] font-bold">
                {brandName}
              </p>
              <h3 className="font-serif text-2xl font-bold text-white mt-0.5 flex items-center gap-2">
                <ShoppingBag className="w-5 h-5 text-[#F5B324]" />
                <span>{isDailyOfferMode ? 'La oferta del día' : 'Tu Pedido'}</span>
              </h3>
              <p className="text-xs text-[#D6CFC7] mt-1">
                {isDailyOfferMode
                  ? 'Elige la cantidad que deseas pedir a domicilio y revisa tu solicitud.'
                  : 'Ajusta las cantidades o sigue tocando productos de la carta para agregarlos.'}
              </p>
            </div>

            <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-4 space-y-3">
              {orderItems.length === 0 ? (
                <div className="py-10 text-center space-y-3">
                  <p className="text-sm text-[#575049]">
                    Todavía no has agregado productos a tu pedido.
                  </p>
                  <button
                    onClick={onClose}
                    className="px-6 py-2.5 rounded-full text-xs font-bold uppercase tracking-wider text-white bg-[#C83223] hover:bg-[#B2281A] transition-colors cursor-pointer"
                  >
                    Explorar la carta
                  </button>
                </div>
              ) : (
                orderItems.map(({ item, quantity }) => (
                  <div
                    key={item.id}
                    className="flex items-center gap-3 p-3 rounded-2xl bg-white border border-[#E7E1D8] shadow-sm"
                  >
                    <img
                      src={item.imageSmall}
                      width={320}
                      height={Math.round((320 * item.imageHeight) / item.imageWidth)}
                      decoding="async"
                      alt={item.name}
                      className="w-16 h-16 rounded-xl object-cover border border-[#E7E1D8] shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <h4 className="font-serif text-sm sm:text-base font-bold text-[#1C1B19] leading-tight line-clamp-2">
                        {item.name}
                      </h4>
                      <p className="text-xs text-[#575049] mt-1 tabular-nums">
                        ${item.price} CUP c/u ·{' '}
                        <span className="text-[#C83223] font-bold">
                          ${item.price * quantity} CUP
                        </span>
                      </p>

                      <div className="flex items-center justify-between mt-2.5">
                        <div className="inline-flex items-center gap-1 bg-[#FAF7F2] border border-[#E7E1D8] rounded-xl p-1">
                          <button
                            onClick={() => onUpdateQuantity(item.id, -1)}
                            disabled={isDailyOfferMode && quantity <= 1}
                            className="w-9 h-9 sm:w-8 sm:h-8 flex items-center justify-center rounded-lg text-[#1C1B19] hover:bg-[#E7E1D8]/60 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
                            aria-label={`Quitar una unidad de ${item.name}`}
                          >
                            <Minus className="w-4 h-4" />
                          </button>
                          <span className="w-7 text-center text-sm sm:text-xs font-bold text-[#1C1B19] tabular-nums">
                            {quantity}
                          </span>
                          <button
                            onClick={() => onUpdateQuantity(item.id, 1)}
                            className="w-9 h-9 sm:w-8 sm:h-8 flex items-center justify-center rounded-lg text-[#1C1B19] hover:bg-[#E7E1D8]/60 transition-colors cursor-pointer"
                            aria-label={`Agregar una unidad de ${item.name}`}
                          >
                            <Plus className="w-4 h-4" />
                          </button>
                        </div>

                        {!isDailyOfferMode && (
                          <button
                            onClick={() => onRemoveItem(item.id)}
                            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-[#78716C] hover:text-[#C83223] hover:bg-[#FDF1EE] transition-colors cursor-pointer"
                            aria-label={`Eliminar ${item.name} del pedido`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>

            {orderItems.length > 0 && (
              <div className="p-5 sm:p-6 border-t border-[#E7E1D8] bg-white space-y-3">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-[#575049]">
                    Total ({totalCount} {totalCount === 1 ? 'producto' : 'productos'})
                  </span>
                  <span className="font-serif text-2xl font-bold text-[#1C1B19] tabular-nums">
                    ${totalAmount} CUP
                  </span>
                </div>

                {isDailyOfferMode ? (
                  <button
                    onClick={() => onChangeStep('review')}
                    className="w-full flex items-center justify-center gap-2 py-3.5 px-5 rounded-full text-xs sm:text-sm font-bold uppercase tracking-wider text-white bg-[#D93829] hover:bg-[#BF2B1D] active:scale-[0.98] transition-all shadow-md cursor-pointer"
                  >
                    <ClipboardCheck className="w-4 h-4" />
                    <span>Revisar</span>
                  </button>
                ) : (
                  <div className="flex flex-col-reverse sm:flex-row gap-2.5">
                    <button
                      onClick={onClose}
                      className="flex-1 py-3.5 px-4 rounded-full text-xs sm:text-sm font-semibold text-[#1C1B19] bg-[#F4EFEA] hover:bg-[#EAE2D9] border border-[#E7E1D8] transition-colors cursor-pointer"
                    >
                      + Seguir agregando
                    </button>
                    <button
                      onClick={() => onChangeStep('review')}
                      className="flex-1 flex items-center justify-center gap-2 py-3.5 px-5 rounded-full text-xs sm:text-sm font-bold uppercase tracking-wider text-white bg-[#D93829] hover:bg-[#BF2B1D] active:scale-[0.98] transition-all shadow-md cursor-pointer"
                    >
                      <ClipboardCheck className="w-4 h-4" />
                      <span>Revisar</span>
                    </button>
                  </div>
                )}
              </div>
            )}
          </>
        )}

        {/* STEP 2: REVIEW ORDER */}
        {step === 'review' && (
          <>
            <div className="px-5 sm:px-6 pt-5 pb-4 bg-[#1C1B19] text-white border-b border-white/10 pr-14">
              <button
                onClick={() => onChangeStep('build')}
                className="inline-flex items-center gap-1.5 py-1.5 pr-2 -ml-1 text-xs font-semibold text-[#F5B324] hover:text-white mb-1 transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Editar cantidades</span>
              </button>
              <h3 className="font-serif text-xl sm:text-2xl font-bold text-white">
                Revisión de tu pedido
              </h3>
              <p className="text-xs text-[#D6CFC7] mt-0.5">
                {isDailyOfferMode
                  ? 'Verifica tu solicitud de la oferta del día antes de pedir el domicilio.'
                  : 'Verifica cada producto y elige cómo deseas continuar.'}
              </p>
            </div>

            <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-4 space-y-3.5">
              {orderItems.map(({ item, quantity }) => (
                <div
                  key={item.id}
                  className="rounded-2xl p-3 sm:p-3.5 bg-white border border-[#E7E1D8] shadow-sm flex gap-3 sm:gap-3.5 items-start"
                >
                  <img
                    src={item.imageSmall}
                    width={320}
                    height={Math.round((320 * item.imageHeight) / item.imageWidth)}
                    decoding="async"
                    alt={item.name}
                    className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl object-cover border border-[#E7E1D8] shrink-0"
                  />
                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[#78716C]">
                        {item.categoryLabel}
                      </span>
                      <span className="text-xs font-bold text-[#C83223] tabular-nums">
                        ×{quantity}
                      </span>
                    </div>
                    <h4 className="font-serif text-base font-bold text-[#1C1B19] leading-snug">
                      {item.name}
                    </h4>
                    <p className="text-xs text-[#575049] leading-relaxed">{item.description}</p>
                    <div className="pt-1 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs">
                      <span className="text-[#78716C] tabular-nums">${item.price} CUP c/u</span>
                      <span className="font-bold text-[#1C1B19] tabular-nums">
                        Subtotal: ${item.price * quantity} CUP
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="p-5 sm:p-6 border-t border-[#E7E1D8] bg-white space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm text-[#575049]">
                  Total ({totalCount} {totalCount === 1 ? 'producto' : 'productos'})
                </span>
                <span className="font-serif text-2xl font-bold text-[#1C1B19] tabular-nums">
                  ${totalAmount} CUP
                </span>
              </div>

              {isDailyOfferMode ? (
                <div className="flex flex-col gap-2.5">
                  <button
                    onClick={() => onChangeStep('delivery')}
                    className="w-full flex items-center justify-center gap-2 py-3.5 px-4 rounded-full text-xs sm:text-sm font-bold uppercase tracking-wider text-white bg-[#D93829] hover:bg-[#BF2B1D] active:scale-[0.98] transition-all shadow-md cursor-pointer"
                  >
                    <Truck className="w-4 h-4" />
                    <span>Solicitar domicilio</span>
                  </button>
                  <button
                    onClick={() => {
                      onClearOrder();
                      onClose();
                    }}
                    className="w-full py-3 px-4 rounded-full text-xs sm:text-sm font-semibold text-[#1C1B19] bg-[#F4EFEA] hover:bg-[#EAE2D9] border border-[#E7E1D8] transition-colors cursor-pointer"
                  >
                    Cancelar
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    onClick={() => onChangeStep('counter')}
                    className="flex items-center justify-center gap-2 py-3.5 px-4 rounded-full text-xs sm:text-sm font-bold text-[#1A140E] bg-[#EB8C00] hover:bg-[#D98000] transition-all cursor-pointer"
                  >
                    <UserCheck className="w-4 h-4" />
                    <span>Presentar al dependiente</span>
                  </button>
                  <button
                    onClick={() => onChangeStep('delivery')}
                    className="flex items-center justify-center gap-2 py-3.5 px-4 rounded-full text-xs sm:text-sm font-bold text-white bg-[#D93829] hover:bg-[#BF2B1D] active:scale-[0.98] transition-all shadow-md cursor-pointer"
                  >
                    <Truck className="w-4 h-4" />
                    <span>Solicitar domicilio</span>
                  </button>
                </div>
              )}
            </div>
          </>
        )}

        {/* STEP 3A: PRESENTAR AL DEPENDIENTE */}
        {step === 'counter' && (
          <>
            <div className="px-5 sm:px-6 pt-5 pb-4 bg-[#1C1B19] text-white border-b border-white/10 pr-14">
              <button
                onClick={() => onChangeStep('review')}
                className="inline-flex items-center gap-1.5 py-1.5 pr-2 -ml-1 text-xs font-semibold text-[#F5B324] hover:text-white mb-1 transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Volver a revisión</span>
              </button>
              <p className="text-[11px] uppercase tracking-[0.2em] text-[#F5B324] font-bold">
                {brandName}
              </p>
              <h3 className="font-serif text-xl sm:text-2xl font-bold text-white mt-0.5">
                Mi Pedido
              </h3>
            </div>

            <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-4 space-y-3">
              {orderItems.map(({ item, quantity }, index) => (
                <div
                  key={item.id}
                  className="flex items-center gap-2.5 sm:gap-3.5 p-3 sm:p-3.5 rounded-2xl bg-white border border-[#E7E1D8] shadow-sm"
                >
                  <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-[#C83223] text-white font-extrabold text-base sm:text-lg flex items-center justify-center shrink-0 tabular-nums">
                    {quantity}×
                  </div>
                  <img
                    src={item.imageSmall}
                    width={320}
                    height={Math.round((320 * item.imageHeight) / item.imageWidth)}
                    decoding="async"
                    alt={item.name}
                    className="w-12 h-12 sm:w-14 sm:h-14 rounded-xl object-cover border border-[#E7E1D8] shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <span className="text-[10px] uppercase tracking-wider text-[#78716C] font-semibold block truncate">
                      #{index + 1} · {item.categoryLabel}
                    </span>
                    <h4 className="font-serif text-sm sm:text-lg font-bold text-[#1C1B19] leading-tight">
                      {item.name}
                    </h4>
                    <p className="text-xs text-[#575049] tabular-nums mt-0.5">
                      ${item.price} CUP c/u →{' '}
                      <strong className="text-[#C83223]">${item.price * quantity} CUP</strong>
                    </p>
                  </div>
                </div>
              ))}
            </div>

            <div className="p-5 sm:p-6 border-t border-[#E7E1D8] bg-white space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-medium text-[#575049]">
                  Total ({totalCount} {totalCount === 1 ? 'producto' : 'productos'})
                </span>
                <span className="font-serif text-2xl sm:text-3xl font-bold text-[#1C1B19] tabular-nums">
                  ${totalAmount} CUP
                </span>
              </div>
              <div className="flex flex-col-reverse sm:flex-row gap-2.5">
                <button
                  onClick={onClose}
                  className="flex-1 py-3.5 px-4 rounded-full text-xs sm:text-sm font-semibold text-[#1C1B19] bg-[#F4EFEA] hover:bg-[#EAE2D9] border border-[#E7E1D8] transition-colors cursor-pointer"
                >
                  Cerrar
                </button>
                <button
                  onClick={() => {
                    onClearOrder();
                    onClose();
                  }}
                  className="flex-1 py-3.5 px-4 rounded-full text-xs sm:text-sm font-bold text-white bg-[#C83223] hover:bg-[#B2281A] transition-colors cursor-pointer"
                >
                  Pedido entregado / Limpiar
                </button>
              </div>
            </div>
          </>
        )}

        {/* STEP 3B: SOLICITAR DOMICILIO */}
        {step === 'delivery' && (
          <div className="flex flex-col overflow-y-auto">
            <div className="px-5 sm:px-6 pt-6 pb-5 bg-[#1C1B19] text-white text-center">
              {orderItems.length > 0 && (
                <div className="text-left mb-3 pr-10">
                  <button
                    onClick={() => onChangeStep('review')}
                    className="inline-flex items-center gap-1.5 py-1.5 pr-2 -ml-1 text-xs font-semibold text-[#F5B324] hover:text-white transition-colors cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Volver a revisión</span>
                  </button>
                </div>
              )}

              <div className="w-24 h-24 mx-auto mb-3">
                <img
                  src={brandLogo}
                  width={1600}
                  height={1600}
                  decoding="async"
                  alt={`Logo ${brandName}`}
                  className="w-full h-full aspect-square object-contain"
                />
              </div>

              <p className="text-[11px] uppercase tracking-[0.2em] text-[#F5B324] font-bold mb-1">
                {brandName}
              </p>
              <h3 className="font-serif text-xl sm:text-2xl font-bold text-white">
                Solicitar domicilio
              </h3>
            </div>

            <div className="p-5 sm:p-6 text-center space-y-5">
              {orderItems.length > 0 ? (
                <div className="px-4 py-2.5 rounded-xl bg-white border border-[#E7E1D8] text-xs text-[#1C1B19] inline-flex items-center gap-2 shadow-sm">
                  <ShoppingBag className="w-3.5 h-3.5 text-[#C83223] shrink-0" />
                  <span className="tabular-nums">
                    Pedido listo: <strong>{totalCount}</strong>{' '}
                    {totalCount === 1 ? 'producto' : 'productos'} ·{' '}
                    <strong className="text-[#C83223]">${totalAmount} CUP</strong>
                  </span>
                </div>
              ) : (
                <p className="text-sm text-[#575049]">
                  Atención rápida y directa para comer en el local o recibir tu pedido caliente en {effectiveSettings.city}.
                </p>
              )}

              {/* Main Phone Display */}
              <div className="bg-white border border-[#E7E1D8] rounded-2xl p-4 flex items-center justify-between gap-3 shadow-sm">
                <div className="text-left min-w-0">
                  <span className="text-[11px] uppercase tracking-wider text-[#78716C] font-semibold">
                    Teléfono de pedidos
                  </span>
                  <div className="font-mono text-xl sm:text-2xl font-bold text-[#1C1B19] tracking-wider tabular-nums">
                    {phoneNumber}
                  </div>
                </div>
                <button
                  onClick={handleCopy}
                  className="flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold rounded-full bg-[#FAF7F2] hover:bg-[#F0EAE1] text-[#1C1B19] border border-[#E7E1D8] transition-colors shrink-0 cursor-pointer"
                >
                  {copied ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                      <span className="text-emerald-700">¡Copiado!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copiar</span>
                    </>
                  )}
                </button>
              </div>

              {/* Action Buttons */}
              <div className="space-y-3">
                <a
                  href={`tel:${phoneNumber}`}
                  className="flex items-center justify-center gap-2.5 w-full py-3.5 px-6 rounded-full text-xs sm:text-sm font-bold uppercase tracking-wider text-white bg-[#D93829] hover:bg-[#BF2B1D] active:scale-[0.98] transition-all shadow-md"
                >
                  <Phone className="w-4 h-4" />
                  <span>Llamar al {phoneNumber}</span>
                </a>

                <button
                  onClick={() => {
                    setFormError('');
                    onChangeStep('whatsapp-form');
                  }}
                  className="flex items-center justify-center gap-2 w-full py-3.5 px-6 rounded-full text-xs sm:text-sm font-bold text-[#1A140E] bg-[#EB8C00] hover:bg-[#D98000] transition-all cursor-pointer"
                >
                  <MessageSquare className="w-4 h-4" />
                  <span>Escribir por WhatsApp</span>
                </button>
              </div>

              {/* Delivery advisory */}
              {hasActiveDeliverySchedule && (
                <div className="pt-4 border-t border-[#E7E1D8] flex items-center justify-center gap-2 text-xs text-[#575049]">
                  <Clock className="w-3.5 h-3.5 text-[#C83223]" />
                  <span className="tabular-nums">
                    Domicilio en {effectiveSettings.city} de{' '}
                    <strong className="text-[#1C1B19]">
                      {openDisplay} a {closeDisplay}
                    </strong>
                  </span>
                </div>
              )}
            </div>
          </div>
        )}

        {/* STEP 4: PRE-WHATSAPP FORM */}
        {step === 'whatsapp-form' && (
          <div className="flex-1 min-h-0 flex flex-col">
            <div className="px-5 sm:px-6 pt-5 pb-4 bg-[#1C1B19] text-white border-b border-white/10 pr-14">
              <button
                onClick={() => onChangeStep('delivery')}
                className="inline-flex items-center gap-1.5 py-1.5 pr-2 -ml-1 text-xs font-semibold text-[#F5B324] hover:text-white mb-1 transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Volver</span>
              </button>
              <h3 className="font-serif text-xl sm:text-2xl font-bold text-white">
                Datos para WhatsApp
              </h3>
              <p className="text-xs text-[#D6CFC7] mt-0.5">
                Completa estos datos para abrir WhatsApp con tu solicitud lista.
              </p>
            </div>

            <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-4 space-y-4 text-left">
              {orderItems.length > 0 && (
                <div className="p-3 rounded-xl bg-white border border-[#E7E1D8] text-xs text-[#1C1B19] flex items-center justify-between gap-2">
                  <span>
                    Se incluirán <strong>{totalCount}</strong>{' '}
                    {totalCount === 1 ? 'producto' : 'productos'} en el mensaje
                  </span>
                  <strong className="text-[#C83223] tabular-nums shrink-0">${totalAmount} CUP</strong>
                </div>
              )}

              <div className="space-y-1.5">
                <label
                  htmlFor="wa-customer-name"
                  className="flex items-center gap-1.5 text-xs font-semibold text-[#1C1B19]"
                >
                  <User className="w-3.5 h-3.5 text-[#C83223]" />
                  <span>Nombre del cliente</span>
                </label>
                <input
                  id="wa-customer-name"
                  type="text"
                  autoComplete="name"
                  value={customerName}
                  onChange={(e) => {
                    setCustomerName(e.target.value);
                    if (formError) setFormError('');
                  }}
                  placeholder="¿A nombre de quién va el domicilio?"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#E7E1D8] focus:border-[#C83223] focus:outline-none text-base sm:text-sm text-[#1C1B19] placeholder:text-[#8A8178]"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="wa-address"
                  className="flex items-center gap-1.5 text-xs font-semibold text-[#1C1B19]"
                >
                  <MapPin className="w-3.5 h-3.5 text-[#C83223]" />
                  <span>Dirección de entrega</span>
                </label>
                <textarea
                  id="wa-address"
                  rows={2}
                  autoComplete="street-address"
                  value={address}
                  onChange={(e) => {
                    setAddress(e.target.value);
                    if (formError) setFormError('');
                  }}
                  placeholder={`Calle, número, entre calles y reparto en ${effectiveSettings.city}`}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#E7E1D8] focus:border-[#C83223] focus:outline-none text-base sm:text-sm text-[#1C1B19] placeholder:text-[#8A8178] resize-none"
                />
              </div>

              {hasActiveDeliverySchedule ? (
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="wa-time"
                      className="flex items-center gap-1.5 text-xs font-semibold text-[#1C1B19]"
                    >
                      <Clock className="w-3.5 h-3.5 text-[#C83223]" />
                      <span>Hora para el domicilio</span>
                    </label>
                    <span className="text-[11px] font-semibold text-[#78716C] tabular-nums">
                      {openDisplay} – {closeDisplay}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {quickTimes.map((preset) => (
                      <button
                        type="button"
                        key={preset}
                        onClick={() => {
                          setDeliveryTime(preset);
                          if (formError) setFormError('');
                        }}
                        className={`px-3 py-2 sm:py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                          deliveryTime === preset
                            ? 'bg-[#C83223] text-white border-[#B2281A]'
                            : 'bg-white text-[#575049] border-[#E7E1D8] hover:border-[#C83223]/50'
                        }`}
                      >
                        {preset}
                      </button>
                    ))}
                  </div>
                  <select
                    id="wa-time"
                    value={deliveryTime}
                    onChange={(e) => {
                      setDeliveryTime(e.target.value);
                      if (formError) setFormError('');
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#E7E1D8] focus:border-[#C83223] focus:outline-none text-base sm:text-sm text-[#1C1B19] cursor-pointer"
                  >
                    <option value="">
                      Selecciona un horario ({openDisplay} – {closeDisplay})
                    </option>
                    {effectiveSchedule.allowAsapOption && (
                      <option value={asapLabel}>
                        {asapLabel} (dentro de {openDisplay} – {closeDisplay})
                      </option>
                    )}
                    {deliveryTimeSlots.map((slot) => (
                      <option key={slot} value={slot}>
                        {slot}
                      </option>
                    ))}
                  </select>
                  <p className="text-[11px] text-[#78716C] tabular-nums">
                    Horario establecido para domicilios: de {openDisplay} a {closeDisplay}.
                  </p>
                </div>
              ) : (
                <div className="p-3 rounded-xl bg-white border border-[#E7E1D8] text-xs text-[#575049] flex items-center gap-2">
                  <Clock className="w-3.5 h-3.5 text-[#C83223] shrink-0" />
                  <span>El horario de domicilio no está configurado actualmente; coordinaremos la hora por WhatsApp.</span>
                </div>
              )}

              {formError && (
                <p className="text-xs font-semibold text-[#991B1B] bg-[#FEE2E2] border border-[#FCA5A5] rounded-xl px-3 py-2">
                  {formError}
                </p>
              )}
            </div>

            <div className="p-5 sm:p-6 border-t border-[#E7E1D8] bg-white flex gap-2.5">
              <button
                type="button"
                onClick={() => onChangeStep('delivery')}
                className="flex-1 py-3.5 px-4 rounded-full text-xs sm:text-sm font-semibold text-[#1C1B19] bg-[#F4EFEA] hover:bg-[#EAE2D9] border border-[#E7E1D8] transition-colors cursor-pointer"
              >
                Cancelar
              </button>
              <a
                href={isWhatsAppFormValid ? whatsappUrl : '#'}
                target={isWhatsAppFormValid ? '_blank' : undefined}
                rel={isWhatsAppFormValid ? 'noopener noreferrer' : undefined}
                onClick={handleWhatsAppAcceptClick}
                className="flex-1 flex items-center justify-center gap-2 py-3.5 px-5 rounded-full text-xs sm:text-sm font-bold uppercase tracking-wider text-white bg-[#D93829] hover:bg-[#BF2B1D] active:scale-[0.98] transition-all shadow-md"
              >
                <MessageSquare className="w-4 h-4" />
                <span>Aceptar</span>
              </a>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
