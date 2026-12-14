import coffeeCupSmallSrc from '../assets/images/cafe_cubano_cup_320.webp';
import coffeeCupSrc from '../assets/images/cafe_cubano_cup_720.webp';
import burgerSmallSrc from '../assets/images/super_hamburguesa_320.webp';
import burgerSrc from '../assets/images/super_hamburguesa_720.webp';
import pizzaSmallSrc from '../assets/images/pizza_mortadella_320.webp';
import pizzaSrc from '../assets/images/pizza_mortadella_720.webp';
import spaghettiSmallSrc from '../assets/images/espagueti_caliente_320.webp';
import spaghettiSrc from '../assets/images/espagueti_caliente_720.webp';
import spaghettiLargeSrc from '../assets/images/espagueti_caliente_1280.webp';
import logoSrc from '../assets/images/Logo.webp';
import heroTransparentLogoSrc from '../assets/images/logo-transparent.webp';
import nectysLogoSrc from '../assets/images/nectys.webp';

export interface MenuCategoryItem {
  id: string;
  label: string;
  badgeLabel?: string;
}

export interface MenuItem {
  id: string;
  category: string;
  categoryLabel: string;
  name: string;
  description: string;
  price: number;
  currency?: string;
  image: string;
  imageSmall: string;
  imageWidth: number;
  imageHeight: number;
  tag?: string;
  isSpecialty?: boolean;
  isDailyOffer?: boolean;
}

export interface OrderItem {
  item: MenuItem;
  quantity: number;
}

export interface ScheduleInfo {
  key: string;
  title: string;
  openTime24: string;
  closeTime24: string;
  openTimeDisplay: string;
  closeTimeDisplay: string;
  openMinutes: number;
  closeMinutes: number;
  slotIntervalMinutes: number;
  allowAsapOption: boolean;
  asapLabel: string;
  quickPresets: string[];
  slots: string[];
  advisoryText?: string;
  isActive: boolean;
}

export interface DailyOfferData {
  item: MenuItem;
  badgeText: string;
  eyebrowLabel: string;
  locationBadge: string;
  ctaSubtitle: string;
  isActive: boolean;
}

export interface SiteSettingsData {
  businessName: string;
  shortName: string;
  heroHeadline: string;
  city: string;
  country: string;
  locationLabel: string;
  orderPhone: string;
  whatsappCountryCode: string;
  whatsappNumber: string;
  facebookName: string;
  facebookUrl: string;
  currency: string;
  publicUrl: string;
  brandAssets: {
    logo: string;
    heroLogo: string;
    bannerImage: string;
    bannerImageSmall: string;
    developerLogo: string;
    ogImage: string;
  };
}

export function buildTimeSlotsFromRange(
  openMinutes: number,
  closeMinutes: number,
  intervalMinutes = 15
): string[] {
  const slots: string[] = [];
  const safeInterval = intervalMinutes > 0 ? intervalMinutes : 15;
  for (let minutes = openMinutes; minutes <= closeMinutes; minutes += safeInterval) {
    const hour24 = Math.floor(minutes / 60);
    const mins = minutes % 60;
    const period = hour24 >= 12 ? 'pm' : 'am';
    const hour12 = hour24 === 0 ? 12 : hour24 > 12 ? hour24 - 12 : hour24;
    slots.push(`${hour12}:${mins.toString().padStart(2, '0')} ${period}`);
  }
  return slots;
}

export const FALLBACK_SITE_SETTINGS: SiteSettingsData = {
  businessName: 'Coffee Bar Romeo y Julieta',
  shortName: 'Romeo & Julieta',
  heroHeadline: 'Donde el café huele a historia',
  city: 'Bayamo',
  country: 'Cuba',
  locationLabel: 'Bayamo, Cuba',
  orderPhone: '54206694',
  whatsappCountryCode: '53',
  whatsappNumber: '5354206694',
  facebookName: 'Romeo y Julieta Coffee-Bar',
  facebookUrl: 'https://www.facebook.com/profile.php?id=61597085754351',
  currency: 'CUP',
  publicUrl: 'https://romeoyjulieta.vercel.app/',
  brandAssets: {
    logo: logoSrc,
    heroLogo: heroTransparentLogoSrc,
    bannerImage: spaghettiLargeSrc,
    bannerImageSmall: spaghettiSrc,
    developerLogo: nectysLogoSrc,
    ogImage: '/og-image.jpg',
  },
};

export const FALLBACK_LOCAL_SCHEDULE: ScheduleInfo = {
  key: 'local',
  title: 'Horario',
  openTime24: '08:30',
  closeTime24: '22:30',
  openTimeDisplay: '8:30 am',
  closeTimeDisplay: '10:30 pm',
  openMinutes: 8 * 60 + 30,
  closeMinutes: 22 * 60 + 30,
  slotIntervalMinutes: 15,
  allowAsapOption: false,
  asapLabel: 'Lo antes posible',
  quickPresets: [],
  slots: [],
  advisoryText: 'Horario del local: 8:30 am — 10:30 pm.',
  isActive: true,
};

export const FALLBACK_DELIVERY_SCHEDULE: ScheduleInfo = {
  key: 'delivery',
  title: 'Horario de domicilio',
  openTime24: '10:00',
  closeTime24: '18:00',
  openTimeDisplay: '10:00 am',
  closeTimeDisplay: '6:00 pm',
  openMinutes: 10 * 60,
  closeMinutes: 18 * 60,
  slotIntervalMinutes: 15,
  allowAsapOption: true,
  asapLabel: 'Lo antes posible',
  quickPresets: ['Lo antes posible', '10:00 am', '12:00 pm', '2:00 pm', '4:00 pm', '5:30 pm'],
  slots: buildTimeSlotsFromRange(10 * 60, 18 * 60, 15),
  advisoryText: 'Domicilio en Bayamo de 10:00 am a 6:00 pm',
  isActive: true,
};

export const MENU_CATEGORIES: MenuCategoryItem[] = [
  { id: 'all', label: 'Todos' },
  { id: 'cafe', label: 'Cafés', badgeLabel: 'CAFÉS' },
  {
    id: 'bocaditos',
    label: 'Hamburguesas y Bocaditos',
    badgeLabel: 'HAMBURGUESAS Y BOCADITOS',
  },
  { id: 'pizzas', label: 'Pizzas y Espaguetis', badgeLabel: 'PIZZAS Y ESPAGUETIS' },
  { id: 'bebidas', label: 'Bebidas y Dulces', badgeLabel: 'BEBIDAS Y DULCES' },
];

export const MENU_ITEMS: MenuItem[] = [
  // 6 Cafés
  {
    id: 'cafe-1',
    category: 'cafe',
    categoryLabel: 'CAFÉS',
    name: 'Café Expreso Cubano',
    description: 'Fuerte, aromático y con el calor de Bayamo. El que abre y cierra bien el día con su espuma dorada.',
    price: 150,
    image: coffeeCupSrc,
    imageSmall: coffeeCupSmallSrc,
    imageWidth: 720,
    imageHeight: 538,
    tag: 'El de siempre',
    isSpecialty: true,
  },
  {
    id: 'cafe-2',
    category: 'cafe',
    categoryLabel: 'CAFÉS',
    name: 'Café Cortado',
    description: 'La medida justa de café concentrado con un toque suave de leche caliente vaporizada.',
    price: 250,
    image: coffeeCupSrc,
    imageSmall: coffeeCupSmallSrc,
    imageWidth: 720,
    imageHeight: 538,
  },
  {
    id: 'cafe-3',
    category: 'cafe',
    categoryLabel: 'CAFÉS',
    name: 'Capuchino Artesanal',
    description: 'Espuma densa y cremosa sobre espresso recién colado, espolvoreado con canela aromática.',
    price: 300,
    image: coffeeCupSrc,
    imageSmall: coffeeCupSmallSrc,
    imageWidth: 720,
    imageHeight: 538,
  },
  {
    id: 'cafe-4',
    category: 'cafe',
    categoryLabel: 'CAFÉS',
    name: 'Café con Leche Criollo',
    description: 'El clásico de las tardes en familia, servido caliente con sabor reconfortante y casero.',
    price: 350,
    image: coffeeCupSrc,
    imageSmall: coffeeCupSmallSrc,
    imageWidth: 720,
    imageHeight: 538,
  },
  {
    id: 'cafe-5',
    category: 'cafe',
    categoryLabel: 'CAFÉS',
    name: 'Frappuccino',
    description: 'Frío, cremoso y con ese golpe de café que despierta. Batido al momento con toque dulce.',
    price: 600,
    image: coffeeCupSrc,
    imageSmall: coffeeCupSmallSrc,
    imageWidth: 720,
    imageHeight: 538,
    tag: 'La favorita',
  },
  {
    id: 'cafe-6',
    category: 'cafe',
    categoryLabel: 'CAFÉS',
    name: 'Café Moca Romeo y Julieta',
    description: 'Nuestra receta secreta con chocolate oscuro artesanal, espresso y crema suave.',
    price: 550,
    image: coffeeCupSrc,
    imageSmall: coffeeCupSmallSrc,
    imageWidth: 720,
    imageHeight: 538,
    tag: 'De la casa',
  },

  // 6 Bocaditos y Hamburguesas
  {
    id: 'bocadito-1',
    category: 'bocaditos',
    categoryLabel: 'HAMBURGUESAS Y BOCADITOS',
    name: 'Súper Hamburguesa',
    description: 'Generosa, jugosa y con todo el sabor de la casa. Para un hambre de verdad con queso derretido.',
    price: 800,
    image: burgerSrc,
    imageSmall: burgerSmallSrc,
    imageWidth: 720,
    imageHeight: 538,
    tag: 'De la casa',
    isSpecialty: true,
    isDailyOffer: true,
  },
  {
    id: 'bocadito-2',
    category: 'bocaditos',
    categoryLabel: 'HAMBURGUESAS Y BOCADITOS',
    name: 'Hamburguesa Clásica',
    description: 'Carne sazonada en casa, vegetales frescos y salsas sobre pan suave ligeramente tostado.',
    price: 500,
    image: burgerSrc,
    imageSmall: burgerSmallSrc,
    imageWidth: 720,
    imageHeight: 538,
  },
  {
    id: 'bocadito-3',
    category: 'bocaditos',
    categoryLabel: 'HAMBURGUESAS Y BOCADITOS',
    name: 'Bocadito de Pasta Casera',
    description: 'Pan crujiente relleno de nuestra pasta untable tradicional con receta de la abuela.',
    price: 200,
    image: burgerSrc,
    imageSmall: burgerSmallSrc,
    imageWidth: 720,
    imageHeight: 538,
    tag: 'El de siempre',
  },
  {
    id: 'bocadito-4',
    category: 'bocaditos',
    categoryLabel: 'HAMBURGUESAS Y BOCADITOS',
    name: 'Bocadito de Jamón y Queso',
    description: 'Prensado en caliente hasta que el queso se derrite por completo sobre las lonjas de jamón.',
    price: 300,
    image: burgerSrc,
    imageSmall: burgerSmallSrc,
    imageWidth: 720,
    imageHeight: 538,
  },
  {
    id: 'bocadito-5',
    category: 'bocaditos',
    categoryLabel: 'HAMBURGUESAS Y BOCADITOS',
    name: 'Bocadito Especial Gratinado',
    description: 'Doble porción de ingredientes calientes con queso gratinado en horno para merendar con gusto.',
    price: 400,
    image: burgerSrc,
    imageSmall: burgerSmallSrc,
    imageWidth: 720,
    imageHeight: 538,
  },
  {
    id: 'bocadito-6',
    category: 'bocaditos',
    categoryLabel: 'HAMBURGUESAS Y BOCADITOS',
    name: 'Sándwich Cubano Tradicional',
    description: 'Pan prensado y crujiente, combinación balanceada y el toque de mostaza tradicional.',
    price: 450,
    image: burgerSrc,
    imageSmall: burgerSmallSrc,
    imageWidth: 720,
    imageHeight: 538,
    tag: 'Para compartir',
  },

  // 4 Pizzas y Espaguetis
  {
    id: 'pizza-1',
    category: 'pizzas',
    categoryLabel: 'PIZZAS Y ESPAGUETIS',
    name: 'Pizza de Queso Napolitana',
    description: 'Masa fina con borde dorado crocante, salsa de tomate natural y abundante queso fundido.',
    price: 250,
    image: pizzaSrc,
    imageSmall: pizzaSmallSrc,
    imageWidth: 720,
    imageHeight: 538,
  },
  {
    id: 'pizza-2',
    category: 'pizzas',
    categoryLabel: 'PIZZAS Y ESPAGUETIS',
    name: 'Pizza de Mortadella',
    description: 'Base dorada, queso derretido y mortadella. Sencilla, deliciosa y recién salida del horno.',
    price: 350,
    image: pizzaSrc,
    imageSmall: pizzaSmallSrc,
    imageWidth: 720,
    imageHeight: 538,
    tag: 'La favorita',
    isSpecialty: true,
  },
  {
    id: 'pizza-3',
    category: 'pizzas',
    categoryLabel: 'PIZZAS Y ESPAGUETIS',
    name: 'Espagueti Casero con Salsa',
    description: 'Abundante, caliente y con salsa de la casa. El favorito de la familia servido con queso.',
    price: 500,
    image: spaghettiSrc,
    imageSmall: spaghettiSmallSrc,
    imageWidth: 720,
    imageHeight: 402,
    tag: 'Para compartir',
    isSpecialty: true,
  },
  {
    id: 'pizza-4',
    category: 'pizzas',
    categoryLabel: 'PIZZAS Y ESPAGUETIS',
    name: 'Agregados: Mortadella y Doble Queso',
    description: 'Personaliza tu pizza o espagueti al llamar: añade mortadella extra o doble capa de queso.',
    price: 150,
    image: pizzaSrc,
    imageSmall: pizzaSmallSrc,
    imageWidth: 720,
    imageHeight: 538,
  },

  // 3 Bebidas y Dulces
  {
    id: 'bebida-1',
    category: 'bebidas',
    categoryLabel: 'BEBIDAS Y DULCES',
    name: 'Batido de Frutas Naturales',
    description: 'Espeso, frío y elaborado con fruta fresca de temporada seleccionada en Bayamo.',
    price: 350,
    image: coffeeCupSrc,
    imageSmall: coffeeCupSmallSrc,
    imageWidth: 720,
    imageHeight: 538,
  },
  {
    id: 'bebida-2',
    category: 'bebidas',
    categoryLabel: 'BEBIDAS Y DULCES',
    name: 'Jugo Natural / Refresco Frío',
    description: 'Refrescante y perfecto para acompañar tu pizza o hamburguesa en las tardes cálidas.',
    price: 200,
    image: coffeeCupSrc,
    imageSmall: coffeeCupSmallSrc,
    imageWidth: 720,
    imageHeight: 538,
  },
  {
    id: 'bebida-3',
    category: 'bebidas',
    categoryLabel: 'BEBIDAS Y DULCES',
    name: 'Dulce Casero Romeo y Julieta',
    description: 'El postre del día elaborado con amor para cerrar tu visita con una sonrisa dulce.',
    price: 300,
    image: coffeeCupSrc,
    imageSmall: coffeeCupSmallSrc,
    imageWidth: 720,
    imageHeight: 538,
    tag: 'Para compartir',
  },
];
