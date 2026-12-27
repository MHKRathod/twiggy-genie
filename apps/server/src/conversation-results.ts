import type { AgentConstraints, ConversationResult, ConversationState } from "./types.js";

/** Only this ordering is valid for natural-language positional references. */
export function displayedResults(conversation: ConversationState): ConversationResult[] {
  const search = conversation.lastSearch;
  const byId = new Map((search?.results ?? []).map((item) => [item.dishId, item]));
  return (search?.displayedDishIds ?? []).flatMap((id) => {
    const item = byId.get(id);
    return item ? [item] : [];
  });
}

export function rememberDisplayed(conversation: ConversationState, items: ConversationResult[]) {
  const search = conversation.lastSearch;
  if (!search) return;
  search.displayedDishIds = items.map((item) => item.dishId);
  search.dishId = items[0]?.dishId;
  search.restaurantId = items[0]?.restaurantId;
  search.selectedDishId = undefined;
  search.selectedReason = undefined;
}

export function matchesConstraints(item: ConversationResult, constraints: AgentConstraints): boolean {
  // Query matching is performed by the authoritative MCP search (including fuzzy and spice matching).
  // Do not re-interpret keywords against a narrower display string here.
  return (
    (constraints.exactPrice === undefined || item.price === constraints.exactPrice) &&
    (constraints.maxPrice === undefined || item.price <= constraints.maxPrice) &&
    (constraints.minPrice === undefined || item.price >= constraints.minPrice) &&
    (constraints.exactRating === undefined || item.rating === constraints.exactRating) &&
    (constraints.minRating === undefined || (item.rating ?? -1) >= constraints.minRating) &&
    (constraints.maxEta === undefined || (item.etaMinutes ?? Infinity) <= constraints.maxEta) &&
    !constraints.excludeDishIds?.includes(item.dishId) &&
    !item.allergens?.some((allergen) => constraints.excludeAllergens?.includes(allergen)) &&
    (constraints.diet !== "veg" || item.vegType === "veg") &&
    (constraints.diet !== "eggetarian" || item.vegType === "veg" || item.vegType === "egg") &&
    (constraints.diet !== "jain" || (item.vegType === "veg" && item.jainFriendly === true))
  );
}

export function rankResults(
  results: ConversationResult[],
  ranking: AgentConstraints["ranking"] = "highest_rated",
  tieBreak?: AgentConstraints["tieBreak"],
): ConversationResult[] {
  const unique = [...new Map(results.map((item) => [item.dishId, item])).values()];
  const compare = (a: ConversationResult, b: ConversationResult, key: AgentConstraints["ranking"]) =>
    key === "cheapest"
      ? a.price - b.price
      : key === "fastest"
        ? (a.etaMinutes ?? Number.MAX_SAFE_INTEGER) - (b.etaMinutes ?? Number.MAX_SAFE_INTEGER)
        : (b.rating ?? -1) - (a.rating ?? -1);
  return unique.sort(
    (a, b) =>
      compare(a, b, ranking) ||
      compare(a, b, tieBreak ?? (ranking === "cheapest" ? "highest_rated" : "cheapest")) ||
      a.dishId.localeCompare(b.dishId),
  );
}

export function diverseOptions(sorted: ConversationResult[], count: number): ConversationResult[] {
  const chosen: ConversationResult[] = [];
  const groups = new Set<string>();
  for (const item of sorted) {
    const key = (item.restaurantCuisine ?? item.name.replace(/\s*\(.*\)\s*$/, "")).toLowerCase();
    if (groups.has(key)) continue;
    chosen.push(item);
    groups.add(key);
    if (chosen.length === count) return chosen;
  }
  const ids = new Set(chosen.map((item) => item.dishId));
  return [...chosen, ...sorted.filter((item) => !ids.has(item.dishId))].slice(0, count);
}

const cardinal: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
const ordinals: Record<string, number> = {
  first: 1,
  second: 2,
  third: 3,
  fourth: 4,
  fifth: 5,
  sixth: 6,
  seventh: 7,
  eighth: 8,
  ninth: 9,
  tenth: 10,
};
export function mentionedPosition(text: string): number | undefined {
  const match = text
    .toLowerCase()
    .match(
      /\b(first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|\d{1,2}(?:st|nd|rd|th))\s+(?:one|1|option|dish|result|item)\b|\b(?:option|dish|result|item)\s*(?:#|number\s*)?(\d{1,2})\b/,
    );
  if (!match) return undefined;
  const value = match[1] ?? match[2];
  return ordinals[value] ?? Number.parseInt(value, 10);
}
export function mentionedCount(text: string): number | undefined {
  const words = "one|two|three|four|five|six|seven|eight|nine|ten|\\d{1,2}";
  const match = text.toLowerCase().match(new RegExp(`\\b(${words})\\s+(?:(?:[a-z]+)\\s+){0,4}(?:options|dishes|results|items)\\b`));
  if (!match) return undefined;
  const n = cardinal[match[1]] ?? Number(match[1]);
  return Number.isInteger(n) && n >= 1 && n <= 20 ? n : undefined;
}
export function literalBudget(text: string): number | undefined {
  const match = text.match(
    /\b(?:under|below|within|less than|no more than|not more than|spend more than|at most|up to|budget(?:\s+(?:to|of|is))?|only)\s*(?:₹|rs\.?\s*|inr\s*)?\s*(\d{2,6})\b/i,
  );
  return match ? Number(match[1]) : undefined;
}

export function cleanLabel(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/biriyani|biriani/g, "biryani")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function exactPriceIn(text: string): number | undefined {
  const match = text.match(
    /(?:₹|â‚¹)\s*(\d{1,6})\b|\b(?:costing|priced at|price of|exactly)\s*(?:(?:₹|â‚¹)|rs\.?|inr)?\s*(\d{1,6})\b|\b(\d{1,6})\s*(?:rupees|rupaye|inr)\b/i,
  );
  return match ? Number(match[1] ?? match[2] ?? match[3]) : undefined;
}
function exactRatingIn(text: string): number | undefined {
  const match = text.match(/\b(?:rating|rated)\s*(?:of|at)?\s*([0-5](?:\.\d+)?)\b|\b([0-5]\.\d+)\s*(?:rating|stars?)\b/i);
  return match ? Number(match[1] ?? match[2]) : undefined;
}

type NamedReference = { name?: string; restaurant?: string; price?: number; rating?: number };
export function matchNamed(results: ConversationResult[], reference: NamedReference): ConversationResult[] {
  if (!reference.name && !reference.restaurant && reference.price === undefined && reference.rating === undefined) return [];
  return results.filter(
    (item) =>
      (!reference.name || cleanLabel(item.name).includes(cleanLabel(reference.name))) &&
      (!reference.restaurant || cleanLabel(item.restaurantName ?? "").includes(cleanLabel(reference.restaurant))) &&
      (reference.price === undefined || item.price === reference.price) &&
      (reference.rating === undefined || item.rating === reference.rating),
  );
}

/** Literal identifiers must take precedence over stale or mistaken model references.
 * A named but unresolved/ambiguous request returns explicit=true, never a fallback ID.
 */
export function literalTarget(
  text: string,
  results: ConversationResult[],
): { explicit: boolean; item?: ConversationResult; matches: number } {
  const label = ` ${cleanLabel(text)} `;
  const mentionedPrice = exactPriceIn(text);
  const price = mentionedPrice === literalBudget(text) ? undefined : mentionedPrice;
  const rating = exactRatingIn(text);
  const score = (item: ConversationResult) => {
    const full = cleanLabel(item.name);
    const base = cleanLabel(item.name.replace(/\s*\([^)]*\)\s*$/, ""));
    const generic = new Set(["large", "small", "regular", "special", "combo", "meal", "bowl", "the", "dish"]);
    const tokens = base.split(" ").filter((word) => word.length >= 4 && !generic.has(word));
    const partial = tokens.filter((word) => label.includes(` ${word} `)).length;
    const nameScore =
      full && label.includes(` ${full} `)
        ? full.length + 100
        : base && label.includes(` ${base} `)
          ? base.length + 50
          : partial >= 2
            ? partial
            : 0;
    const restaurant = cleanLabel(item.restaurantName ?? "");
    return { item, nameScore, restaurantHit: Boolean(restaurant && label.includes(` ${restaurant} `)) };
  };
  const scored = results.map(score);
  const maxName = Math.max(0, ...scored.map((entry) => entry.nameScore));
  const restaurantMentioned = scored.some((entry) => entry.restaurantHit);
  const explicit = maxName > 0 || restaurantMentioned || price !== undefined || rating !== undefined;
  if (!explicit) return { explicit: false, matches: 0 };
  if (
    !maxName &&
    !restaurantMentioned &&
    (price !== undefined || rating !== undefined) &&
    !/\b(?:the|that|this)\s+(?:₹|rs\.?|inr)?\s*\d+\s+(?:one|option|item|dish)\b/i.test(text)
  )
    return { explicit: true, matches: 0 };
  const candidates = scored.filter(
    (entry) =>
      (!maxName || entry.nameScore === maxName) &&
      (!restaurantMentioned || entry.restaurantHit) &&
      (price === undefined || entry.item.price === price) &&
      (rating === undefined || entry.item.rating === rating),
  );
  // Price alone is not enough to invent a dish that conflicts with an explicitly described target.
  const unique = [...new Map(candidates.map(({ item }) => [item.dishId, item])).values()];
  return { explicit: true, ...(unique.length === 1 ? { item: unique[0] } : {}), matches: unique.length };
}
