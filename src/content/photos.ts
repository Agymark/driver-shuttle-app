import type { Assignment } from '../domain/types';
import { isInFlight } from '../domain/status';

/**
 * Photos are hot-linked from Unsplash (free to use under the Unsplash
 * License). To use your own images, put files in /public/photos and change
 * `url()` to return `/photos/<name>.jpg`. If an image cannot load (offline),
 * the UI falls back to a plain surface colour.
 */
const BASE = 'https://images.unsplash.com/';

export const PHOTOS = {
  /** Blue city bus on a sunny street. */
  city: 'photo-1728322599305-13a40777968a',
  /** Articulated bus between buildings. */
  coach: 'photo-1742069207576-ef8cf3fab391',
  /** View from the driver's seat. */
  cabin: 'photo-1765707885402-48f09b9b771e',
} as const;

export type PhotoKey = keyof typeof PHOTOS;

export function photoUrl(key: PhotoKey, width = 900): string {
  return `${BASE}${PHOTOS[key]}?w=${width}&q=70&auto=format&fit=crop`;
}

/** The photo that fits a job: cabin view while driving, otherwise by vehicle type. */
export function photoFor(a: Assignment): PhotoKey {
  if (isInFlight(a.status)) return 'cabin';
  return a.type === 'coach_transfer' ? 'coach' : 'city';
}

export const PHOTO_CREDITS = [
  { label: 'Kameron Simpson', href: 'https://unsplash.com/photos/frlYjuC_phI' },
  { label: 'Mario Scheibl', href: 'https://unsplash.com/photos/PjP2GUqqvQg' },
  { label: 'Unsplash contributor', href: 'https://unsplash.com/photos/e98jPC8tXCY' },
] as const;
