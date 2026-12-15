/**
 * Cryptographic helpers using Web Crypto API (supported in Convex V8 runtime).
 * Never stores raw PINs or raw session tokens.
 */

const PIN_PBKDF2_ITERATIONS = 100_000;

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function fromHex(hex: string): Uint8Array<ArrayBuffer> {
  const clean = hex.trim();
  const out = new Uint8Array(new ArrayBuffer(clean.length / 2));
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

export function constantTimeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export function generateRandomHex(byteLength = 16): string {
  const bytes = new Uint8Array(byteLength);
  crypto.getRandomValues(bytes);
  return toHex(bytes);
}

export async function hashPin(pin: string, existingSalt?: string): Promise<{
  pinHash: string;
  pinSalt: string;
}> {
  const saltHex = existingSalt ?? generateRandomHex(16);
  const encoder = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    encoder.encode(pin),
    { name: 'PBKDF2' },
    false,
    ['deriveBits']
  );
  const derivedBits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: fromHex(saltHex),
      iterations: PIN_PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    keyMaterial,
    256
  );
  return {
    pinHash: toHex(new Uint8Array(derivedBits)),
    pinSalt: saltHex,
  };
}

export async function verifyPinHash(
  pin: string,
  expectedHash: string,
  saltHex: string
): Promise<boolean> {
  const { pinHash } = await hashPin(pin, saltHex);
  return constantTimeEqualHex(pinHash, expectedHash);
}

export async function sha256Hex(rawToken: string): Promise<string> {
  const encoder = new TextEncoder();
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode(rawToken));
  return toHex(new Uint8Array(digest));
}

const RECOVERY_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function generateRecoveryCode(): { formatted: string; normalized: string } {
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  let raw = '';
  for (let i = 0; i < 8; i++) {
    raw += RECOVERY_CODE_ALPHABET[bytes[i] % RECOVERY_CODE_ALPHABET.length];
  }
  return {
    formatted: `${raw.slice(0, 4)}-${raw.slice(4)}`,
    normalized: raw,
  };
}

export function normalizeRecoveryCode(input: string): string {
  return input.trim().replace(/[-\s]/g, '').toUpperCase();
}
