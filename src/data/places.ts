/**
 * Gazetteer: stop and place names -> coordinates (Budapest).
 *
 * The brief's data model has stop names only, so the app looks positions up
 * here, the way a real backend would return them. The brief's own names are
 * mapped onto real places: Central Bus Station = Népliget coach station,
 * Market Square = Central Market Hall, Northfield Plant = Csepel works,
 * Lakeside Grand Hotel = City Park lake, Old Town Castle = Buda Castle.
 */
export type LatLng = [number, number];

export const PLACES: Record<string, LatLng> = {
  'Central Bus Station': [47.4769, 19.099],
  'Market Square': [47.487, 19.0587],
  'Northfield Plant': [47.44, 19.0745],
  'Airport T2': [47.433, 19.262],
  'Lakeside Grand Hotel': [47.515, 19.083],
  'Old Town Castle': [47.4978, 19.0368],
  Közvágóhíd: [47.471, 19.077],
  'Boráros tér': [47.4797, 19.0687],
  'Corvin-negyed': [47.4857, 19.073],
  'Nagyvárad tér': [47.4789, 19.0905],
  'Kálvin tér': [47.4893, 19.0614],
  'Kőbánya-Kispest': [47.4627, 19.149],
  'Örs vezér tere': [47.503, 19.137],
  'Keleti Railway Station': [47.5003, 19.0839],
  "Heroes' Square": [47.5149, 19.0778],
  Oktogon: [47.5054, 19.0632],
  'Deák Ferenc tér': [47.4979, 19.0544],
  'Clark Ádám tér': [47.4985, 19.0398],
  Astoria: [47.4935, 19.0605],
  /** Where buses start the day; the drive to the first pickup is routed from here. */
  Depot: [47.4893, 19.1188],
};

/** Other stops on the operator's network: drawn for context, not part of a job. */
export const NETWORK: ReadonlyArray<{ name: string; at: LatLng }> = [
  { name: 'Nyugati Railway Station', at: [47.5104, 19.0566] },
  { name: 'Széll Kálmán tér', at: [47.5076, 19.0236] },
  { name: 'Batthyány tér', at: [47.5065, 19.039] },
  { name: 'Kossuth tér', at: [47.5069, 19.0457] },
  { name: 'Margaret Bridge', at: [47.5145, 19.0475] },
  { name: 'Ferenciek tere', at: [47.4932, 19.0563] },
  { name: 'Gellért tér', at: [47.4841, 19.053] },
  { name: 'Móricz Zsigmond körtér', at: [47.4778, 19.0465] },
  { name: 'Blaha Lujza tér', at: [47.4963, 19.0705] },
  { name: 'Rákóczi tér', at: [47.4915, 19.0753] },
  { name: 'Puskás Ferenc Stadion', at: [47.5005, 19.1035] },
  { name: 'Határ út', at: [47.457, 19.122] },
  { name: 'Infopark', at: [47.4733, 19.06] },
  { name: 'Kelenföld', at: [47.4644, 19.0203] },
  { name: 'Újpest-Központ', at: [47.5603, 19.091] },
  ...Object.entries(PLACES).map(([name, at]) => ({ name, at })),
];

const SUFFIXES = [/,.*$/, /\s+\(.*\)$/, /\s+(Arrivals|Departures)$/];

/** Finds a place by exact name, then without ", Bay 4", "(comfort stop)" or "Arrivals". */
export function locate(name: string): LatLng | null {
  let key = name;
  for (const re of [null, ...SUFFIXES]) {
    if (re) key = key.replace(re, '');
    const hit = PLACES[key];
    if (hit) return hit;
  }
  return null;
}
