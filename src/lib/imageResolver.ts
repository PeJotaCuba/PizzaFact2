import coffeeCupSmallSrc from '../assets/images/cafe_cubano_cup_320.webp';
import coffeeCupSrc from '../assets/images/cafe_cubano_cup_720.webp';
import burgerSmallSrc from '../assets/images/super_hamburguesa_320.webp';
import burgerSrc from '../assets/images/super_hamburguesa_720.webp';
import pizzaSmallSrc from '../assets/images/pizza_mortadella_320.webp';
import pizzaSrc from '../assets/images/pizza_mortadella_720.webp';
import spaghettiSmallSrc from '../assets/images/espagueti_caliente_320.webp';
import spaghettiSrc from '../assets/images/espagueti_caliente_720.webp';
import spaghettiLargeSrc from '../assets/images/espagueti_caliente_1280.webp';
import logoSrc from '../assets/images/LogoPF.png';
import nectysLogoSrc from '../assets/images/nectys.webp';

const heroTransparentLogoSrc = logoSrc;

export interface ResolvedImageSet {
  image: string;
  imageSmall: string;
  imageWidth: number;
  imageHeight: number;
}

const IMAGE_KEY_MAP: Record<string, ResolvedImageSet> = {
  cafe_cubano_cup: {
    image: coffeeCupSrc,
    imageSmall: coffeeCupSmallSrc,
    imageWidth: 720,
    imageHeight: 538,
  },
  super_hamburguesa: {
    image: burgerSrc,
    imageSmall: burgerSmallSrc,
    imageWidth: 720,
    imageHeight: 538,
  },
  pizza_mortadella: {
    image: pizzaSrc,
    imageSmall: pizzaSmallSrc,
    imageWidth: 720,
    imageHeight: 538,
  },
  espagueti_caliente: {
    image: spaghettiSrc,
    imageSmall: spaghettiSmallSrc,
    imageWidth: 720,
    imageHeight: 402,
  },
};

const ASSET_PATH_MAP: Record<string, string> = {
  'src/assets/images/cafe_cubano_cup_320.webp': coffeeCupSmallSrc,
  'src/assets/images/cafe_cubano_cup_720.webp': coffeeCupSrc,
  'src/assets/images/super_hamburguesa_320.webp': burgerSmallSrc,
  'src/assets/images/super_hamburguesa_720.webp': burgerSrc,
  'src/assets/images/pizza_mortadella_320.webp': pizzaSmallSrc,
  'src/assets/images/pizza_mortadella_720.webp': pizzaSrc,
  'src/assets/images/espagueti_caliente_320.webp': spaghettiSmallSrc,
  'src/assets/images/espagueti_caliente_720.webp': spaghettiSrc,
  'src/assets/images/espagueti_caliente_1280.webp': spaghettiLargeSrc,
  'src/assets/images/Logo.webp': logoSrc,
  'src/assets/images/logo-transparent.webp': heroTransparentLogoSrc,
  'src/assets/images/LogoPF.png': logoSrc,
  'src/assets/images/Logo.png': logoSrc,
  'src/assets/images/Logo.jpeg': logoSrc,
  'src/assets/images/logo-transparent.png': heroTransparentLogoSrc,
  'src/assets/images/nectys.webp': nectysLogoSrc,
};

export function resolveAssetRef(ref: string | undefined, fallback: string): string {
  if (!ref) return fallback;
  const trimmed = ref.trim();
  if (trimmed in ASSET_PATH_MAP) {
    return ASSET_PATH_MAP[trimmed];
  }
  const lower = trimmed.toLowerCase();
  if (lower.startsWith('https://') || lower.startsWith('http://') || trimmed.startsWith('/')) {
    return trimmed;
  }
  return fallback;
}

function isRemoteHttpUrl(value: string): boolean {
  const lower = value.trim().toLowerCase();
  return lower.startsWith('https://') || lower.startsWith('http://');
}

export function resolveProductImages(params: {
  imageKey?: string;
  image?: string;
  imageSmall?: string;
  imageWidth?: number;
  imageHeight?: number;
}): ResolvedImageSet {
  const keyFallback =
    (params.imageKey && IMAGE_KEY_MAP[params.imageKey]) || IMAGE_KEY_MAP.cafe_cubano_cup;

  const resolvedMain = resolveAssetRef(params.image, keyFallback.image);
  const rawSmall = params.imageSmall?.trim() ?? '';
  const resolvedSmallCandidate = resolveAssetRef(
    params.imageSmall,
    resolvedMain || keyFallback.imageSmall
  );

  // If the manager updated the main image to a remote Convex/CDN URL while imageSmall
  // still points to a bundled local asset path, prefer the remote main image everywhere.
  const resolvedSmall =
    isRemoteHttpUrl(resolvedMain) && rawSmall && !isRemoteHttpUrl(rawSmall)
      ? resolvedMain
      : resolvedSmallCandidate;

  return {
    image: resolvedMain,
    imageSmall: resolvedSmall,
    imageWidth: params.imageWidth ?? keyFallback.imageWidth,
    imageHeight: params.imageHeight ?? keyFallback.imageHeight,
  };
}

export function resolveBannerImagePair(
  bannerImage: string | undefined,
  bannerImageSmall: string | undefined,
  fallbackLarge: string,
  fallbackSmall: string
): { bannerImage: string; bannerImageSmall: string } {
  const main = resolveAssetRef(bannerImage, fallbackLarge);
  const rawSmall = bannerImageSmall?.trim() ?? '';
  const smallCandidate = resolveAssetRef(bannerImageSmall, isRemoteHttpUrl(main) ? main : fallbackSmall);
  const small =
    isRemoteHttpUrl(main) && rawSmall && !isRemoteHttpUrl(rawSmall) ? main : smallCandidate;

  return {
    bannerImage: main,
    bannerImageSmall: small,
  };
}
