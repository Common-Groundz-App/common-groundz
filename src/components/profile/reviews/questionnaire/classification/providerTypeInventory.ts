/**
 * Phase 13 Step 3C.1 (Checkpoint A) — provider place-type inventory.
 *
 * Pure data. Maps the type identifiers a place provider returns to a
 * provider-neutral profile family. The review composer never reads provider
 * types directly; it only sees the result of `classifyEntity`.
 *
 * Origins:
 *  - `legacy` — present in Google "Place Types (Legacy)" Table 1 or Table 2,
 *    the API this project calls today. Enforced by test against the lists below.
 *  - `new`    — Places API (New) identifiers kept for forward compatibility.
 *    They are NOT returned today and must be re-verified when that API is adopted.
 *
 * A type that is in neither list is UNKNOWN. Unknown types never select a
 * profile: the resolver falls back to the canonical questionnaire.
 */
import type { ProfileFamilyId } from './profileFamilies';

export type ProviderTypeOrigin = 'legacy' | 'new';

/** Google Place Types (Legacy), Table 1 — searchable place types. */
export const GOOGLE_LEGACY_TABLE_1 = [
  'accounting', 'airport', 'amusement_park', 'aquarium', 'art_gallery', 'atm', 'bakery', 'bank', 'bar',
  'beauty_salon', 'bicycle_store', 'book_store', 'bowling_alley', 'bus_station', 'cafe', 'campground',
  'car_dealer', 'car_rental', 'car_repair', 'car_wash', 'casino', 'cemetery', 'church', 'city_hall',
  'clothing_store', 'convenience_store', 'courthouse', 'dentist', 'department_store', 'doctor', 'drugstore',
  'electrician', 'electronics_store', 'embassy', 'fire_station', 'florist', 'funeral_home', 'furniture_store',
  'gas_station', 'gym', 'hair_care', 'hardware_store', 'hindu_temple', 'home_goods_store', 'hospital',
  'insurance_agency', 'jewelry_store', 'laundry', 'lawyer', 'library', 'light_rail_station', 'liquor_store',
  'local_government_office', 'locksmith', 'lodging', 'meal_delivery', 'meal_takeaway', 'mosque', 'movie_rental',
  'movie_theater', 'moving_company', 'museum', 'night_club', 'painter', 'park', 'parking', 'pet_store',
  'pharmacy', 'physiotherapist', 'plumber', 'police', 'post_office', 'primary_school', 'real_estate_agency',
  'restaurant', 'roofing_contractor', 'rv_park', 'school', 'secondary_school', 'shoe_store', 'shopping_mall',
  'spa', 'stadium', 'storage', 'store', 'subway_station', 'supermarket', 'synagogue', 'taxi_stand',
  'tourist_attraction', 'train_station', 'transit_station', 'travel_agency', 'university', 'veterinary_care', 'zoo',
] as const;

/** Google Place Types (Legacy), Table 2 — additional types returned with details. */
export const GOOGLE_LEGACY_TABLE_2 = [
  'administrative_area_level_1', 'administrative_area_level_2', 'administrative_area_level_3',
  'administrative_area_level_4', 'administrative_area_level_5', 'administrative_area_level_6',
  'administrative_area_level_7', 'archipelago', 'colloquial_area', 'continent', 'country', 'establishment',
  'finance', 'floor', 'food', 'general_contractor', 'geocode', 'health', 'intersection', 'landmark', 'locality',
  'natural_feature', 'neighborhood', 'place_of_worship', 'plus_code', 'point_of_interest', 'political',
  'post_box', 'postal_code', 'postal_code_prefix', 'postal_code_suffix', 'postal_town', 'premise', 'room',
  'route', 'street_address', 'street_number', 'sublocality', 'sublocality_level_1', 'sublocality_level_2',
  'sublocality_level_3', 'sublocality_level_4', 'sublocality_level_5', 'subpremise', 'town_square',
] as const;

/**
 * Domain types per family, in subtype-priority order (the first matching entry
 * names `resolvedSubtype`; provider array order is never used). A family that is
 * selected by category only (e.g. haircare) has no provider types and is absent.
 */
const FAMILY_TYPES: Partial<Record<Exclude<ProfileFamilyId, 'general'>, { legacy: readonly string[]; new: readonly string[] }>> = {
  dining: {
    legacy: ['restaurant', 'cafe', 'bakery', 'bar', 'meal_takeaway', 'meal_delivery'],
    new: ['coffee_shop', 'fast_food_restaurant', 'pizza_restaurant', 'steak_house', 'sandwich_shop', 'ice_cream_shop', 'pub', 'wine_bar'],
  },
  lodging: {
    legacy: ['lodging'],
    new: ['hotel', 'resort_hotel', 'motel', 'bed_and_breakfast', 'guest_house', 'hostel', 'inn'],
  },
  grooming: {
    legacy: ['hair_care', 'beauty_salon', 'spa'],
    new: ['hair_salon', 'barber_shop', 'nail_salon'],
  },
  fitness: { legacy: ['gym'], new: ['fitness_center', 'yoga_studio', 'sports_complex'] },
  culture: { legacy: ['museum', 'art_gallery', 'library'], new: [] },
  worship: { legacy: ['place_of_worship', 'church', 'hindu_temple', 'mosque', 'synagogue'], new: [] },
  // Legacy has no garden type: botanical gardens arrive as `park`. The two `new`
  // garden types are not returned today.
  outdoors: { legacy: ['park'], new: ['botanical_garden', 'garden'] },
  // Recognised on purpose (not neutral): beside `park` they cause a conflict.
  nature_camping: { legacy: ['campground', 'rv_park', 'natural_feature'], new: ['national_park'] },
  entertainment: {
    legacy: ['movie_theater', 'amusement_park', 'bowling_alley', 'stadium', 'casino', 'zoo', 'aquarium', 'night_club'],
    new: [],
  },
  retail: {
    legacy: [
      'shopping_mall', 'supermarket', 'department_store', 'clothing_store', 'electronics_store', 'convenience_store',
      'book_store', 'shoe_store', 'jewelry_store', 'furniture_store', 'home_goods_store', 'hardware_store',
      'bicycle_store', 'pet_store', 'liquor_store', 'florist', 'movie_rental',
    ],
    new: [],
  },
  transit: {
    legacy: ['airport', 'train_station', 'subway_station', 'bus_station', 'light_rail_station', 'transit_station', 'taxi_stand'],
    new: [],
  },
  health: {
    legacy: ['hospital', 'doctor', 'dentist', 'pharmacy', 'drugstore', 'physiotherapist', 'veterinary_care'],
    new: [],
  },
  automotive: { legacy: ['car_dealer', 'car_rental', 'car_repair', 'car_wash', 'gas_station', 'parking'], new: [] },
  local_services: {
    legacy: [
      'accounting', 'lawyer', 'insurance_agency', 'real_estate_agency', 'travel_agency', 'electrician', 'plumber',
      'painter', 'locksmith', 'roofing_contractor', 'general_contractor', 'moving_company', 'storage', 'laundry',
      'funeral_home', 'bank', 'atm',
    ],
    new: [],
  },
  education: { legacy: ['school', 'primary_school', 'secondary_school', 'university'], new: [] },
  civic: {
    legacy: ['city_hall', 'courthouse', 'embassy', 'fire_station', 'police', 'post_office', 'local_government_office', 'cemetery'],
    new: [],
  },
};

/**
 * Recognised types that carry no domain meaning: generic markers and address
 * components. They are dropped before matching and never cause a conflict.
 */
export const NEUTRAL_PROVIDER_TYPES: ReadonlySet<string> = new Set<string>([
  'establishment', 'point_of_interest', 'food', 'store', 'health', 'finance', 'tourist_attraction', 'landmark',
  ...GOOGLE_LEGACY_TABLE_2.filter(
    (t) => !['place_of_worship', 'natural_feature', 'general_contractor'].includes(t),
  ),
]);

export interface ProviderTypeEntry {
  family: Exclude<ProfileFamilyId, 'general'>;
  origin: ProviderTypeOrigin;
  /** Position inside the family; lower wins when naming the subtype. */
  rank: number;
}

function buildInventory(): ReadonlyMap<string, ProviderTypeEntry> {
  const map = new Map<string, ProviderTypeEntry>();
  for (const [family, lists] of Object.entries(FAMILY_TYPES) as [Exclude<ProfileFamilyId, 'general'>, typeof FAMILY_TYPES[keyof typeof FAMILY_TYPES]][]) {
    let rank = 0;
    for (const origin of ['legacy', 'new'] as const) {
      for (const type of lists[origin]) {
        if (map.has(type) || NEUTRAL_PROVIDER_TYPES.has(type)) {
          throw new Error(`Provider type "${type}" is declared more than once`);
        }
        map.set(type, { family, origin, rank: rank++ });
      }
    }
  }
  return map;
}

export const PROVIDER_TYPE_INVENTORY: ReadonlyMap<string, ProviderTypeEntry> = buildInventory();

export type ProviderTypeLookup =
  | { kind: 'domain'; type: string; entry: ProviderTypeEntry }
  | { kind: 'neutral'; type: string }
  | { kind: 'unknown'; type: string };

export function lookupProviderType(raw: string): ProviderTypeLookup {
  const type = raw.trim().toLowerCase();
  const entry = PROVIDER_TYPE_INVENTORY.get(type);
  if (entry) return { kind: 'domain', type, entry };
  if (NEUTRAL_PROVIDER_TYPES.has(type)) return { kind: 'neutral', type };
  return { kind: 'unknown', type };
}
