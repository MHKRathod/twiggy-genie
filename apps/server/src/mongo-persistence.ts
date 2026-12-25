import { MongoClient, type Db } from "mongodb";
import type { Dataset } from "./data.js";
import type { PersistentStoreHooks, MemoryStore } from "./store.js";
import type { Approval, Cart, Confirmation, ConversationState, Order, User } from "./types.js";

/** Production dataset adapter. Domain tests intentionally use MemoryStore when no Atlas URI is available. */
export class MongoPersistenceAdapter implements PersistentStoreHooks {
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
      this.db.collection("approvals").createIndex({ nonce: 1 }, { unique: true }),
      this.db.collection("approvals").createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
      this.db.collection("orders").createIndex({ userId: 1, createdAt: -1 }),
      this.db.collection("orders").createIndex({ idempotencyKey: 1 }, { unique: true }),
      this.db.collection("conversations").createIndex({ id: 1, userId: 1 }, { unique: true }),
      this.db.collection("conversations").createIndex({ userId: 1, updatedAt: -1 }),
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

  private async replace(collection: string, key: string, value: Record<string, unknown>) {
    await this.db.collection(collection).replaceOne({ [key]: value[key] }, value, { upsert: true });
  }

  async persistUser(user: User) {
    await this.replace("users", "id", user as unknown as Record<string, unknown>);
  }
  async persistCart(cart: Cart) {
    const filter =
      cart.version === 0 ? { id: cart.id, userId: cart.userId } : { id: cart.id, userId: cart.userId, version: cart.version - 1 };
    const result = await this.db.collection<Cart>("carts").replaceOne(filter, cart, { upsert: cart.version === 0 });
    if (!result.matchedCount && !result.upsertedCount) throw new Error("CART_VERSION_CONFLICT");
  }
  async persistConfirmation(confirmation: Confirmation) {
    await this.replace("confirmations", "id", confirmation as unknown as Record<string, unknown>);
  }
  async persistApproval(approval: Approval) {
    await this.replace("approvals", "nonce", approval as unknown as Record<string, unknown>);
  }
  async persistOrder(order: Order) {
    await this.replace("orders", "id", order as unknown as Record<string, unknown>);
  }
  async cancelOrder(userId: string, orderId: string, cancelledAt: string) {
    return this.db
      .collection<Order>("orders")
      .findOneAndUpdate(
        { id: orderId, userId, cancelledAt: { $exists: false }, status: { $in: ["PLACED", "ACCEPTED"] } },
        { $set: { cancelledAt, updatedAt: cancelledAt } },
        { returnDocument: "after" },
      );
  }
  async transitionOrder(userId: string, orderId: string, next: Order["status"], updatedAt: string) {
    const current = await this.db.collection<Order>("orders").findOne({ id: orderId, userId }, { projection: { status: 1 } });
    if (!current) return null;
    const allowed: Record<Order["status"], Order["status"][]> = {
      PLACED: ["ACCEPTED"],
      ACCEPTED: ["PREPARING"],
      PREPARING: ["OUT_FOR_DELIVERY"],
      OUT_FOR_DELIVERY: ["DELIVERED"],
      DELIVERED: [],
    };
    if (!allowed[current.status].includes(next)) return null;
    return this.db
      .collection<Order>("orders")
      .findOneAndUpdate(
        { id: orderId, userId, status: current.status, cancelledAt: { $exists: false } },
        { $set: { status: next, updatedAt } },
        { returnDocument: "after" },
      );
  }
  async persistConversation(conversation: ConversationState) {
    await this.replace("conversations", "id", conversation as unknown as Record<string, unknown>);
  }

  async hydrate(store: MemoryStore) {
    const [users, carts, confirmations, approvals, orders, conversations] = await Promise.all([
      this.db
        .collection<User>("users")
        .find({}, { projection: { _id: 0 } })
        .toArray(),
      this.db
        .collection<Cart>("carts")
        .find({}, { projection: { _id: 0 } })
        .toArray(),
      this.db
        .collection<Confirmation>("confirmations")
        .find({}, { projection: { _id: 0 } })
        .toArray(),
      this.db
        .collection<Approval>("approvals")
        .find({}, { projection: { _id: 0 } })
        .toArray(),
      this.db
        .collection<Order>("orders")
        .find({}, { projection: { _id: 0 } })
        .toArray(),
      this.db
        .collection<ConversationState>("conversations")
        .find({}, { projection: { _id: 0 } })
        .toArray(),
    ]);
    for (const user of users) {
      store.users.set(user.id, user);
      store.usersByEmail.set(user.email.toLowerCase(), user);
    }
    for (const cart of carts) store.carts.set(cart.id, cart);
    for (const confirmation of confirmations) store.confirmations.set(confirmation.id, confirmation);
    for (const approval of approvals) store.approvals.set(approval.nonce, approval);
    for (const order of orders) store.orders.set(order.id, order);
    for (const conversation of conversations) store.conversations.set(conversation.id, conversation);
  }

  async checkoutAtomic(input: {
    userId: string;
    confirmationId: string;
    approvalNonce?: string;
    order: Order;
    cart: Cart;
    snapshotHash: string;
  }): Promise<{ ok: true } | { ok: false; code: string; message: string }> {
    const session = this.client.startSession();
    try {
      let failure: { ok: false; code: string; message: string } | undefined;
      await session.withTransaction(async () => {
        const confirmation = await this.db
          .collection<Confirmation>("confirmations")
          .findOne({ id: input.confirmationId, userId: input.userId, consumedAt: { $exists: false } }, { session });
        const cart = await this.db.collection<Cart>("carts").findOne({ id: input.cart.id, userId: input.userId }, { session });
        if (!confirmation || !cart || confirmation.expiresAt <= Date.now()) {
          failure = { ok: false, code: "INVALID_CONFIRMATION", message: "Confirmation is invalid, expired, or already consumed." };
          await session.abortTransaction();
          return;
        }
        if (
          cart.version !== input.cart.version ||
          JSON.stringify(cart.items) !== JSON.stringify(input.cart.items) ||
          input.snapshotHash !== confirmation.snapshotHash
        ) {
          failure = { ok: false, code: "STALE_CONFIRMATION", message: "Cart changed after preview." };
          await session.abortTransaction();
          return;
        }
        if (confirmation.requiresHighValueConfirmation) {
          if (!input.approvalNonce) {
            failure = {
              ok: false,
              code: "HIGH_VALUE_APPROVAL_REQUIRED",
              message: "Additional explicit approval is required for this order.",
            };
            await session.abortTransaction();
            return;
          }
          const approval = await this.db.collection<Approval>("approvals").findOneAndUpdate(
            {
              nonce: input.approvalNonce,
              userId: input.userId,
              confirmationId: input.confirmationId,
              cartVersion: cart.version,
              consumedAt: { $exists: false },
              expiresAt: { $gt: Date.now() },
            },
            { $set: { consumedAt: Date.now() } },
            { session, returnDocument: "before" },
          );
          if (!approval) {
            failure = { ok: false, code: "INVALID_HIGH_VALUE_APPROVAL", message: "High-value approval is invalid or expired." };
            await session.abortTransaction();
            return;
          }
        }
        const consumed = await this.db
          .collection<Confirmation>("confirmations")
          .updateOne(
            { id: input.confirmationId, userId: input.userId, consumedAt: { $exists: false } },
            { $set: { consumedAt: Date.now() } },
            { session },
          );
        if (consumed.modifiedCount !== 1) {
          failure = { ok: false, code: "INVALID_CONFIRMATION", message: "Confirmation is invalid, expired, or already consumed." };
          await session.abortTransaction();
          return;
        }
        await this.db.collection<Order>("orders").insertOne(input.order, { session });
        await this.db.collection<Cart>("carts").updateOne(
          { id: input.cart.id, userId: input.userId, version: input.cart.version },
          {
            $set: { items: [], restaurantId: undefined, budgetOverride: undefined, updatedAt: new Date().toISOString() },
            $inc: { version: 1 },
          },
          { session },
        );
      });
      return failure ?? { ok: true };
    } finally {
      await session.endSession();
    }
  }
  async close() {
    await this.client.close();
  }
}
