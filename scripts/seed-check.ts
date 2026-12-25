import { loadDataset } from "../apps/server/src/data.js";

const dataset = loadDataset();
const perRestaurant = new Map<string, number>();
for (const dish of dataset.dishes) perRestaurant.set(dish.restaurant_id, (perRestaurant.get(dish.restaurant_id) ?? 0) + 1);
const valid =
  dataset.restaurants.length === 120 && dataset.dishes.length === 3000 && [...perRestaurant.values()].every((count) => count === 25);
console.log(
  JSON.stringify(
    {
      valid,
      restaurants: dataset.restaurants.length,
      dishes: dataset.dishes.length,
      restaurantsWith25Dishes: [...perRestaurant.values()].filter((count) => count === 25).length,
    },
    null,
    2,
  ),
);
if (!valid) process.exitCode = 1;
