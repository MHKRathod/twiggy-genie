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
  "new",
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
    .replace(/[âÃ][^\s]*/g, " ")
    .replace(/biriyani|biriyani|biriani/g, "biryani")
    .replace(/chiken|chikn/g, "chicken")
    .replace(/dosaas/g, "dosa")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function editDistance(left: string, right: string) {
  const row = Array.from({ length: right.length + 1 }, (_, index) => index);
  for (let i = 1; i <= left.length; i += 1) {
    let diagonal = row[0];
    row[0] = i;
    for (let j = 1; j <= right.length; j += 1) {
      const above = row[j];
      row[j] = left[i - 1] === right[j - 1] ? diagonal : Math.min(diagonal + 1, row[j] + 1, row[j - 1] + 1);
      diagonal = above;
    }
  }
  return row[right.length];
}

function fuzzyTokenMatch(term: string, candidate: string) {
  if (candidate === term || candidate.includes(term) || term.includes(candidate)) return true;
  if (term.length < 4 || candidate.length < 4) return false;
  const distance = editDistance(term, candidate);
  return distance <= (term.length >= 8 ? 2 : 1) && distance / Math.max(term.length, candidate.length) <= 0.34;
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
    .filter(
      (term) =>
        term &&
        !searchStopWords.has(term) &&
        !Array.from(searchStopWords).some((stop) => term.length >= 4 && editDistance(term, stop) <= 2),
    );
  return terms.join(" ") || undefined;
}

export function searchScore(query: string | undefined, restaurant: Restaurant, dish: Dish) {
  if (!query?.trim()) return 0;
  const alternatives = query
    .split(/\s*\|\s*|\s+or\s+/i)
    .map((part) => normalizeSearchText(part))
    .filter(Boolean);
  if (alternatives.length > 1) {
    const score = Math.max(...alternatives.map((alternative) => searchScore(alternative, restaurant, dish) ?? -Infinity));
    return Number.isFinite(score) ? score : null;
  }
  const normalizedQuery = alternatives[0] ?? normalizeSearchText(query);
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
    } else if (dishAndCuisine.split(" ").some((candidate) => fuzzyTokenMatch(comparableTerm, candidate)))
      score += normalizeSearchText(dish.name)
        .split(" ")
        .some((candidate) => fuzzyTokenMatch(comparableTerm, candidate))
        ? 4
        : 2;
    else if (terms.length > 1 && restaurantName.includes(normalizedQuery)) score += 1;
    else return null;
  }
  if (normalizedQuery && normalizeSearchText(dish.name).includes(normalizedQuery)) score += 5;
  return score;
}
