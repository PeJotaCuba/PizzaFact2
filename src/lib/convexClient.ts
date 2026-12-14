import { ConvexReactClient } from 'convex/react';

declare const __CONVEX_PUBLIC_URL__: string;

function readPublicConvexUrl(): string {
  const fromViteEnv =
    typeof import.meta !== 'undefined' && import.meta.env
      ? (import.meta.env.VITE_CONVEX_URL as string | undefined)
      : undefined;
  const fromDefine =
    typeof __CONVEX_PUBLIC_URL__ !== 'undefined' ? __CONVEX_PUBLIC_URL__ : undefined;

  const candidate = (fromViteEnv || fromDefine || '').trim();
  if (!candidate) return '';

  try {
    const parsed = new URL(candidate);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return candidate;
    }
  } catch {
    return '';
  }
  return '';
}

export const PUBLIC_CONVEX_URL = readPublicConvexUrl();

export const convexClient: ConvexReactClient | null = PUBLIC_CONVEX_URL
  ? new ConvexReactClient(PUBLIC_CONVEX_URL)
  : null;
