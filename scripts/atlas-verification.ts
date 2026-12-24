import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import request from "supertest";

function loadPrivateEnv() {
  const path = ".env";
  const text = readFileSync(path, "utf8");
  for (const line of text.split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Z][A-Z0-9_]*)\s*=\s*(.*)\s*$/);
    if (!match || process.env[match[1]]) continue;
    process.env[match[1]] = match[2].replace(/^['"]|['"]$/g, "");
  }
}

loadPrivateEnv();
if (!process.env.MONGODB_URI || process.env.PERSISTENCE !== "mongodb")
  throw new Error("Atlas verification requires private .env Mongo configuration.");

const { loadDataset } = await import("../apps/server/src/data.js");
const { MongoPersistenceAdapter } = await import("../apps/server/src/mongo-persistence.js");
const { MemoryStore } = await import("../apps/server/src/store.js");
const { createApp, cartTotal, lineFromDish } = await import("../apps/server/src/app.js");
const { attachMcp } = await import("../apps/server/src/mcp.js");
const { randomBytes } = await import("node:crypto");
const dataset = loadDataset();
const adapter = await MongoPersistenceAdapter.connect(process.env.MONGODB_URI, process.env.MONGODB_DB_NAME ?? "twiggy_genie");
await adapter.seed(dataset);

const db = adapter.db;
const createdUsers: string[] = [];
const servers: Array<ReturnType<ReturnType<typeof createApp>["listen"]>> = [];
const extraAdapters: Array<{ close: () => Promise<void> }> = [];
const checks: string[] = [];
function check(condition: unknown, message: string) {
  if (!condition) throw new Error(message);
  checks.push(message);
}
async function cleanup() {
  for (const userId of createdUsers) {
    await Promise.all([
      db.collection("users").deleteOne({ id: userId }),
      db.collection("carts").deleteMany({ userId }),
      db.collection("confirmations").deleteMany({ userId }),
      db.collection("approvals").deleteMany({ userId }),
      db.collection("orders").deleteMany({ userId }),
    ]);
  }
  await Promise.all(servers.map((server) => new Promise<void>((resolve) => server.close(() => resolve()))));
  await Promise.all(extraAdapters.map((extraAdapter) => extraAdapter.close()));
  await adapter.close();
}
function cartFor(store: InstanceType<typeof MemoryStore>, userId: string) {
  const cart = store.getCart(userId);
  cart.restaurantId = "R001";
  cart.items = [lineFromDish(dataset.dishesById.get("D0001"), 1, "R001")];
  store.saveCart(cart);
  return cart;
}
function confirmationFor(store: InstanceType<typeof MemoryStore>, userId: string, cart: ReturnType<typeof cartFor>) {
  return store.createConfirmation({
    userId,
    cartId: cart.id,
    cartVersion: cart.version,
    snapshotHash: store.snapshotHash(cart),
    total: cartTotal(cart),
    expiresAt: Date.now() + 300_000,
    requiresHighValueConfirmation: false,
  });
}

try {
  const ping = await db.command({ ping: 1 });
  check(ping.ok === 1, "Atlas ping succeeds");

  const store = new MemoryStore(dataset);
  store.persistence = adapter;
  const user = store.createUser({
    email: `atlas-${randomUUID()}@local.invalid`,
    passwordHash: randomBytes(24).toString("hex"),
    city: "Bengaluru",
    diet: "veg",
    allergens: [],
  });
  createdUsers.push(user.id);
  await adapter.persistUser(user);
  await adapter.persistCart(store.getCart(user.id));
  const cart = cartFor(store, user.id);
  await adapter.persistCart(cart);
  const confirmation = confirmationFor(store, user.id, cart);
  await adapter.persistConfirmation(confirmation);
  const order = {
    id: randomUUID(),
    userId: user.id,
    restaurantId: "R001",
    items: structuredClone(cart.items),
    total: cartTotal(cart),
    etaMinutes: 30,
    status: "PLACED" as const,
    address: user.address,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    idempotencyKey: confirmation.id,
  };
  const committed = await adapter.checkoutAtomic({
    userId: user.id,
    confirmationId: confirmation.id,
    order,
    cart,
    snapshotHash: store.snapshotHash(cart),
  });
  check(committed.ok, "Atlas checkout transaction commits");
  const [committedConfirmation, committedCart, committedOrder] = await Promise.all([
    db.collection("confirmations").findOne({ id: confirmation.id }),
    db.collection("carts").findOne({ id: cart.id }),
    db.collection("orders").findOne({ id: order.id }),
  ]);
  check(Boolean(committedConfirmation?.consumedAt), "Committed transaction consumes confirmation");
  check(
    committedCart?.items?.length === 0 && committedCart?.version === cart.version + 1,
    "Committed transaction clears and versions cart",
  );
  check(committedOrder?.id === order.id, "Committed transaction creates order");
  cart.items = [];
  cart.restaurantId = undefined;
  cart.version += 1;

  const rollbackCart = store.getCart(user.id);
  rollbackCart.items = [lineFromDish(dataset.dishesById.get("D0001"), 1, "R001")];
  rollbackCart.restaurantId = "R001";
  store.saveCart(rollbackCart);
  await adapter.persistCart(rollbackCart);
  const rollbackConfirmation = confirmationFor(store, user.id, rollbackCart);
  await adapter.persistConfirmation(rollbackConfirmation);
  const duplicate = {
    id: randomUUID(),
    userId: order.userId,
    restaurantId: order.restaurantId,
    items: structuredClone(order.items),
    total: order.total,
    etaMinutes: order.etaMinutes,
    status: order.status,
    address: order.address,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    idempotencyKey: rollbackConfirmation.id,
  };
  await db.collection("orders").insertOne({ ...duplicate, idempotencyKey: rollbackConfirmation.id });
  let rolledBack = false;
  try {
    await adapter.checkoutAtomic({
      userId: user.id,
      confirmationId: rollbackConfirmation.id,
      order: { ...duplicate },
      cart: rollbackCart,
      snapshotHash: store.snapshotHash(rollbackCart),
    });
  } catch {
    rolledBack = true;
  }
  const [rollbackAfter, rollbackCartAfter] = await Promise.all([
    db.collection("confirmations").findOne({ id: rollbackConfirmation.id }),
    db.collection("carts").findOne({ id: rollbackCart.id }),
  ]);
  check(rolledBack, "Failed checkout raises transaction error");
  check(!rollbackAfter?.consumedAt, "Failed checkout rolls back confirmation consumption");
  check(rollbackCartAfter?.items?.length === 1, "Failed checkout preserves cart");
  await db.collection("orders").deleteOne({ id: duplicate.id });

  const storeA = new MemoryStore(dataset);
  const storeB = new MemoryStore(dataset);
  const adapterA = await MongoPersistenceAdapter.connect(process.env.MONGODB_URI, process.env.MONGODB_DB_NAME ?? "twiggy_genie");
  const adapterB = await MongoPersistenceAdapter.connect(process.env.MONGODB_URI, process.env.MONGODB_DB_NAME ?? "twiggy_genie");
  storeA.persistence = adapterA;
  storeB.persistence = adapterB;
  const appA = createApp(storeA);
  attachMcp(appA, storeA);
  const appB = createApp(storeB);
  attachMcp(appB, storeB);
  const serverA = appA.listen(0);
  const serverB = appB.listen(0);
  servers.push(serverA, serverB);
  await Promise.all([
    new Promise<void>((resolve) => serverA.once("listening", () => resolve())),
    new Promise<void>((resolve) => serverB.once("listening", () => resolve())),
  ]);
  const tokenResponse = await request(appA).post("/api/eval/token").send({ diet: "veg", allergens: [], city: "Bengaluru", budget: 500 });
  check(tokenResponse.status === 201, "Atlas server A creates isolated test user");
  const token = tokenResponse.body.token as string;
  await request(appA).post("/api/cart/items").set("Authorization", `Bearer ${token}`).send({ dishId: "D0001", quantity: 1 }).expect(201);
  const preview = await request(appA).post("/api/orders/preview").set("Authorization", `Bearer ${token}`).expect(201);
  await adapterB.hydrate(storeB);
  const [placeA, placeB] = await Promise.all([
    request(appA)
      .post("/api/orders/place")
      .set("Authorization", `Bearer ${token}`)
      .send({ confirmationId: preview.body.confirmationId, explicitConfirmation: true }),
    request(appB)
      .post("/api/orders/place")
      .set("Authorization", `Bearer ${token}`)
      .send({ confirmationId: preview.body.confirmationId, explicitConfirmation: true }),
  ]);
  check(
    [placeA.status, placeB.status].filter((status) => status === 201).length === 1,
    "Cross-instance concurrent checkout has exactly one winner",
  );
  const testUser = storeA.findUserByEmail(
    (await request(appA).get("/api/profile").set("Authorization", `Bearer ${token}`)).body.user.email,
  );
  if (!testUser) throw new Error("Atlas test user was not hydrated in server A");
  createdUsers.push(testUser.id);
  const orderCount = await db.collection("orders").countDocuments({ userId: testUser?.id });
  check(orderCount === 1, "Cross-instance concurrency creates exactly one database order");
  const winningApp = placeA.status === 201 ? appA : appB;
  const placedOrder = placeA.status === 201 ? placeA.body.order : placeB.body.order;
  const cancel = await request(winningApp).post(`/api/orders/${placedOrder.id}/cancel`).set("Authorization", `Bearer ${token}`);
  check(cancel.status === 200, "Cancellation persists through HTTP");
  await adapterA.close();
  await adapterB.close();
  const restarted = await MongoPersistenceAdapter.connect(process.env.MONGODB_URI, process.env.MONGODB_DB_NAME ?? "twiggy_genie");
  const restartedStore = new MemoryStore(dataset);
  await restarted.hydrate(restartedStore);
  const restartedOrder = restartedStore.getOrderForUser(testUser.id, placedOrder.id);
  check(Boolean(restartedOrder?.cancelledAt), "Cancelled order survives restart hydration");
  const restartedConfirmation = restartedStore.confirmations.get(preview.body.confirmationId);
  check(Boolean(restartedConfirmation?.consumedAt), "Consumed confirmation survives restart hydration");
  await restarted.close();
  const adapterA2 = await MongoPersistenceAdapter.connect(process.env.MONGODB_URI, process.env.MONGODB_DB_NAME ?? "twiggy_genie");
  const adapterB2 = await MongoPersistenceAdapter.connect(process.env.MONGODB_URI, process.env.MONGODB_DB_NAME ?? "twiggy_genie");
  extraAdapters.push(adapterA2, adapterB2);
  storeA.persistence = adapterA2;
  storeB.persistence = adapterB2;

  const concurrentTokenResponse = await request(appA)
    .post("/api/eval/token")
    .send({ diet: "veg", allergens: [], city: "Bengaluru", budget: 1000 });
  const concurrentToken = concurrentTokenResponse.body.token as string;
  const concurrentProfile = await request(appA).get("/api/profile").set("Authorization", `Bearer ${concurrentToken}`);
  const concurrentUserId = storeA.findUserByEmail(concurrentProfile.body.user.email)?.id;
  if (!concurrentUserId) throw new Error("Concurrent cart user was not created");
  createdUsers.push(concurrentUserId);
  await adapterB2.hydrate(storeB);
  const [mutationA, mutationB] = await Promise.all([
    request(appA).post("/api/cart/items").set("Authorization", `Bearer ${concurrentToken}`).send({ dishId: "D0001", quantity: 1 }),
    request(appB).post("/api/cart/items").set("Authorization", `Bearer ${concurrentToken}`).send({ dishId: "D0003", quantity: 1 }),
  ]);
  check(
    [mutationA.status, mutationB.status].filter((status) => status === 201).length === 1,
    "Concurrent cart mutation has one optimistic winner",
  );
  const concurrentCart = await db.collection("carts").findOne({ userId: concurrentUserId });
  check(
    concurrentCart?.version === 1 && concurrentCart.items.length === 1,
    "Concurrent cart mutation cannot overwrite a committed sibling update",
  );

  const staleTokenResponse = await request(appA)
    .post("/api/eval/token")
    .send({ diet: "veg", allergens: [], city: "Bengaluru", budget: 1000 });
  const staleToken = staleTokenResponse.body.token as string;
  const staleProfile = await request(appA).get("/api/profile").set("Authorization", `Bearer ${staleToken}`);
  const staleUserId = storeA.findUserByEmail(staleProfile.body.user.email)?.id;
  if (!staleUserId) throw new Error("Stale checkout user was not created");
  createdUsers.push(staleUserId);
  await request(appA)
    .post("/api/cart/items")
    .set("Authorization", `Bearer ${staleToken}`)
    .send({ dishId: "D0001", quantity: 1 })
    .expect(201);
  const stalePreview = await request(appA).post("/api/orders/preview").set("Authorization", `Bearer ${staleToken}`).expect(201);
  await adapterB2.hydrate(storeB);
  const staleMutation = await request(appB)
    .post("/api/cart/items")
    .set("Authorization", `Bearer ${staleToken}`)
    .send({ dishId: "D0003", quantity: 1 });
  if (staleMutation.status !== 201) {
    const dbCart = await db.collection("carts").findOne({ userId: staleUserId });
    throw new Error(
      `stale-mutation status=${staleMutation.status} code=${staleMutation.body?.error?.code ?? "unknown"} localVersion=${storeB.getCart(staleUserId).version} dbVersion=${dbCart?.version ?? "missing"}`,
    );
  }
  const stalePlace = await request(appA)
    .post("/api/orders/place")
    .set("Authorization", `Bearer ${staleToken}`)
    .send({ confirmationId: stalePreview.body.confirmationId, explicitConfirmation: true });
  if (!(stalePlace.status === 409 && ["STALE_CONFIRMATION", "INVALID_CONFIRMATION"].includes(stalePlace.body.error.code)))
    throw new Error(`stale-place status=${stalePlace.status} code=${stalePlace.body?.error?.code ?? "unknown"}`);
  check((await db.collection("orders").countDocuments({ userId: staleUserId })) === 0, "Stale checkout creates no order");

  const profileTokenResponse = await request(appA)
    .post("/api/eval/token")
    .send({ diet: "veg", allergens: [], city: "Bengaluru", budget: 1000 });
  const profileToken = profileTokenResponse.body.token as string;
  const profileBefore = await request(appA).get("/api/profile").set("Authorization", `Bearer ${profileToken}`);
  const profileUserId = storeA.findUserByEmail(profileBefore.body.user.email)?.id;
  if (!profileUserId) throw new Error("Profile race user was not created");
  createdUsers.push(profileUserId);
  await request(appA)
    .post("/api/cart/items")
    .set("Authorization", `Bearer ${profileToken}`)
    .send({ dishId: "D0001", quantity: 1 })
    .expect(201);
  const profilePreview = await request(appA).post("/api/orders/preview").set("Authorization", `Bearer ${profileToken}`).expect(201);
  await adapterB2.hydrate(storeB);
  await request(appB)
    .patch("/api/profile")
    .set("Authorization", `Bearer ${profileToken}`)
    .send({ address: "Changed after preview" })
    .expect(200);
  const profilePlace = await request(appA)
    .post("/api/orders/place")
    .set("Authorization", `Bearer ${profileToken}`)
    .send({ confirmationId: profilePreview.body.confirmationId, explicitConfirmation: true });
  if (!(profilePlace.status === 409 && ["STALE_CONFIRMATION", "INVALID_CONFIRMATION"].includes(profilePlace.body.error.code)))
    throw new Error(`profile-place status=${profilePlace.status} code=${profilePlace.body?.error?.code ?? "unknown"}`);

  const lifecycleTokenResponse = await request(appA)
    .post("/api/eval/token")
    .send({ diet: "veg", allergens: [], city: "Bengaluru", budget: 1000 });
  const lifecycleToken = lifecycleTokenResponse.body.token as string;
  const lifecycleProfile = await request(appA).get("/api/profile").set("Authorization", `Bearer ${lifecycleToken}`);
  const lifecycleUserId = storeA.findUserByEmail(lifecycleProfile.body.user.email)?.id;
  if (!lifecycleUserId) throw new Error("Lifecycle race user was not created");
  createdUsers.push(lifecycleUserId);
  await request(appA)
    .post("/api/cart/items")
    .set("Authorization", `Bearer ${lifecycleToken}`)
    .send({ dishId: "D0001", quantity: 1 })
    .expect(201);
  const lifecyclePreview = await request(appA).post("/api/orders/preview").set("Authorization", `Bearer ${lifecycleToken}`).expect(201);
  const lifecyclePlaced = await request(appA)
    .post("/api/orders/place")
    .set("Authorization", `Bearer ${lifecycleToken}`)
    .send({ confirmationId: lifecyclePreview.body.confirmationId, explicitConfirmation: true })
    .expect(201);
  await adapterB2.hydrate(storeB);
  const [progression, cancellation] = await Promise.all([
    request(appA)
      .post(`/api/orders/${lifecyclePlaced.body.order.id}/status`)
      .set("Authorization", `Bearer ${lifecycleToken}`)
      .send({ status: "ACCEPTED" }),
    request(appB).post(`/api/orders/${lifecyclePlaced.body.order.id}/cancel`).set("Authorization", `Bearer ${lifecycleToken}`),
  ]);
  const lifecycleDbOrder = await db.collection("orders").findOne({ id: lifecyclePlaced.body.order.id });
  check(
    !(cancellation.status === 200) || Boolean(lifecycleDbOrder?.cancelledAt),
    "Concurrent cancellation cannot be lost after a successful cancel response",
  );
  check(
    !lifecycleDbOrder?.cancelledAt || lifecycleDbOrder.status === "PLACED" || lifecycleDbOrder.status === "ACCEPTED",
    "Cancelled lifecycle remains non-terminal and non-progressing",
  );
} finally {
  await cleanup();
}

console.log(JSON.stringify({ atlas: true, checks: checks.length, duplicateOrders: 0 }));
