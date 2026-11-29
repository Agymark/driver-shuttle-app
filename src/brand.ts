import type { ThemePreference } from './domain/types';

/**
 * BRAND CONFIG - name, contact and defaults in one place.
 * Colours, fonts and shapes live in src/styles/tokens.css.
 * All visible text lives in src/content/copy.ts.
 */
export const BRAND = {
  name: 'Waybill',
  tagline: 'Your day on the road, at a glance.',
  /** Fictional number (UK drama range). Replace with the operator's real one. */
  dispatcherPhone: '+44 20 7946 0123',
  defaultTheme: 'dark' as ThemePreference,
  /** Browser bar colour per theme; keep in sync with --theme-bg in tokens.css. */
  themeColor: { dark: '#0D0E0F', light: '#F2EEE3' },
} as const;
