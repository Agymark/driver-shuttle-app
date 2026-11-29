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
  /** 'system' follows the phone: light by day, dark at night (night-mode phones). */
  /** Minutes before pickup the driver should set off (traffic is added on top). */
  departureLeadMin: 15,
  defaultTheme: 'system' as ThemePreference,
  /** Browser bar colour per theme; keep in sync with --theme-bg in tokens.css. */
  themeColor: { dark: '#060E1A', light: '#F1F4F9' },
} as const;
