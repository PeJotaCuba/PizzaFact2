import { ConvexReactClient } from 'convex/react';

declare const __CONVEX_PUBLIC_URL__: string;

export const FALLBACK_CONVEX_URL = 'https://efficient-toucan-586.convex.cloud';

function readPublicConvexUrl(): string {
  const fromViteEnv =
    typeof import.meta !== 'undefined' && import.meta.env
      ? (import.meta.env.VITE_CONVEX_URL as string | undefined)
      : undefined;
  const fromDefine =
    typeof __CONVEX_PUBLIC_URL__ !== 'undefined' ? __CONVEX_PUBLIC_URL__ : undefined;

  const candidate = (fromViteEnv || fromDefine || FALLBACK_CONVEX_URL).trim();
  if (!candidate) return FALLBACK_CONVEX_URL;

  try {
    const parsed = new URL(candidate);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return candidate;
    }
  } catch {
    return FALLBACK_CONVEX_URL;
  }
  return FALLBACK_CONVEX_URL;
}

export const PUBLIC_CONVEX_URL = readPublicConvexUrl();

export const convexClient: ConvexReactClient | null = PUBLIC_CONVEX_URL
  ? new ConvexReactClient(PUBLIC_CONVEX_URL)
  : null;
