/**
 * The sign-in photo, hot-linked from Unsplash (free under the Unsplash
 * License, credited in Profile). To use your own, put a file in /public and
 * return its path from photoUrl(). If it cannot load, a navy surface shows.
 */
export const PHOTOS = {
  /** Blue city bus on a sunny street (Kameron Simpson). */
  city: 'photo-1728322599305-13a40777968a',
} as const;

export type PhotoKey = keyof typeof PHOTOS;

export function photoUrl(key: PhotoKey, width = 1200): string {
  return `https://images.unsplash.com/${PHOTOS[key]}?w=${width}&q=70&auto=format&fit=crop`;
}

export const PHOTO_CREDITS = [{ label: 'Kameron Simpson', href: 'https://unsplash.com/photos/frlYjuC_phI' }] as const;
