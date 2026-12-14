import { ConvexError } from 'convex/values';

export const ALLOWED_CATEGORY_SLUGS = ['cafe', 'bocaditos', 'pizzas', 'bebidas'] as const;
export const DEFAULT_CURRENCY = 'CUP';
export const FEATURED_SECTION_KEY = 'especialidades';

export function requireNonEmptyString(
  value: string,
  fieldName: string,
  maxLength = 500
): string {
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    throw new ConvexError({
      code: 'INVALID_ARGUMENT',
      message: `El campo "${fieldName}" no puede estar vacío.`,
    });
  }
  if (trimmed.length > maxLength) {
    throw new ConvexError({
      code: 'INVALID_ARGUMENT',
      message: `El campo "${fieldName}" excede el máximo de ${maxLength} caracteres.`,
    });
  }
  return trimmed;
}

export function normalizeOptionalString(
  value: string | undefined,
  fieldName: string,
  maxLength = 250
): string | undefined {
  if (value === undefined) return undefined;
  const trimmed = value.trim();
  if (trimmed.length === 0) return undefined;
  if (trimmed.length > maxLength) {
    throw new ConvexError({
      code: 'INVALID_ARGUMENT',
      message: `El campo "${fieldName}" excede el máximo de ${maxLength} caracteres.`,
    });
  }
  return trimmed;
}

export function requirePositiveNumber(value: number, fieldName: string): number {
  if (!Number.isFinite(value) || value <= 0) {
    throw new ConvexError({
      code: 'INVALID_ARGUMENT',
      message: `El campo "${fieldName}" debe ser un número mayor que 0.`,
    });
  }
  return value;
}

export function requirePositiveInteger(value: number, fieldName: string): number {
  if (!Number.isInteger(value) || value <= 0) {
    throw new ConvexError({
      code: 'INVALID_ARGUMENT',
      message: `El campo "${fieldName}" debe ser un entero positivo.`,
    });
  }
  return value;
}

export function requireSortOrder(value: number, fieldName = 'sortOrder'): number {
  if (!Number.isInteger(value) || value < 0) {
    throw new ConvexError({
      code: 'INVALID_ARGUMENT',
      message: `El campo "${fieldName}" debe ser un entero mayor o igual a 0.`,
    });
  }
  return value;
}

export function validateSlug(slug: string, fieldName = 'slug'): string {
  const normalized = slug.trim().toLowerCase();
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(normalized)) {
    throw new ConvexError({
      code: 'INVALID_ARGUMENT',
      message: `El campo "${fieldName}" debe usar formato slug en minúsculas (letras, números y guiones).`,
    });
  }
  return normalized;
}

export function parseTime24ToMinutes(time24: string, fieldName: string): number {
  const trimmed = time24.trim();
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(trimmed);
  if (!match) {
    throw new ConvexError({
      code: 'INVALID_ARGUMENT',
      message: `El campo "${fieldName}" debe tener formato 24h HH:MM (ej. "08:30" o "18:00").`,
    });
  }
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  return hours * 60 + minutes;
}

export function formatMinutes12h(totalMinutes: number): string {
  const hour24 = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  const period = hour24 >= 12 ? 'pm' : 'am';
  const hour12 = hour24 === 0 ? 12 : hour24 > 12 ? hour24 - 12 : hour24;
  return `${hour12}:${mins.toString().padStart(2, '0')} ${period}`;
}

export function validateSafeImageRef(ref: string, fieldName: string): string {
  const trimmed = requireNonEmptyString(ref, fieldName, 600);
  const lower = trimmed.toLowerCase();
  if (
    lower.startsWith('javascript:') ||
    lower.startsWith('data:') ||
    lower.startsWith('vbscript:')
  ) {
    throw new ConvexError({
      code: 'INVALID_ARGUMENT',
      message: `La referencia de imagen en "${fieldName}" usa un esquema no permitido.`,
    });
  }
  const isAllowedRelative =
    trimmed.startsWith('src/') || trimmed.startsWith('/') || trimmed.startsWith('assets/');
  const isAllowedHttp = lower.startsWith('https://') || lower.startsWith('http://');
  if (!isAllowedRelative && !isAllowedHttp) {
    throw new ConvexError({
      code: 'INVALID_ARGUMENT',
      message: `La referencia de imagen en "${fieldName}" debe ser una ruta de activo local o URL http(s).`,
    });
  }
  return trimmed;
}

export function validatePhoneDigits(phone: string, fieldName: string): string {
  const digits = phone.replace(/[\s\-()+]/g, '');
  if (!/^\d{6,15}$/.test(digits)) {
    throw new ConvexError({
      code: 'INVALID_ARGUMENT',
      message: `El campo "${fieldName}" debe contener entre 6 y 15 dígitos.`,
    });
  }
  return digits;
}

export function validateHttpUrl(url: string, fieldName: string): string {
  const trimmed = requireNonEmptyString(url, fieldName, 600);
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new ConvexError({
      code: 'INVALID_ARGUMENT',
      message: `El campo "${fieldName}" no es una URL válida.`,
    });
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new ConvexError({
      code: 'INVALID_ARGUMENT',
      message: `El campo "${fieldName}" debe usar protocolo http o https.`,
    });
  }
  return trimmed;
}
