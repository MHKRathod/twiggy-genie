import type { Allergen, Diet } from "../../../packages/contracts/src/index.js";
import type { Dish, Restaurant, User } from "./types.js";

const CITY_COORDS: Record<string, [number, number]> = {
  Bengaluru: [12.9716, 77.5946],
  Mumbai: [19.076, 72.8777],
  Delhi: [28.6139, 77.209],
  Hyderabad: [17.385, 78.4867],
  Chennai: [13.0827, 80.2707],
  Pune: [18.5204, 73.8567],
};
export type SafetyResult = { ok: true } | { ok: false; code: string; message: string; details?: Record<string, unknown> };

export function dietAllows(diet: Diet, dish: Dish): boolean {
  if (diet === "veg") return dish.veg_type === "veg";
  if (diet === "jain") return dish.veg_type === "veg" && dish.jain_friendly;
  if (diet === "eggetarian") return dish.veg_type === "veg" || dish.veg_type === "egg";
  return true;
}

export function checkDish(user: User, dish: Dish): SafetyResult {
  const conflicts = user.allergens.filter((allergen) => dish.allergens.includes(allergen));
  if (conflicts.length)
    return {
      ok: false,
      code: "ALLERGEN_CONFLICT",
      message: "Dish conflicts with the user allergen profile.",
      details: { allergens: conflicts },
    };
  if (!dietAllows(user.diet, dish))
    return { ok: false, code: "DIET_CONFLICT", message: "Dish does not match the user diet or Jain requirements." };
  return { ok: true };
}

export function getReferenceCoordinates(user: User): [number, number] {
  const cityCenter = CITY_COORDS[user.city];
  if (user.latitude === undefined || user.longitude === undefined) return cityCenter ?? [0, 0];
  if (!cityCenter) return [user.latitude, user.longitude];
  // Profile coordinates can outlive a city change. Do not calculate a cross-country
  // ETA from stale coordinates; use the selected city's documented center instead.
  return haversineKm(user.latitude, user.longitude, cityCenter[0], cityCenter[1]) <= 50 ? [user.latitude, user.longitude] : cityCenter;
}

export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const radius = 6371;
  const radians = (value: number) => (value * Math.PI) / 180;
  const dLat = radians(lat2 - lat1);
  const dLng = radians(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(radians(lat1)) * Math.cos(radians(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * radius * Math.asin(Math.sqrt(a));
}

export function estimateEta(
  user: User,
  restaurant: Restaurant,
  prepMinutes: number,
  speedKmh = Number(process.env.TRAVEL_SPEED_KMH ?? 25),
): number {
  const [userLat, userLng] = getReferenceCoordinates(user);
  const distance = haversineKm(userLat, userLng, restaurant.lat, restaurant.lng);
  return prepMinutes + Math.ceil((distance / Math.max(speedKmh, 1)) * 60);
}

export function effectiveBudget(user: User, override?: number): number | undefined {
  return override ?? user.budget;
}
export function checkBudget(user: User, total: number, override?: number): SafetyResult {
  const budget = effectiveBudget(user, override);
  if (budget !== undefined && total > budget)
    return { ok: false, code: "BUDGET_EXCEEDED", message: "Cart total exceeds the applicable budget.", details: { total, budget } };
  return { ok: true };
}
