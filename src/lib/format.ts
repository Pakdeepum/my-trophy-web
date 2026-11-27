import type { Language } from '@/types/api';

const localeByLanguage: Record<Language, string> = {
  th: 'th-TH',
  en: 'en-US',
};

/**
 * Distance in kilometers with up to 2 decimals, e.g. "5.62".
 */
export function FormatDistanceKm(meters: number, language: Language): string {
  return new Intl.NumberFormat(localeByLanguage[language], {
    maximumFractionDigits: 2,
  }).format(meters / 1000);
}

/**
 * Date and time in the UI language.
 */
export function FormatDateTime(isoDate: string, language: Language): string {
  return new Intl.DateTimeFormat(localeByLanguage[language], {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(isoDate));
}

/**
 * Number with a fixed count of decimals.
 */
export function FormatDecimal(value: number, language: Language, digits: number): string {
  return new Intl.NumberFormat(localeByLanguage[language], {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(value);
}

/**
 * Integer with thousands separators.
 */
export function FormatCount(value: number, language: Language): string {
  return new Intl.NumberFormat(localeByLanguage[language]).format(value);
}
