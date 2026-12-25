import type { Dish, Restaurant } from "./types.js";

const searchStopWords = new Set([
  "a",
  "am",
  "an",
  "and",
  "anything",
  "can",
  "dinner",
  "first",
  "find",
  "for",
  "food",
  "get",
  "give",
  "hi",
  "hello",
  "hey",
  "i",
  "in",
  "it",
  "lunch",
  "make",
  "me",
  "menu",
  "nice",
  "now",
  "of",
  "office",
  "one",
  "order",
  "please",
  "recommend",
  "restaurant",
  "restaurants",
  "show",
  "something",
  "some",
  "the",
  "to",
  "two",
  "want",
  "with",
  "would",
  "like",
  "light",
]);

export function normalizeSearchText(value: string) {
  return value
    .normalize("NFKD")
    .toLowerCase()
    .replace(/biriyani/g, "biryani")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function extractSearchQuery(value: string) {
  const withoutConstraints = value
    .toLowerCase()
    .replace(/\b(?:under|below|within|less than|budget(?:\s+of)?)\s*(?:₹|rs\.?|inr\s*)?\d{2,6}\b/gi, " ")
    .replace(/\b(?:that\s+)?arriv(?:e|es)\s+in\s+\d+\s*(?:minutes?|mins?)?\b/gi, " ")
    .replace(/\b\d+\b/g, " ")
    .replace(/\b(?:no|without|exclude|excluding)\s+[a-z_]+(?:[- ]free)?\b/gi, " ")
    .replace(/\b(?:dairy|egg|gluten|peanut|shellfish|soy|tree\s*nut)[- ]free\b/gi, " ")
    .replace(/\b(?:bengaluru|mumbai|delhi|hyderabad|chennai|pune)\b/gi, " ")
    .replace(/\b(?:vegetarian|veg|jain|eggetarian|non[- ]?veg|food|dish|dishes|cuisine|meal)\b/gi, " ");
  const terms = normalizeSearchText(withoutConstraints)
    .split(" ")
    .filter((term) => term && !searchStopWords.has(term));
  return terms.join(" ") || undefined;
}

export function searchScore(query: string | undefined, restaurant: Restaurant, dish: Dish) {
  if (!query?.trim()) return 0;
  const normalizedQuery = normalizeSearchText(query);
  const terms = normalizedQuery.split(" ").filter(Boolean);
  const dishAndCuisine = normalizeSearchText(`${dish.name} ${restaurant.cuisine}`);
  const restaurantName = normalizeSearchText(restaurant.name);
  let score = 0;
  for (const term of terms) {
    const comparableTerm = term.endsWith("ies")
      ? `${term.slice(0, -3)}y`
      : term.endsWith("s") && term.length > 3
        ? term.slice(0, -1)
        : term;
    if (comparableTerm === "spicy") {
      if (dish.spice_level < 4) return null;
      score += 3;
    } else if (dishAndCuisine.includes(comparableTerm)) score += normalizeSearchText(dish.name).includes(comparableTerm) ? 4 : 2;
    else if (terms.length > 1 && restaurantName.includes(normalizedQuery)) score += 1;
    else return null;
  }
  if (normalizedQuery && normalizeSearchText(dish.name).includes(normalizedQuery)) score += 5;
  return score;
}
