import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { Dish, Restaurant } from "./types.js";

export type Dataset = {
  restaurants: Restaurant[];
  dishes: Dish[];
  restaurantsById: Map<string, Restaurant>;
  dishesById: Map<string, Dish>;
};

export function loadDataset(datasetDir = process.env.DATASET_DIR ?? "twiggy_genie_v1"): Dataset {
  const base = resolve(datasetDir);
  const restaurants = JSON.parse(readFileSync(resolve(base, "restaurants.json"), "utf8")) as Restaurant[];
  const dishes = JSON.parse(readFileSync(resolve(base, "dishes.json"), "utf8")) as Dish[];
  const restaurantsById = new Map(restaurants.map((restaurant) => [restaurant.id, restaurant]));
  const dishesById = new Map(dishes.map((dish) => [dish.id, dish]));
  if (restaurants.length !== 120 || dishes.length !== 3000)
    throw new Error(`Dataset count mismatch: ${restaurants.length}/${dishes.length}`);
  for (const dish of dishes) if (!restaurantsById.has(dish.restaurant_id)) throw new Error(`Orphan dish ${dish.id}`);
  return { restaurants, dishes, restaurantsById, dishesById };
}
