import { MongoClient, type Db } from "mongodb";
import type { Dataset } from "./data.js";

/** Production dataset adapter. Domain tests intentionally use MemoryStore when no Atlas URI is available. */
export class MongoPersistenceAdapter {
  private constructor(
    private readonly client: MongoClient,
    readonly db: Db,
  ) {}

  static async connect(uri: string, databaseName: string) {
    const client = new MongoClient(uri, { appName: "twiggy-genie" });
    await client.connect();
    const adapter = new MongoPersistenceAdapter(client, client.db(databaseName));
    await adapter.ensureIndexes();
    return adapter;
  }

  async ensureIndexes() {
    await Promise.all([
      this.db.collection("restaurants").createIndex({ id: 1 }, { unique: true }),
      this.db.collection("dishes").createIndex({ id: 1 }, { unique: true }),
      this.db.collection("dishes").createIndex({ restaurant_id: 1 }),
      this.db.collection("users").createIndex({ email: 1 }, { unique: true }),
      this.db.collection("carts").createIndex({ userId: 1 }, { unique: true }),
      this.db.collection("confirmations").createIndex({ id: 1 }, { unique: true }),
      this.db.collection("confirmations").createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
      this.db.collection("orders").createIndex({ userId: 1, createdAt: -1 }),
      this.db.collection("orders").createIndex({ idempotencyKey: 1 }, { unique: true }),
    ]);
  }

  async seed(dataset: Dataset) {
    const restaurants = this.db.collection("restaurants");
    const dishes = this.db.collection("dishes");
    if (dataset.restaurants.length !== 120 || dataset.dishes.length !== 3000)
      throw new Error("Refusing to seed an unexpected dataset size.");
    await restaurants.bulkWrite(
      dataset.restaurants.map((restaurant) => ({
        updateOne: { filter: { id: restaurant.id }, update: { $set: restaurant }, upsert: true },
      })),
      { ordered: false },
    );
    await dishes.bulkWrite(
      dataset.dishes.map((dish) => ({ updateOne: { filter: { id: dish.id }, update: { $set: dish }, upsert: true } })),
      { ordered: false },
    );
    return { restaurants: dataset.restaurants.length, dishes: dataset.dishes.length, idempotent: true };
  }

  async ping() {
    await this.db.command({ ping: 1 });
    return true;
  }
  async close() {
    await this.client.close();
  }
}
