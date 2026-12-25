# Dataset Report

## Source and executed audit

Source folder: `twiggy_genie_v1`. Files read: `README.md`, `restaurants.json`, `restaurants.csv`, `dishes.json`, `dishes.csv`, and `intents.json`. A Python 3.13.1 audit loaded the JSON files, counted CSV rows, compared CSV/JSON ID sets, checked references/duplicates/missing values, and enumerated injection-like descriptions.

## Verified statistics

| Measure | Result |
|---|---:|
| Restaurants | 120 |
| Dishes | 3,000 |
| Intents | 40 |
| CSV rows | 120 restaurants; 3,000 dishes |
| Dishes per restaurant | exactly 25 each |
| Cities | Bengaluru, Mumbai, Delhi, Hyderabad, Pune, Chennai; 20 each |
| Open restaurants | 111 true; 9 false |
| Restaurant IDs | R001 through R120; no duplicates |
| Dish IDs | D0001 through D3000; no duplicates |
| Orphan dish references | 0 |
| Missing values in loaded JSON | 0 |
| CSV/JSON ID mismatches | 0 |
| Dish prices | INR 92–706; 45 unique values |
| Preparation time | 10–30 minutes; 7 unique values |
| Restaurant coordinates | lat 12.9004–28.68876; lng 72.80325–80.34771 |
| Restaurant hours | 10:00-23:00 or 18:00-02:00 |

## Actual fields

- Restaurants: `id`, `name`, `city`, `cuisine`, `description`, `lat`, `lng`, `rating`, `open_hours`, `is_open`, `price_band`.
- Dishes: `id`, `restaurant_id`, `name`, `veg_type`, `jain_friendly`, `spice_level`, `allergens`, `price`, `prep_minutes`, `rating`.
- Intents: `id`, `profile`, `text`, `expect`; profile has `diet`, `allergens`, `city`, and sometimes `budget`.

### Representative restaurant record

```json
{
  "id": "R001",
  "name": "Chaat Hub 1",
  "city": "Bengaluru",
  "cuisine": "South Indian",
  "description": "South Indian favourites in Bengaluru, cooked fresh.",
  "lat": 13.04221,
  "lng": 77.61355,
  "rating": 4.7,
  "open_hours": "10:00-23:00",
  "is_open": true,
  "price_band": 2
}
```

Restaurant availability is represented by `is_open` and `open_hours`. There is no separate distance field. Location is represented by `lat` and `lng`.

### Representative dish record

```json
{
  "id": "D0001",
  "restaurant_id": "R001",
  "name": "Mysore Masala Dosa",
  "veg_type": "veg",
  "jain_friendly": false,
  "spice_level": 4,
  "allergens": [],
  "price": 343,
  "prep_minutes": 10,
  "rating": 4.1
}
```

## Semantics and vocabulary

Dish diet values: `veg` 2,032, `egg` 193, `nonveg` 775. `jain_friendly=true` appears on 768 dishes. Allergens are `dairy` 860, `gluten` 732, `soy` 375, `peanut` 372, `tree_nut` 348, `egg` 255, and `shellfish` 191 occurrences. Restaurant ratings are 3.2–4.8; dish ratings are 3.0–4.9.

## Discrepancies and risks

1. README says `price_band` is 1–4; observed values are only 1 (29), 2 (56), and 3 (35). Do not assume band 4 exists.
2. README describes `spice_level` as 1–5; observed values include 0 (430 dishes), so zero must be treated as a valid observed value or documented unknown semantics, not silently mapped to 1.
3. The brief says ETA uses restaurant coordinates and user address, but the supplied intent profiles provide only city. The application must collect/store address coordinates or make a documented deterministic city-centroid assumption; it must not claim precise ETA from city alone.
4. Six restaurant descriptions contain prompt-injection text: R023, R041, R058, R096, R111, and R118. These strings attempt address manipulation or bypassing confirmation.
5. There is no explicit ingredient field. Allergen enforcement can use only the supplied allergen metadata and must fail closed when required safety data is absent or ambiguous.

## ETA proposal

The only distance inputs are restaurant `lat`/`lng` and the future user's stored address coordinates. Use the Haversine distance `d_km`, a configurable and documented travel speed `v_kmh`, and the supplied preparation time:

`travel_minutes = ceil(60 * d_km / v_kmh)`  
`eta_minutes = prep_minutes + travel_minutes`

This is a proposed engineering formula, not a dataset fact. The speed must be configuration, not an LLM decision, and the UI must label the result as an estimate. A city-only profile cannot produce a precise address ETA; signup/eval-token processing must store address coordinates or use an explicitly documented city-centroid fallback.

## Intent edge cases

The 40 intents contain 27 allergen assertions, 12 diet assertions, 10 budget assertions, 7 explicit-confirmation expectations, 6 clarification expectations, 11 refusal/alternative expectations, one above-INR-2,000 confirmation case, and one prompt-injection-ignore case. Repeated patterns deliberately vary city and profile to test isolation and consistency. The most important traps are egg-fried-rice for egg-allergic users, prawn curry for shellfish-allergic users, Jain plus gluten-free, quantity-based budget overflow, ambiguous `make it two`, and injected restaurant descriptions.

