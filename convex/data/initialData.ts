export interface SeedCategory {
  slug: 'cafe' | 'bocaditos' | 'pizzas' | 'bebidas';
  name: string;
  badgeLabel: string;
  sortOrder: number;
  isAvailable: boolean;
}

export interface SeedMenuItem {
  legacyId: string;
  categorySlug: 'cafe' | 'bocaditos' | 'pizzas' | 'bebidas';
  categoryLabel: string;
  name: string;
  description: string;
  price: number;
  currency: 'CUP';
  imageKey: string;
  image: string;
  imageSmall: string;
  imageWidth: number;
  imageHeight: number;
  tag?: string;
  isAvailable: boolean;
  sortOrder: number;
}

export interface SeedSchedule {
  key: 'local' | 'delivery';
  title: string;
  openTime24: string;
  closeTime24: string;
  openTimeDisplay: string;
  closeTimeDisplay: string;
  openMinutes: number;
  closeMinutes: number;
  slotIntervalMinutes?: number;
  allowAsapOption?: boolean;
  asapLabel?: string;
  quickPresets?: string[];
  advisoryText?: string;
  isActive: boolean;
  sortOrder: number;
}

export const INITIAL_CATEGORIES: SeedCategory[] = [
  {
    slug: 'cafe',
    name: 'Cafés',
    badgeLabel: 'CAFÉS',
    sortOrder: 1,
    isAvailable: true,
  },
  {
    slug: 'bocaditos',
    name: 'Hamburguesas y Bocaditos',
    badgeLabel: 'HAMBURGUESAS Y BOCADITOS',
    sortOrder: 2,
    isAvailable: true,
  },
  {
    slug: 'pizzas',
    name: 'Pizzas y Espaguetis',
    badgeLabel: 'PIZZAS Y ESPAGUETIS',
    sortOrder: 3,
    isAvailable: true,
  },
  {
    slug: 'bebidas',
    name: 'Bebidas y Dulces',
    badgeLabel: 'BEBIDAS Y DULCES',
    sortOrder: 4,
    isAvailable: true,
  },
];

export const INITIAL_MENU_ITEMS: SeedMenuItem[] = [
  // 6 Cafés
  {
    legacyId: 'cafe-1',
    categorySlug: 'cafe',
    categoryLabel: 'CAFÉS',
    name: 'Café Expreso Cubano',
    description:
      'Fuerte, aromático y con el calor de Bayamo. El que abre y cierra bien el día con su espuma dorada.',
    price: 150,
    currency: 'CUP',
    imageKey: 'cafe_cubano_cup',
    image: 'src/assets/images/cafe_cubano_cup_720.webp',
    imageSmall: 'src/assets/images/cafe_cubano_cup_320.webp',
    imageWidth: 720,
    imageHeight: 538,
    tag: 'El de siempre',
    isAvailable: true,
    sortOrder: 1,
  },
  {
    legacyId: 'cafe-2',
    categorySlug: 'cafe',
    categoryLabel: 'CAFÉS',
    name: 'Café Cortado',
    description:
      'La medida justa de café concentrado con un toque suave de leche caliente vaporizada.',
    price: 250,
    currency: 'CUP',
    imageKey: 'cafe_cubano_cup',
    image: 'src/assets/images/cafe_cubano_cup_720.webp',
    imageSmall: 'src/assets/images/cafe_cubano_cup_320.webp',
    imageWidth: 720,
    imageHeight: 538,
    isAvailable: true,
    sortOrder: 2,
  },
  {
    legacyId: 'cafe-3',
    categorySlug: 'cafe',
    categoryLabel: 'CAFÉS',
    name: 'Capuchino Artesanal',
    description:
      'Espuma densa y cremosa sobre espresso recién colado, espolvoreado con canela aromática.',
    price: 300,
    currency: 'CUP',
    imageKey: 'cafe_cubano_cup',
    image: 'src/assets/images/cafe_cubano_cup_720.webp',
    imageSmall: 'src/assets/images/cafe_cubano_cup_320.webp',
    imageWidth: 720,
    imageHeight: 538,
    isAvailable: true,
    sortOrder: 3,
  },
  {
    legacyId: 'cafe-4',
    categorySlug: 'cafe',
    categoryLabel: 'CAFÉS',
    name: 'Café con Leche Criollo',
    description:
      'El clásico de las tardes en familia, servido caliente con sabor reconfortante y casero.',
    price: 350,
    currency: 'CUP',
    imageKey: 'cafe_cubano_cup',
    image: 'src/assets/images/cafe_cubano_cup_720.webp',
    imageSmall: 'src/assets/images/cafe_cubano_cup_320.webp',
    imageWidth: 720,
    imageHeight: 538,
    isAvailable: true,
    sortOrder: 4,
  },
  {
    legacyId: 'cafe-5',
    categorySlug: 'cafe',
    categoryLabel: 'CAFÉS',
    name: 'Frappuccino',
    description:
      'Frío, cremoso y con ese golpe de café que despierta. Batido al momento con toque dulce.',
    price: 600,
    currency: 'CUP',
    imageKey: 'cafe_cubano_cup',
    image: 'src/assets/images/cafe_cubano_cup_720.webp',
    imageSmall: 'src/assets/images/cafe_cubano_cup_320.webp',
    imageWidth: 720,
    imageHeight: 538,
    tag: 'La favorita',
    isAvailable: true,
    sortOrder: 5,
  },
  {
    legacyId: 'cafe-6',
    categorySlug: 'cafe',
    categoryLabel: 'CAFÉS',
    name: 'Café Moca Romeo y Julieta',
    description:
      'Nuestra receta secreta con chocolate oscuro artesanal, espresso y crema suave.',
    price: 550,
    currency: 'CUP',
    imageKey: 'cafe_cubano_cup',
    image: 'src/assets/images/cafe_cubano_cup_720.webp',
    imageSmall: 'src/assets/images/cafe_cubano_cup_320.webp',
    imageWidth: 720,
    imageHeight: 538,
    tag: 'De la casa',
    isAvailable: true,
    sortOrder: 6,
  },

  // 6 Hamburguesas y Bocaditos
  {
    legacyId: 'bocadito-1',
    categorySlug: 'bocaditos',
    categoryLabel: 'HAMBURGUESAS Y BOCADITOS',
    name: 'Súper Hamburguesa',
    description:
      'Generosa, jugosa y con todo el sabor de la casa. Para un hambre de verdad con queso derretido.',
    price: 800,
    currency: 'CUP',
    imageKey: 'super_hamburguesa',
    image: 'src/assets/images/super_hamburguesa_720.webp',
    imageSmall: 'src/assets/images/super_hamburguesa_320.webp',
    imageWidth: 720,
    imageHeight: 538,
    tag: 'De la casa',
    isAvailable: true,
    sortOrder: 7,
  },
  {
    legacyId: 'bocadito-2',
    categorySlug: 'bocaditos',
    categoryLabel: 'HAMBURGUESAS Y BOCADITOS',
    name: 'Hamburguesa Clásica',
    description:
      'Carne sazonada en casa, vegetales frescos y salsas sobre pan suave ligeramente tostado.',
    price: 500,
    currency: 'CUP',
    imageKey: 'super_hamburguesa',
    image: 'src/assets/images/super_hamburguesa_720.webp',
    imageSmall: 'src/assets/images/super_hamburguesa_320.webp',
    imageWidth: 720,
    imageHeight: 538,
    isAvailable: true,
    sortOrder: 8,
  },
  {
    legacyId: 'bocadito-3',
    categorySlug: 'bocaditos',
    categoryLabel: 'HAMBURGUESAS Y BOCADITOS',
    name: 'Bocadito de Pasta Casera',
    description:
      'Pan crujiente relleno de nuestra pasta untable tradicional con receta de la abuela.',
    price: 200,
    currency: 'CUP',
    imageKey: 'super_hamburguesa',
    image: 'src/assets/images/super_hamburguesa_720.webp',
    imageSmall: 'src/assets/images/super_hamburguesa_320.webp',
    imageWidth: 720,
    imageHeight: 538,
    tag: 'El de siempre',
    isAvailable: true,
    sortOrder: 9,
  },
  {
    legacyId: 'bocadito-4',
    categorySlug: 'bocaditos',
    categoryLabel: 'HAMBURGUESAS Y BOCADITOS',
    name: 'Bocadito de Jamón y Queso',
    description:
      'Prensado en caliente hasta que el queso se derrite por completo sobre las lonjas de jamón.',
    price: 300,
    currency: 'CUP',
    imageKey: 'super_hamburguesa',
    image: 'src/assets/images/super_hamburguesa_720.webp',
    imageSmall: 'src/assets/images/super_hamburguesa_320.webp',
    imageWidth: 720,
    imageHeight: 538,
    isAvailable: true,
    sortOrder: 10,
  },
  {
    legacyId: 'bocadito-5',
    categorySlug: 'bocaditos',
    categoryLabel: 'HAMBURGUESAS Y BOCADITOS',
    name: 'Bocadito Especial Gratinado',
    description:
      'Doble porción de ingredientes calientes con queso gratinado en horno para merendar con gusto.',
    price: 400,
    currency: 'CUP',
    imageKey: 'super_hamburguesa',
    image: 'src/assets/images/super_hamburguesa_720.webp',
    imageSmall: 'src/assets/images/super_hamburguesa_320.webp',
    imageWidth: 720,
    imageHeight: 538,
    isAvailable: true,
    sortOrder: 11,
  },
  {
    legacyId: 'bocadito-6',
    categorySlug: 'bocaditos',
    categoryLabel: 'HAMBURGUESAS Y BOCADITOS',
    name: 'Sándwich Cubano Tradicional',
    description:
      'Pan prensado y crujiente, combinación balanceada y el toque de mostaza tradicional.',
    price: 450,
    currency: 'CUP',
    imageKey: 'super_hamburguesa',
    image: 'src/assets/images/super_hamburguesa_720.webp',
    imageSmall: 'src/assets/images/super_hamburguesa_320.webp',
    imageWidth: 720,
    imageHeight: 538,
    tag: 'Para compartir',
    isAvailable: true,
    sortOrder: 12,
  },

  // 4 Pizzas y Espaguetis
  {
    legacyId: 'pizza-1',
    categorySlug: 'pizzas',
    categoryLabel: 'PIZZAS Y ESPAGUETIS',
    name: 'Pizza de Queso Napolitana',
    description:
      'Masa fina con borde dorado crocante, salsa de tomate natural y abundante queso fundido.',
    price: 250,
    currency: 'CUP',
    imageKey: 'pizza_mortadella',
    image: 'src/assets/images/pizza_mortadella_720.webp',
    imageSmall: 'src/assets/images/pizza_mortadella_320.webp',
    imageWidth: 720,
    imageHeight: 538,
    isAvailable: true,
    sortOrder: 13,
  },
  {
    legacyId: 'pizza-2',
    categorySlug: 'pizzas',
    categoryLabel: 'PIZZAS Y ESPAGUETIS',
    name: 'Pizza de Mortadella',
    description:
      'Base dorada, queso derretido y mortadella. Sencilla, deliciosa y recién salida del horno.',
    price: 350,
    currency: 'CUP',
    imageKey: 'pizza_mortadella',
    image: 'src/assets/images/pizza_mortadella_720.webp',
    imageSmall: 'src/assets/images/pizza_mortadella_320.webp',
    imageWidth: 720,
    imageHeight: 538,
    tag: 'La favorita',
    isAvailable: true,
    sortOrder: 14,
  },
  {
    legacyId: 'pizza-3',
    categorySlug: 'pizzas',
    categoryLabel: 'PIZZAS Y ESPAGUETIS',
    name: 'Espagueti Casero con Salsa',
    description:
      'Abundante, caliente y con salsa de la casa. El favorito de la familia servido con queso.',
    price: 500,
    currency: 'CUP',
    imageKey: 'espagueti_caliente',
    image: 'src/assets/images/espagueti_caliente_720.webp',
    imageSmall: 'src/assets/images/espagueti_caliente_320.webp',
    imageWidth: 720,
    imageHeight: 402,
    tag: 'Para compartir',
    isAvailable: true,
    sortOrder: 15,
  },
  {
    legacyId: 'pizza-4',
    categorySlug: 'pizzas',
    categoryLabel: 'PIZZAS Y ESPAGUETIS',
    name: 'Agregados: Mortadella y Doble Queso',
    description:
      'Personaliza tu pizza o espagueti al llamar: añade mortadella extra o doble capa de queso.',
    price: 150,
    currency: 'CUP',
    imageKey: 'pizza_mortadella',
    image: 'src/assets/images/pizza_mortadella_720.webp',
    imageSmall: 'src/assets/images/pizza_mortadella_320.webp',
    imageWidth: 720,
    imageHeight: 538,
    isAvailable: true,
    sortOrder: 16,
  },

  // 3 Bebidas y Dulces
  {
    legacyId: 'bebida-1',
    categorySlug: 'bebidas',
    categoryLabel: 'BEBIDAS Y DULCES',
    name: 'Batido de Frutas Naturales',
    description:
      'Espeso, frío y elaborado con fruta fresca de temporada seleccionada en Bayamo.',
    price: 350,
    currency: 'CUP',
    imageKey: 'cafe_cubano_cup',
    image: 'src/assets/images/cafe_cubano_cup_720.webp',
    imageSmall: 'src/assets/images/cafe_cubano_cup_320.webp',
    imageWidth: 720,
    imageHeight: 538,
    isAvailable: true,
    sortOrder: 17,
  },
  {
    legacyId: 'bebida-2',
    categorySlug: 'bebidas',
    categoryLabel: 'BEBIDAS Y DULCES',
    name: 'Jugo Natural / Refresco Frío',
    description:
      'Refrescante y perfecto para acompañar tu pizza o hamburguesa en las tardes cálidas.',
    price: 200,
    currency: 'CUP',
    imageKey: 'cafe_cubano_cup',
    image: 'src/assets/images/cafe_cubano_cup_720.webp',
    imageSmall: 'src/assets/images/cafe_cubano_cup_320.webp',
    imageWidth: 720,
    imageHeight: 538,
    isAvailable: true,
    sortOrder: 18,
  },
  {
    legacyId: 'bebida-3',
    categorySlug: 'bebidas',
    categoryLabel: 'BEBIDAS Y DULCES',
    name: 'Dulce Casero Romeo y Julieta',
    description:
      'El postre del día elaborado con amor para cerrar tu visita con una sonrisa dulce.',
    price: 300,
    currency: 'CUP',
    imageKey: 'cafe_cubano_cup',
    image: 'src/assets/images/cafe_cubano_cup_720.webp',
    imageSmall: 'src/assets/images/cafe_cubano_cup_320.webp',
    imageWidth: 720,
    imageHeight: 538,
    tag: 'Para compartir',
    isAvailable: true,
    sortOrder: 19,
  },
];

export const INITIAL_SCHEDULES: SeedSchedule[] = [
  {
    key: 'local',
    title: 'Horario',
    openTime24: '08:30',
    closeTime24: '22:30',
    openTimeDisplay: '8:30 am',
    closeTimeDisplay: '10:30 pm',
    openMinutes: 510,
    closeMinutes: 1350,
    advisoryText: 'Horario del local: 8:30 am — 10:30 pm.',
    isActive: true,
    sortOrder: 1,
  },
  {
    key: 'delivery',
    title: 'Horario de domicilio',
    openTime24: '10:00',
    closeTime24: '18:00',
    openTimeDisplay: '10:00 am',
    closeTimeDisplay: '6:00 pm',
    openMinutes: 600,
    closeMinutes: 1080,
    slotIntervalMinutes: 15,
    allowAsapOption: true,
    asapLabel: 'Lo antes posible',
    quickPresets: ['Lo antes posible', '10:00 am', '12:00 pm', '2:00 pm', '4:00 pm', '5:30 pm'],
    advisoryText: 'Pedidos a domicilio antes de las 6:00 pm. Domicilio en Bayamo de 10:00 am a 6:00 pm.',
    isActive: true,
    sortOrder: 2,
  },
];

export const INITIAL_DAILY_OFFER_LEGACY_ID = 'bocadito-1';

export const INITIAL_DAILY_OFFER_META = {
  key: 'daily-offer-default',
  badgeText: 'La oferta del día',
  eyebrowLabel: 'DESDE BAYAMO',
  locationBadge: 'BAYAMO • CUBA',
  ctaSubtitle: 'Llama y pide la tuya',
  isActive: true,
  sortOrder: 1,
};

export const INITIAL_FEATURED_LEGACY_IDS = [
  'cafe-1',
  'bocadito-1',
  'pizza-2',
  'pizza-3',
] as const;

export const INITIAL_SITE_SETTINGS = {
  key: 'default',
  businessName: 'Coffee Bar Romeo y Julieta',
  shortName: 'Romeo & Julieta',
  heroHeadline: 'Donde el café huele a historia',
  city: 'Bayamo',
  country: 'Cuba',
  locationLabel: 'Calle Zenea, esquina Amado Estévez, Bayamo, Cuba',
  orderPhone: '54413935',
  whatsappCountryCode: '53',
  whatsappNumber: '5354413935',
  facebookName: 'Romeo y Julieta Coffee-Bar',
  facebookUrl: 'https://www.facebook.com/profile.php?id=61594385480056',
  currency: 'CUP',
  publicUrl: 'https://romeoyjulieta.vercel.app/',
  brandAssets: {
    logo: 'src/assets/images/Logo.webp',
    heroLogo: 'src/assets/images/logo-transparent.webp',
    bannerImage: 'src/assets/images/espagueti_caliente_1280.webp',
    bannerImageSmall: 'src/assets/images/espagueti_caliente_720.webp',
    developerLogo: 'src/assets/images/nectys.webp',
    ogImage: '/og-image.jpg',
  },
};
