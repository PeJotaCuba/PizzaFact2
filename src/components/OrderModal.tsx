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
  siteSettings?: SiteSettingsData;
  deliverySchedule?: ScheduleInfo;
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
  const effectiveSchedule = deliverySchedule ?? FALLBACK_DELIVERY_SCHEDULE;
  const phoneNumber = effectiveSettings.orderPhone;
  const whatsappCountryCode = effectiveSettings.whatsappCountryCode;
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
  const isDeliveryTimeAllowed =
    (effectiveSchedule.allowAsapOption && trimmedTime === asapLabel) ||
    deliveryTimeSlots.includes(trimmedTime);
  const isWhatsAppFormValid =
    trimmedName.length > 0 && trimmedAddress.length > 0 && isDeliveryTimeAllowed;

  const buildWhatsAppMessage = () => {
    const lines: string[] = [
      'Hola Coffee Bar Romeo y Julieta, solicito un domicilio con los siguientes datos:',
      '',
      `Cliente: ${trimmedName}`,
      `Dirección: ${trimmedAddress}`,
      `Hora deseada: ${trimmedTime}`,
    ];

    if (orderItems.length > 0) {
      lines.push('', 'Pedido:');
      orderItems.forEach(({ item, quantity }) => {
        const subtotal = item.price * quantity;
        lines.push(`- ${quantity}x ${item.name} ($${item.price} c/u) = $${subtotal} CUP`);
      });
      lines.push('', `Total a pagar: $${totalAmount} CUP`);
    }

    return lines.join('\n');
  };

  const whatsappUrl = `https://wa.me/${whatsappCountryCode}${phoneNumber}?text=${encodeURIComponent(
    buildWhatsAppMessage()
  )}`;

  const handleWhatsAppAcceptClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (!isWhatsAppFormValid) {
      e.preventDefault();
      setFormError(
        `Por favor completa tu nombre, dirección y elige un horario de domicilio entre ${openDisplay} y ${closeDisplay}.`
      );
      return;
    }
    setFormError('');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/80 backdrop-blur-md"
      onClick={onClose}
    >
      <div
        className="relative w-full sm:max-w-lg max-h-[90dvh] sm:max-h-[88dvh] flex flex-col overflow-hidden rounded-t-3xl sm:rounded-3xl bg-gradient-to-b from-[#1E1108] to-[#0D0704] border border-[#D4A359]/40 shadow-2xl shadow-black/90"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Glow corner */}
        <div className="absolute -top-12 -right-12 w-32 h-32 rounded-full bg-[#E5B869]/15 blur-2xl pointer-events-none" />

        {/* Close button */}
        <button
          onClick={onClose}
          className="absolute top-3 right-3 z-20 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full text-[#D4A359]/80 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          aria-label="Cerrar"
        >
          <X className="w-5 h-5" />
        </button>

        {/* STEP 1: BUILD ORDER ("Tu Pedido") */}
        {step === 'build' && (
          <>
            <div className="px-5 sm:px-6 pt-6 pb-4 border-b border-[#D4A359]/20 pr-14">
              <p className="text-[11px] uppercase tracking-[0.2em] text-[#D4A359] font-semibold">
                Coffee-Bar Romeo y Julieta
              </p>
              <h3 className="font-serif text-2xl font-bold text-white mt-0.5 flex items-center gap-2">
                <ShoppingBag className="w-5 h-5 text-[#E5B869]" />
                <span>{isDailyOfferMode ? 'La oferta del día' : 'Tu Pedido'}</span>
              </h3>
              <p className="text-xs text-[#C8B29E] mt-1">
                {isDailyOfferMode
                  ? 'Elige la cantidad que deseas pedir a domicilio y revisa tu solicitud.'
                  : 'Ajusta las cantidades o sigue tocando productos de la carta para agregarlos.'}
              </p>
            </div>

            <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-4 space-y-3">
              {orderItems.length === 0 ? (
                <div className="py-10 text-center space-y-3">
                  <p className="text-sm text-[#D5C2B1]">
                    Todavía no has agregado productos a tu pedido.
                  </p>
                  <button
                    onClick={onClose}
                    className="px-5 py-2.5 rounded-xl text-xs font-semibold text-[#1A0D04] bg-[#E5B869] hover:bg-[#F7D99A] transition-colors cursor-pointer"
                  >
                    Explorar la carta
                  </button>
                </div>
              ) : (
                orderItems.map(({ item, quantity }) => (
                  <div
                    key={item.id}
                    className="flex items-center gap-3 p-3 rounded-2xl bg-[#140A05]/90 border border-[#D4A359]/25"
                  >
                    <img
                      src={item.imageSmall}
                      width={320}
                      height={Math.round((320 * item.imageHeight) / item.imageWidth)}
                      decoding="async"
                      alt={item.name}
                      className="w-16 h-16 rounded-xl object-cover border border-[#D4A359]/30 flex-shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <h4 className="font-serif text-sm sm:text-base font-bold text-white leading-tight line-clamp-2">
                        {item.name}
                      </h4>
                      <p className="text-xs text-[#C8B29E] mt-1 tabular-nums">
                        ${item.price} CUP c/u •{' '}
                        <span className="text-[#F7D99A] font-semibold">
                          ${item.price * quantity} CUP
                        </span>
                      </p>

                      <div className="flex items-center justify-between mt-2.5">
                        <div className="inline-flex items-center gap-1 bg-[#0C0603] border border-[#D4A359]/30 rounded-xl p-1">
                          <button
                            onClick={() => onUpdateQuantity(item.id, -1)}
                            disabled={isDailyOfferMode && quantity <= 1}
                            className="w-9 h-9 sm:w-8 sm:h-8 flex items-center justify-center rounded-lg text-[#EEDCC9] hover:bg-[#D4A359]/20 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
                            aria-label={`Quitar una unidad de ${item.name}`}
                          >
                            <Minus className="w-4 h-4" />
                          </button>
                          <span className="w-7 text-center text-sm sm:text-xs font-bold text-white tabular-nums">
                            {quantity}
                          </span>
                          <button
                            onClick={() => onUpdateQuantity(item.id, 1)}
                            className="w-9 h-9 sm:w-8 sm:h-8 flex items-center justify-center rounded-lg text-[#EEDCC9] hover:bg-[#D4A359]/20 transition-colors cursor-pointer"
                            aria-label={`Agregar una unidad de ${item.name}`}
                          >
                            <Plus className="w-4 h-4" />
                          </button>
                        </div>

                        {!isDailyOfferMode && (
                          <button
                            onClick={() => onRemoveItem(item.id)}
                            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-[#A8927F] hover:text-red-400 hover:bg-red-500/10 transition-colors cursor-pointer"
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
              <div className="p-5 sm:p-6 border-t border-[#D4A359]/20 bg-[#0D0704]/95 space-y-3">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-[#C8B29E]">
                    Total ({totalCount} {totalCount === 1 ? 'producto' : 'productos'})
                  </span>
                  <span className="font-serif text-2xl font-bold text-[#F7D99A] tabular-nums">
                    ${totalAmount} CUP
                  </span>
                </div>

                {isDailyOfferMode ? (
                  <button
                    onClick={() => onChangeStep('review')}
                    className="w-full flex items-center justify-center gap-2 py-3.5 px-5 rounded-xl text-xs sm:text-sm font-bold text-[#1A0D04] bg-gradient-to-r from-[#F7D99A] via-[#E5B869] to-[#C5913D] hover:brightness-110 active:scale-[0.98] transition-all shadow-lg shadow-[#D4A359]/20 cursor-pointer"
                  >
                    <ClipboardCheck className="w-4 h-4" />
                    <span>Revisar</span>
                  </button>
                ) : (
                  <div className="flex flex-col-reverse sm:flex-row gap-2.5">
                    <button
                      onClick={onClose}
                      className="flex-1 py-3.5 px-4 rounded-xl text-xs sm:text-sm font-medium text-[#EEDCC9] bg-[#1A0F08] hover:bg-[#28170D] border border-[#D4A359]/35 transition-colors cursor-pointer"
                    >
                      + Seguir agregando
                    </button>
                    <button
                      onClick={() => onChangeStep('review')}
                      className="flex-1 flex items-center justify-center gap-2 py-3.5 px-5 rounded-xl text-xs sm:text-sm font-bold text-[#1A0D04] bg-gradient-to-r from-[#F7D99A] via-[#E5B869] to-[#C5913D] hover:brightness-110 active:scale-[0.98] transition-all shadow-lg shadow-[#D4A359]/20 cursor-pointer"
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

        {/* STEP 2: REVIEW ORDER ("Revisar" with full product info + images + 2 options) */}
        {step === 'review' && (
          <>
            <div className="px-5 sm:px-6 pt-5 pb-4 border-b border-[#D4A359]/20 pr-14">
              <button
                onClick={() => onChangeStep('build')}
                className="inline-flex items-center gap-1.5 py-1.5 pr-2 -ml-1 text-xs font-medium text-[#D4A359] hover:text-white mb-1 transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Editar cantidades</span>
              </button>
              <h3 className="font-serif text-xl sm:text-2xl font-bold text-white">
                Revisión de tu pedido
              </h3>
              <p className="text-xs text-[#C8B29E] mt-0.5">
                {isDailyOfferMode
                  ? 'Verifica tu solicitud de la oferta del día antes de pedir el domicilio.'
                  : 'Verifica cada producto y elige cómo deseas continuar.'}
              </p>
            </div>

            <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-4 space-y-3.5">
              {orderItems.map(({ item, quantity }) => (
                <div
                  key={item.id}
                  className="rounded-2xl p-3 sm:p-3.5 bg-[#150B06] border border-[#D4A359]/30 flex gap-3 sm:gap-3.5 items-start"
                >
                  <img
                    src={item.imageSmall}
                    width={320}
                    height={Math.round((320 * item.imageHeight) / item.imageWidth)}
                    decoding="async"
                    alt={item.name}
                    className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl object-cover border border-[#D4A359]/35 flex-shrink-0"
                  />
                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[#D4A359]">
                        {item.categoryLabel}
                      </span>
                      <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-[#E5B869]/20 text-[#F7D99A] border border-[#D4A359]/40">
                        ×{quantity}
                      </span>
                    </div>
                    <h4 className="font-serif text-base font-bold text-white leading-snug">
                      {item.name}
                    </h4>
                    <p className="text-xs text-[#C8B29E] leading-relaxed">
                      {item.description}
                    </p>
                    <div className="pt-1 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs">
                      <span className="text-[#A8927F] tabular-nums">
                        ${item.price} CUP c/u
                      </span>
                      <span className="font-bold text-[#F7D99A] tabular-nums">
                        Subtotal: ${item.price * quantity} CUP
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="p-5 sm:p-6 border-t border-[#D4A359]/20 bg-[#0D0704]/95 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm text-[#C8B29E]">
                  Total ({totalCount} {totalCount === 1 ? 'producto' : 'productos'})
                </span>
                <span className="font-serif text-2xl font-bold text-[#F7D99A] tabular-nums">
                  ${totalAmount} CUP
                </span>
              </div>

              {isDailyOfferMode ? (
                <div className="flex flex-col gap-2.5">
                  <button
                    onClick={() => onChangeStep('delivery')}
                    className="w-full flex items-center justify-center gap-2 py-3.5 px-4 rounded-xl text-xs sm:text-sm font-bold text-[#1A0D04] bg-gradient-to-r from-[#F7D99A] via-[#E5B869] to-[#C5913D] hover:brightness-110 active:scale-[0.98] transition-all shadow-lg shadow-[#D4A359]/20 cursor-pointer"
                  >
                    <Truck className="w-4 h-4" />
                    <span>Solicitar domicilio</span>
                  </button>
                  <button
                    onClick={() => {
                      onClearOrder();
                      onClose();
                    }}
                    className="w-full py-3 px-4 rounded-xl text-xs sm:text-sm font-medium text-[#EEDCC9] bg-[#1A0F08] hover:bg-[#28170D] border border-[#D4A359]/35 transition-colors cursor-pointer"
                  >
                    Cancelar
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    onClick={() => onChangeStep('counter')}
                    className="flex items-center justify-center gap-2 py-3.5 px-4 rounded-xl text-xs sm:text-sm font-semibold text-[#F7D99A] bg-[#241309] hover:bg-[#331B0D] border border-[#D4A359]/45 transition-all cursor-pointer"
                  >
                    <UserCheck className="w-4 h-4" />
                    <span>Presentar al dependiente</span>
                  </button>
                  <button
                    onClick={() => onChangeStep('delivery')}
                    className="flex items-center justify-center gap-2 py-3.5 px-4 rounded-xl text-xs sm:text-sm font-bold text-[#1A0D04] bg-gradient-to-r from-[#F7D99A] via-[#E5B869] to-[#C5913D] hover:brightness-110 active:scale-[0.98] transition-all shadow-lg shadow-[#D4A359]/20 cursor-pointer"
                  >
                    <Truck className="w-4 h-4" />
                    <span>Solicitar domicilio</span>
                  </button>
                </div>
              )}
            </div>
          </>
        )}

        {/* STEP 3A: PRESENTAR AL DEPENDIENTE (High-contrast clear screen) */}
        {step === 'counter' && (
          <>
            <div className="px-5 sm:px-6 pt-5 pb-4 border-b border-[#D4A359]/25 pr-14 bg-[#160B05]">
              <button
                onClick={() => onChangeStep('review')}
                className="inline-flex items-center gap-1.5 py-1.5 pr-2 -ml-1 text-xs font-medium text-[#D4A359] hover:text-white mb-1 transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Volver a revisión</span>
              </button>
              <p className="text-[11px] uppercase tracking-[0.2em] text-[#D4A359] font-bold">
                Coffee-Bar Romeo y Julieta
              </p>
              <h3 className="font-serif text-xl sm:text-2xl font-bold text-white mt-0.5">
                Mi Pedido
              </h3>
            </div>

            <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-4 space-y-3">
              {orderItems.map(({ item, quantity }, index) => (
                <div
                  key={item.id}
                  className="flex items-center gap-2.5 sm:gap-3.5 p-3 sm:p-3.5 rounded-2xl bg-[#1A0E07] border border-[#E5B869]/35"
                >
                  <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-gradient-to-br from-[#F7D99A] to-[#C5913D] text-[#1A0D04] font-extrabold text-base sm:text-lg flex items-center justify-center flex-shrink-0 shadow">
                    {quantity}×
                  </div>
                  <img
                    src={item.imageSmall}
                    width={320}
                    height={Math.round((320 * item.imageHeight) / item.imageWidth)}
                    decoding="async"
                    alt={item.name}
                    className="w-12 h-12 sm:w-14 sm:h-14 rounded-xl object-cover border border-[#D4A359]/30 flex-shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <span className="text-[10px] uppercase tracking-wider text-[#D4A359] font-semibold block truncate">
                      #{index + 1} • {item.categoryLabel}
                    </span>
                    <h4 className="font-serif text-sm sm:text-lg font-bold text-white leading-tight">
                      {item.name}
                    </h4>
                    <p className="text-xs text-[#C8B29E] tabular-nums mt-0.5">
                      ${item.price} CUP c/u →{' '}
                      <strong className="text-[#F7D99A]">${item.price * quantity} CUP</strong>
                    </p>
                  </div>
                </div>
              ))}
            </div>

            <div className="p-5 sm:p-6 border-t border-[#D4A359]/25 bg-[#120804] space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-medium text-[#D5C2B1]">
                  Total ({totalCount} {totalCount === 1 ? 'producto' : 'productos'})
                </span>
                <span className="font-serif text-2xl sm:text-3xl font-bold text-[#F7D99A] tabular-nums">
                  ${totalAmount} CUP
                </span>
              </div>
              <div className="flex flex-col-reverse sm:flex-row gap-2.5">
                <button
                  onClick={onClose}
                  className="flex-1 py-3.5 px-4 rounded-xl text-xs sm:text-sm font-medium text-[#EEDCC9] bg-[#1A0F08] hover:bg-[#28170D] border border-[#D4A359]/35 transition-colors cursor-pointer"
                >
                  Cerrar
                </button>
                <button
                  onClick={() => {
                    onClearOrder();
                    onClose();
                  }}
                  className="flex-1 py-3.5 px-4 rounded-xl text-xs sm:text-sm font-bold text-[#1A0D04] bg-[#E5B869] hover:bg-[#F7D99A] transition-colors cursor-pointer"
                >
                  Pedido entregado / Limpiar
                </button>
              </div>
            </div>
          </>
        )}

        {/* STEP 3B: SOLICITAR DOMICILIO (Copy phone, Call, or WhatsApp -> opens pre-WhatsApp form) */}
        {step === 'delivery' && (
          <div className="p-5 sm:p-6 text-center overflow-y-auto">
            {orderItems.length > 0 && (
              <div className="text-left mb-3 pr-10">
                <button
                  onClick={() => onChangeStep('review')}
                  className="inline-flex items-center gap-1.5 py-1.5 pr-2 -ml-1 text-xs font-medium text-[#D4A359] hover:text-white transition-colors cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Volver a revisión</span>
                </button>
              </div>
            )}

            {/* Official Scalloped Plaque Logo */}
            <div className="relative w-28 sm:w-32 aspect-[1080/758] mx-auto mb-3 drop-shadow-[0_8px_18px_rgba(212,163,89,0.28)]">
              <img
                src={effectiveSettings.brandAssets.logo}
                width={360}
                height={253}
                decoding="async"
                alt="Logo Coffee Bar Romeo y Julieta"
                className="w-full h-full object-contain logo-plaque-mask"
              />
            </div>

            <p className="text-xs uppercase tracking-[0.2em] text-[#D4A359] font-medium mb-1">
              COFFEE-BAR ROMEO Y JULIETA
            </p>
            <h3 className="font-serif text-xl sm:text-2xl font-bold text-white mb-2">
              Solicitar domicilio
            </h3>

            {orderItems.length > 0 ? (
              <div className="mb-5 px-4 py-2.5 rounded-xl bg-[#140A05] border border-[#D4A359]/30 text-xs text-[#EEDCC9] inline-flex items-center gap-2">
                <ShoppingBag className="w-3.5 h-3.5 text-[#E5B869] flex-shrink-0" />
                <span>
                  Pedido listo: <strong>{totalCount}</strong>{' '}
                  {totalCount === 1 ? 'producto' : 'productos'} •{' '}
                  <strong className="text-[#F7D99A]">${totalAmount} CUP</strong>
                </span>
              </div>
            ) : (
              <p className="text-sm text-[#D5C2B1] mb-5">
                Atención rápida y directa para comer en el local o recibir tu pedido caliente en Bayamo.
              </p>
            )}

            {/* Main Phone Display */}
            <div className="bg-[#120804] border border-[#D4A359]/30 rounded-2xl p-4 mb-5 flex items-center justify-between gap-3">
              <div className="text-left min-w-0">
                <span className="text-[11px] uppercase tracking-wider text-[#A8927F]">
                  Teléfono de pedidos
                </span>
                <div className="font-mono text-xl sm:text-2xl font-bold text-[#F7D99A] tracking-wider">
                  {phoneNumber}
                </div>
              </div>
              <button
                onClick={handleCopy}
                className="flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-medium rounded-xl bg-[#E5B869]/15 hover:bg-[#E5B869]/25 text-[#F7D99A] border border-[#E5B869]/30 transition-colors flex-shrink-0 cursor-pointer"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                    <span className="text-emerald-400">¡Copiado!</span>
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
                className="flex items-center justify-center gap-2.5 w-full py-3.5 px-6 rounded-xl font-semibold text-[#1A0D04] bg-gradient-to-r from-[#F7D99A] via-[#E5B869] to-[#C5913D] hover:brightness-110 active:scale-[0.98] transition-all shadow-lg shadow-[#D4A359]/20"
              >
                <Phone className="w-5 h-5" />
                <span>Llamar directamente al {phoneNumber}</span>
              </a>

              <button
                onClick={() => {
                  setFormError('');
                  onChangeStep('whatsapp-form');
                }}
                className="flex items-center justify-center gap-2 w-full py-3 px-6 rounded-xl font-medium text-[#F7D99A] bg-[#2A160A]/80 hover:bg-[#381E0E] border border-[#D4A359]/30 transition-all cursor-pointer"
              >
                <MessageSquare className="w-4 h-4 text-[#25D366]" />
                <span>Escribir por WhatsApp</span>
              </button>
            </div>

            {/* Delivery advisory */}
            <div className="mt-5 pt-4 border-t border-[#D4A359]/15 flex items-center justify-center gap-2 text-xs text-[#C5B09E]">
              <Clock className="w-3.5 h-3.5 text-[#E5B869]" />
              <span>
                Domicilio en {effectiveSettings.city} de{' '}
                <strong>
                  {openDisplay} a {closeDisplay}
                </strong>
              </span>
            </div>
          </div>
        )}

        {/* STEP 4: PRE-WHATSAPP FORM (Nombre, Dirección, Hora) */}
        {step === 'whatsapp-form' && (
          <div className="flex-1 min-h-0 flex flex-col">
            <div className="px-5 sm:px-6 pt-5 pb-4 border-b border-[#D4A359]/20 pr-14">
              <button
                onClick={() => onChangeStep('delivery')}
                className="inline-flex items-center gap-1.5 py-1.5 pr-2 -ml-1 text-xs font-medium text-[#D4A359] hover:text-white mb-1 transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Volver</span>
              </button>
              <h3 className="font-serif text-xl sm:text-2xl font-bold text-white">
                Datos para WhatsApp
              </h3>
              <p className="text-xs text-[#C8B29E] mt-0.5">
                Completa estos datos para abrir WhatsApp con tu solicitud lista.
              </p>
            </div>

            <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-4 space-y-4 text-left">
              {orderItems.length > 0 && (
                <div className="p-3 rounded-xl bg-[#140A05] border border-[#D4A359]/25 text-xs text-[#EEDCC9] flex items-center justify-between gap-2">
                  <span>
                    Se incluirán <strong>{totalCount}</strong>{' '}
                    {totalCount === 1 ? 'producto' : 'productos'} en el mensaje
                  </span>
                  <strong className="text-[#F7D99A] tabular-nums flex-shrink-0">${totalAmount} CUP</strong>
                </div>
              )}

              {/* Nombre del cliente */}
              <div className="space-y-1.5">
                <label
                  htmlFor="wa-customer-name"
                  className="flex items-center gap-1.5 text-xs font-semibold text-[#F7D99A]"
                >
                  <User className="w-3.5 h-3.5" />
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
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#120804] border border-[#D4A359]/35 focus:border-[#F7D99A] focus:outline-none text-base sm:text-sm text-white placeholder:text-[#8E7968]"
                />
              </div>

              {/* Dirección */}
              <div className="space-y-1.5">
                <label
                  htmlFor="wa-address"
                  className="flex items-center gap-1.5 text-xs font-semibold text-[#F7D99A]"
                >
                  <MapPin className="w-3.5 h-3.5" />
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
                  placeholder="Calle, número, entre calles y reparto en Bayamo"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#120804] border border-[#D4A359]/35 focus:border-[#F7D99A] focus:outline-none text-base sm:text-sm text-white placeholder:text-[#8E7968] resize-none"
                />
              </div>

              {/* Hora deseada (10:00 am - 6:00 pm) */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="wa-time"
                    className="flex items-center gap-1.5 text-xs font-semibold text-[#F7D99A]"
                  >
                    <Clock className="w-3.5 h-3.5" />
                    <span>Hora para el domicilio</span>
                  </label>
                  <span className="text-[11px] font-medium text-[#D4A359] tabular-nums">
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
                      className={`px-3 py-2 sm:py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                        deliveryTime === preset
                          ? 'bg-[#E5B869] text-[#1A0D04] border-[#F7D99A] font-semibold'
                          : 'bg-[#140A05] text-[#C8B29E] border-[#D4A359]/30 hover:border-[#D4A359]'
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
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#120804] border border-[#D4A359]/35 focus:border-[#F7D99A] focus:outline-none text-base sm:text-sm text-white cursor-pointer"
                >
                  <option value="" className="bg-[#120804] text-[#8E7968]">
                    Selecciona un horario ({openDisplay} – {closeDisplay})
                  </option>
                  {effectiveSchedule.allowAsapOption && (
                    <option value={asapLabel} className="bg-[#120804] text-white">
                      {asapLabel} (dentro de {openDisplay} – {closeDisplay})
                    </option>
                  )}
                  {deliveryTimeSlots.map((slot) => (
                    <option key={slot} value={slot} className="bg-[#120804] text-white">
                      {slot}
                    </option>
                  ))}
                </select>
                <p className="text-[11px] text-[#A8927F]">
                  Horario establecido para domicilios: de {openDisplay} a {closeDisplay}.
                </p>
              </div>

              {formError && (
                <p className="text-xs font-medium text-amber-300 bg-amber-950/50 border border-amber-500/40 rounded-xl px-3 py-2">
                  {formError}
                </p>
              )}
            </div>

            <div className="p-5 sm:p-6 border-t border-[#D4A359]/20 bg-[#0D0704]/95 flex gap-2.5">
              <button
                type="button"
                onClick={() => onChangeStep('delivery')}
                className="flex-1 py-3.5 px-4 rounded-xl text-xs sm:text-sm font-medium text-[#EEDCC9] bg-[#1A0F08] hover:bg-[#28170D] border border-[#D4A359]/35 transition-colors cursor-pointer"
              >
                Cancelar
              </button>
              <a
                href={isWhatsAppFormValid ? whatsappUrl : '#'}
                target={isWhatsAppFormValid ? '_blank' : undefined}
                rel={isWhatsAppFormValid ? 'noopener noreferrer' : undefined}
                onClick={handleWhatsAppAcceptClick}
                className="flex-1 flex items-center justify-center gap-2 py-3.5 px-5 rounded-xl text-xs sm:text-sm font-bold text-[#1A0D04] bg-gradient-to-r from-[#F7D99A] via-[#E5B869] to-[#C5913D] hover:brightness-110 active:scale-[0.98] transition-all shadow-lg shadow-[#D4A359]/20"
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
