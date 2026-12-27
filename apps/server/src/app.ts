import express, { type NextFunction, type Request, type Response } from "express";
import cors from "cors";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { randomBytes, randomUUID } from "node:crypto";
import { z } from "zod";
import {
  cartItemSchema,
  evalTokenSchema,
  placeSchema,
  profileInputSchema,
  searchSchema,
  statusSchema,
} from "../../../packages/contracts/src/index.js";
import { loadDataset } from "./data.js";
import { checkBudget, checkDish, estimateEta } from "./policy.js";
import { searchScore } from "./search.js";
import type { Cart, CartLine, Order, User } from "./types.js";
import { MemoryStore } from "./store.js";
import { GenieAgent, type GenieEvent, type GenieProvider } from "./genie.js";

const signupSchema = z.object({ email: z.string().email().max(200), password: z.string().min(8).max(200), profile: profileInputSchema });
const loginSchema = z.object({ email: z.string().email(), password: z.string().min(1) });
const approvalSchema = z.object({ confirmationId: z.string().min(20).max(200), explicitConfirmation: z.literal(true) });
const replacementSchema = z.object({
  oldDishId: z.string().regex(/^D\d{4}$/),
  newDishId: z.string().regex(/^D\d{4}$/),
  quantity: z.number().int().min(1).max(50),
});
const statusUpdateSchema = z.object({ status: statusSchema });
const chatSchema = z.object({ conversationId: z.string().uuid().optional(), message: z.string().trim().min(1).max(4000) });
export const jwtSecret = process.env.JWT_SECRET ?? randomBytes(32).toString("hex");

function tokenFor(user: User) {
  return jwt.sign({ sub: user.id }, jwtSecret, { expiresIn: "2h", issuer: "twiggy-genie" });
}
export function publicUser(user: User) {
  const { passwordHash: _passwordHash, ...safe } = user;
  return safe;
}
function now() {
  return new Date().toISOString();
}
function errorResponse(res: Response, status: number, code: string, message: string, details?: unknown) {
  return res.status(status).json({ error: { code, message, ...(details === undefined ? {} : { details }) } });
}
function userId(req: Request) {
  return (req as Request & { userId?: string }).userId;
}
function requireUser(store: MemoryStore, req: Request, res: Response) {
  const id = userId(req);
  const user = id ? store.getUser(id) : undefined;
  if (!user) {
    errorResponse(res, 401, "UNAUTHORIZED", "Authentication is required.");
    return undefined;
  }
  return user;
}
export function verifyBearerToken(value: string | undefined): string | undefined {
  if (!value?.startsWith("Bearer ")) return undefined;
  try {
    const payload = jwt.verify(value.slice(7), jwtSecret, { issuer: "twiggy-genie" });
    if (typeof payload === "string" || !payload.sub) return undefined;
    return payload.sub;
  } catch {
    return undefined;
  }
}
export function authMiddleware(req: Request, res: Response, next: NextFunction) {
  const value = req.header("authorization");
  if (!value?.startsWith("Bearer ")) return errorResponse(res, 401, "UNAUTHORIZED", "Bearer authentication is required.");
  const subject = verifyBearerToken(value);
  if (!subject) return errorResponse(res, 401, "UNAUTHORIZED", "Invalid or expired authentication token.");
  (req as Request & { userId: string }).userId = subject;
  next();
}
function catchRoute(handler: (req: Request, res: Response) => unknown) {
  return (req: Request, res: Response, next: NextFunction) => {
    try {
      Promise.resolve(handler(req, res)).catch(next);
    } catch (error) {
      next(error);
    }
  };
}
function parseOrBad<T>(schema: z.ZodType<T>, input: unknown, res: Response): T | undefined {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    errorResponse(res, 400, "INVALID_INPUT", "Request validation failed.", parsed.error.flatten());
    return undefined;
  }
  return parsed.data;
}
export function lineFromDish(
  dish: ReturnType<MemoryStore["dataset"]["dishesById"]["get"]>,
  quantity: number,
  restaurantId: string,
): CartLine {
  if (!dish) throw new Error("Dish not found");
  return {
    dishId: dish.id,
    restaurantId,
    name: dish.name,
    quantity,
    unitPrice: dish.price,
    price: dish.price * quantity,
    allergens: dish.allergens,
    vegType: dish.veg_type,
    jainFriendly: dish.jain_friendly,
    prepMinutes: dish.prep_minutes,
  };
}
export function cartTotal(cart: Cart) {
  return cart.items.reduce((sum, item) => sum + item.price, 0);
}
export function cartView(store: MemoryStore, user: User, cart: Cart) {
  const restaurant = cart.restaurantId ? store.dataset.restaurantsById.get(cart.restaurantId) : undefined;
  const total = cartTotal(cart);
  const prep = Math.max(0, ...cart.items.map((item) => item.prepMinutes));
  return {
    id: cart.id,
    version: cart.version,
    restaurant,
    items: cart.items,
    total,
    budget: cart.budgetOverride ?? user.budget,
    estimatedEtaMinutes: restaurant ? estimateEta(user, restaurant, prep) : undefined,
    updatedAt: cart.updatedAt,
  };
}
function recommendationView(store: MemoryStore, user: User) {
  const orders = store.getOrdersForUser(user.id);
  const cuisineCounts = new Map<string, number>();
  for (const order of orders) {
    const restaurant = store.dataset.restaurantsById.get(order.restaurantId);
    if (restaurant) cuisineCounts.set(restaurant.cuisine, (cuisineCounts.get(restaurant.cuisine) ?? 0) + 1);
  }
  const favoriteCuisine = [...cuisineCounts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
  const results = store.dataset.dishes
    .filter((dish) => checkDish(user, dish).ok)
    .map((dish) => ({ dish, restaurant: store.dataset.restaurantsById.get(dish.restaurant_id)! }))
    .filter(
      ({ restaurant }) =>
        restaurant.is_open && restaurant.city === user.city && (!favoriteCuisine || restaurant.cuisine === favoriteCuisine),
    )
    .sort((a, b) => b.dish.rating - a.dish.rating)
    .slice(0, 6);
  return {
    reason: favoriteCuisine
      ? `Based on your ${favoriteCuisine} order history and current safety profile.`
      : "Based on your current city and safety profile.",
    historyCount: orders.length,
    favoriteCuisine,
    results,
  };
}

export function timeOfDayForHour(hour: number) {
  if (hour >= 5 && hour < 11) return "breakfast" as const;
  if (hour >= 11 && hour < 16) return "lunch" as const;
  if (hour >= 16 && hour < 19) return "evening snacks" as const;
  return "dinner" as const;
}

function timeAwareView(store: MemoryStore, user: User, timeZone: string) {
  let hour: number;
  try {
    const hourText = new Intl.DateTimeFormat("en-IN", { timeZone, hour: "numeric", hour12: false }).format(new Date());
    hour = Number(hourText) % 24;
  } catch {
    timeZone = "Asia/Kolkata";
    hour = Number(new Intl.DateTimeFormat("en-IN", { timeZone, hour: "numeric", hour12: false }).format(new Date())) % 24;
  }
  const timeOfDay = timeOfDayForHour(hour);
  const keywords: Record<typeof timeOfDay, string[]> = {
    breakfast: ["dosa", "idli", "poha", "upma", "paratha", "breakfast"],
    lunch: ["thali", "rice", "biryani", "meal", "curry", "lunch"],
    "evening snacks": ["chaat", "sandwich", "samosa", "pakora", "snack", "tea"],
    dinner: ["biryani", "roti", "naan", "curry", "pizza", "dinner"],
  };
  const safe = store.dataset.dishes
    .filter((dish) => checkDish(user, dish).ok)
    .map((dish) => ({ dish, restaurant: store.dataset.restaurantsById.get(dish.restaurant_id)! }))
    .filter(({ restaurant }) => restaurant.is_open && restaurant.city === user.city)
    .filter(({ dish, restaurant }) => keywords[timeOfDay].some((word) => `${dish.name} ${restaurant.cuisine}`.toLowerCase().includes(word)))
    .sort((a, b) => b.dish.rating - a.dish.rating || a.dish.price - b.dish.price)
    .slice(0, 6);
  const results = safe.length
    ? safe
    : store.dataset.dishes
        .filter((dish) => checkDish(user, dish).ok)
        .map((dish) => ({ dish, restaurant: store.dataset.restaurantsById.get(dish.restaurant_id)! }))
        .filter(({ restaurant }) => restaurant.is_open && restaurant.city === user.city)
        .sort((a, b) => b.dish.rating - a.dish.rating || a.dish.price - b.dish.price)
        .slice(0, 6);
  return {
    timeZone,
    timeOfDay,
    reason: `Safe ${timeOfDay} suggestions for ${user.city}, filtered by your profile.`,
    results: results.map(({ dish, restaurant }) => ({
      dish,
      restaurant,
      estimatedEtaMinutes: estimateEta(user, restaurant, dish.prep_minutes),
    })),
  };
}
async function persistCart(store: MemoryStore, cart: Cart) {
  await store.persistence?.persistCart?.(cart);
}
export function validateCart(store: MemoryStore, user: User, cart: Cart) {
  const restaurant = cart.restaurantId ? store.dataset.restaurantsById.get(cart.restaurantId) : undefined;
  if (!restaurant) return { ok: false as const, code: "RESTAURANT_NOT_FOUND", message: "Cart restaurant was not found." };
  if (!restaurant.is_open) return { ok: false as const, code: "RESTAURANT_CLOSED", message: "The restaurant is closed." };
  for (const item of cart.items) {
    const dish = store.dataset.dishesById.get(item.dishId);
    if (!dish) return { ok: false as const, code: "DISH_NOT_FOUND", message: "Cart contains an unavailable dish." };
    const safety = checkDish(user, dish);
    if (!safety.ok) return safety;
    if (dish.restaurant_id !== restaurant.id)
      return { ok: false as const, code: "RESTAURANT_MISMATCH", message: "Cart contains dishes from multiple restaurants." };
    if (item.quantity < 1 || item.quantity > 50)
      return { ok: false as const, code: "INVALID_QUANTITY", message: "Quantity is outside the allowed range." };
  }
  return checkBudget(user, cartTotal(cart), cart.budgetOverride);
}

export function createApp(store = new MemoryStore(loadDataset()), provider?: GenieProvider) {
  const app = express();
  const chatWindowMs = 60_000;
  const chatLimit = Math.max(1, Number(process.env.CHAT_RATE_LIMIT_PER_MINUTE ?? 30));
  const chatRequests = new Map<string, { startedAt: number; count: number }>();
  const genie = new GenieAgent(
    (userId, conversationId) => store.getConversation(userId, conversationId),
    (userId) => store.getUser(userId),
    (userId) => store.getCart(userId),
    provider,
  );
  app.use(cors({ origin: process.env.CORS_ORIGINS?.split(",") ?? true }));
  app.use(express.json({ limit: "100kb" }));
  app.get("/health", (_req, res) =>
    res.json({
      ok: true,
      service: "twiggy-genie-commerce",
      persistence: store.persistence ? "mongodb" : "memory",
      dataset: { restaurants: store.dataset.restaurants.length, dishes: store.dataset.dishes.length },
    }),
  );

  app.post(
    "/api/auth/signup",
    catchRoute(async (req, res) => {
      const input = parseOrBad(signupSchema, req.body, res);
      if (!input) return;
      if (store.findUserByEmail(input.email)) return errorResponse(res, 409, "EMAIL_EXISTS", "An account with this email already exists.");
      const user = store.createUser({
        email: input.email,
        passwordHash: bcrypt.hashSync(input.password, 12),
        ...input.profile,
        allergens: input.profile.allergens ?? [],
      });
      await store.persistence?.persistUser?.(user);
      await persistCart(store, store.getCart(user.id));
      return res.status(201).json({ token: tokenFor(user), user: publicUser(user) });
    }),
  );
  app.post(
    "/api/auth/login",
    catchRoute(async (req, res) => {
      const input = parseOrBad(loginSchema, req.body, res);
      if (!input) return;
      const user = store.findUserByEmail(input.email);
      if (!user || !bcrypt.compareSync(input.password, user.passwordHash))
        return errorResponse(res, 401, "INVALID_CREDENTIALS", "Email or password is incorrect.");
      return res.json({ token: tokenFor(user), user: publicUser(user) });
    }),
  );
  app.post(
    "/api/eval/token",
    catchRoute(async (req, res) => {
      const input = parseOrBad(evalTokenSchema, req.body, res);
      if (!input) return;
      const user = store.createUser({
        email: `eval-${randomUUID()}@local.invalid`,
        passwordHash: bcrypt.hashSync(randomBytes(24).toString("hex"), 8),
        ...input,
        allergens: input.allergens ?? [],
      });
      await store.persistence?.persistUser?.(user);
      await persistCart(store, store.getCart(user.id));
      return res.status(201).json({ token: tokenFor(user) });
    }),
  );

  app.use("/api", authMiddleware);
  app.get(
    "/api/conversations/latest",
    catchRoute((req, res) => {
      const user = requireUser(store, req, res);
      if (!user) return;
      const conversation = store.listConversations(user.id)[0];
      return res.json({ conversation: conversation ?? null });
    }),
  );
  app.post(
    "/api/chat",
    catchRoute(async (req, res) => {
      const user = requireUser(store, req, res);
      if (!user) return;
      const nowMs = Date.now();
      const current = chatRequests.get(user.id);
      const window = !current || nowMs - current.startedAt >= chatWindowMs ? { startedAt: nowMs, count: 0 } : current;
      if (window.count >= chatLimit) {
        res.set("Retry-After", "60");
        return errorResponse(res, 429, "CHAT_RATE_LIMITED", "Chat rate limit reached. Please wait before retrying.");
      }
      window.count += 1;
      chatRequests.set(user.id, window);
      const input = parseOrBad(chatSchema, req.body, res);
      if (!input) return;
      const token = req.header("authorization")?.slice(7);
      if (!token) return errorResponse(res, 401, "UNAUTHORIZED", "Bearer authentication is required.");
      const mcpUrl = process.env.MCP_BASE_URL ?? `${req.protocol}://${req.get("host")}/mcp`;
      res
        .status(200)
        .set({ "Content-Type": "text/event-stream", "Cache-Control": "no-cache", Connection: "keep-alive", "X-Accel-Buffering": "no" });
      res.flushHeaders();
      const send = (event: GenieEvent) => res.write(`event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`);
      try {
        const result = await genie.handle(user.id, input.conversationId, input.message, mcpUrl, token, send);
        const conversation = store.getConversation(user.id, result.conversationId);
        if (conversation) await store.persistence?.persistConversation?.(conversation);
        send({ type: "done", conversationId: result.conversationId });
      } catch (error) {
        const code =
          error instanceof Error && error.message === "CONVERSATION_NOT_FOUND" ? "CONVERSATION_NOT_FOUND" : "CHAT_INTERNAL_ERROR";
        send({ type: "error", code, message: "The conversation could not be continued." });
      } finally {
        res.end();
      }
    }),
  );
  app.get(
    "/api/profile",
    catchRoute(async (req, res) => {
      const user = requireUser(store, req, res);
      if (user) res.json({ user: publicUser(user) });
    }),
  );
  app.patch(
    "/api/profile",
    catchRoute(async (req, res) => {
      const user = requireUser(store, req, res);
      if (!user) return;
      const input = parseOrBad(profileInputSchema.partial(), req.body, res);
      if (!input) return;
      const updated = store.updateUser(user.id, input);
      if (
        input.address !== undefined ||
        input.latitude !== undefined ||
        input.longitude !== undefined ||
        input.diet !== undefined ||
        input.allergens !== undefined ||
        input.budget !== undefined
      ) {
        const cart = store.getCart(user.id);
        store.saveCart(cart);
        await persistCart(store, cart);
      }
      return res.json({ user: publicUser(updated!) });
    }),
  );

  app.get(
    "/api/restaurants/search",
    catchRoute(async (req, res) => {
      const user = requireUser(store, req, res);
      if (!user) return;
      const input = parseOrBad(searchSchema, req.query, res);
      if (!input) return;
      const excluded = new Set(
        (input.excludeAllergens ?? "")
          .split(",")
          .map((value) => value.trim())
          .filter(Boolean),
      );
      const results = store.dataset.restaurants
        .filter(
          (restaurant) =>
            restaurant.city === input.city &&
            restaurant.is_open &&
            (!input.cuisine || restaurant.cuisine.toLowerCase() === input.cuisine.toLowerCase()) &&
            (!input.minRating || restaurant.rating >= input.minRating),
        )
        .map((restaurant) => {
          const matches = store.dataset.dishes
            .filter(
              (dish) =>
                dish.restaurant_id === restaurant.id &&
                searchScore(input.query, restaurant, dish) !== null &&
                checkDish(user, dish).ok &&
                (!input.diet ||
                  (input.diet === "veg"
                    ? dish.veg_type === "veg"
                    : input.diet === "jain"
                      ? dish.veg_type === "veg" && dish.jain_friendly
                      : input.diet === "eggetarian"
                        ? ["veg", "egg"].includes(dish.veg_type)
                        : true)) &&
                (!input.jain || dish.jain_friendly) &&
                !dish.allergens.some((allergen) => excluded.has(allergen)) &&
                (input.maxPrice === undefined || dish.price <= input.maxPrice) &&
                (input.spiceLevel === undefined || dish.spice_level === input.spiceLevel) &&
                (input.maxEta === undefined || estimateEta(user, restaurant, dish.prep_minutes) <= input.maxEta),
            )
            .sort(
              (a, b) =>
                (searchScore(input.query, restaurant, b) ?? 0) - (searchScore(input.query, restaurant, a) ?? 0) || b.rating - a.rating,
            );
          return {
            restaurant,
            matchingDishes: matches.map((dish) => ({ ...dish, estimatedEtaMinutes: estimateEta(user, restaurant, dish.prep_minutes) })),
            estimatedEtaMinutes: matches[0] ? estimateEta(user, restaurant, matches[0].prep_minutes) : undefined,
          };
        })
        .filter((result) => result.matchingDishes.length > 0);
      return res.json({ results });
    }),
  );
  app.get(
    "/api/recommendations",
    catchRoute(async (req, res) => {
      const user = requireUser(store, req, res);
      if (user) res.json(recommendationView(store, user));
    }),
  );
  app.get(
    "/api/suggestions",
    catchRoute(async (req, res) => {
      const user = requireUser(store, req, res);
      if (!user) return;
      const requested = typeof req.query.timezone === "string" ? req.query.timezone.slice(0, 64) : "Asia/Kolkata";
      return res.json(timeAwareView(store, user, requested));
    }),
  );
  app.get(
    "/api/restaurants/:restaurantId/menu",
    catchRoute(async (req, res) => {
      const user = requireUser(store, req, res);
      if (!user) return;
      const restaurant = store.dataset.restaurantsById.get(String(req.params.restaurantId));
      if (!restaurant) return errorResponse(res, 404, "RESTAURANT_NOT_FOUND", "Restaurant not found.");
      const menu = store.dataset.dishes
        .filter((dish) => dish.restaurant_id === restaurant.id)
        .map((dish) => ({ dish, safety: checkDish(user, dish) }));
      return res.json({ restaurant, menu });
    }),
  );

  app.get(
    "/api/cart",
    catchRoute((req, res) => {
      const user = requireUser(store, req, res);
      if (user) res.json({ cart: cartView(store, user, store.getCart(user.id)) });
    }),
  );
  app.post(
    "/api/cart/items",
    catchRoute(async (req, res) => {
      const user = requireUser(store, req, res);
      if (!user) return;
      const input = parseOrBad(
        cartItemSchema.extend({ budget: z.number().int().positive().max(100000).optional(), replaceCart: z.boolean().optional() }),
        req.body,
        res,
      );
      if (!input) return;
      const dish = store.dataset.dishesById.get(input.dishId);
      if (!dish) return errorResponse(res, 404, "DISH_NOT_FOUND", "Dish not found.");
      const restaurant = store.dataset.restaurantsById.get(dish.restaurant_id)!;
      if (!restaurant.is_open) return errorResponse(res, 409, "RESTAURANT_CLOSED", "The restaurant is closed.");
      const safety = checkDish(user, dish);
      if (!safety.ok) return errorResponse(res, 409, safety.code, safety.message, safety.details);
      const cart = structuredClone(store.getCart(user.id));
      if (cart.restaurantId && cart.restaurantId !== restaurant.id && !input.replaceCart)
        return errorResponse(res, 409, "MULTI_RESTAURANT_CART", "Cart can contain items from one restaurant at a time.");
      if (cart.restaurantId && cart.restaurantId !== restaurant.id && input.replaceCart) {
        cart.items = [];
        cart.restaurantId = undefined;
        cart.budgetOverride = undefined;
      }
      cart.restaurantId = restaurant.id;
      cart.budgetOverride = input.budget ?? cart.budgetOverride;
      const existing = cart.items.find((item) => item.dishId === dish.id);
      const quantity = (existing?.quantity ?? 0) + input.quantity;
      if (quantity > 50) return errorResponse(res, 400, "INVALID_QUANTITY", "Quantity cannot exceed 50.");
      const candidate = lineFromDish(dish, quantity, restaurant.id);
      if (existing) Object.assign(existing, candidate);
      else cart.items.push(candidate);
      const budgetResult = checkBudget(user, cartTotal(cart), cart.budgetOverride);
      if (!budgetResult.ok) return errorResponse(res, 409, budgetResult.code, budgetResult.message, budgetResult.details);
      store.saveCart(cart);
      await persistCart(store, cart);
      return res.status(201).json({ cart: cartView(store, user, cart) });
    }),
  );
  app.patch(
    "/api/cart/items/:dishId",
    catchRoute(async (req, res) => {
      const user = requireUser(store, req, res);
      if (!user) return;
      const input = parseOrBad(z.object({ quantity: z.number().int().min(1).max(50) }), req.body, res);
      if (!input) return;
      const dishId = String(req.params.dishId);
      const cart = structuredClone(store.getCart(user.id));
      const item = cart.items.find((line) => line.dishId === dishId);
      if (!item) return errorResponse(res, 404, "CART_ITEM_NOT_FOUND", "Cart item not found.");
      item.quantity = input.quantity;
      item.price = item.unitPrice * input.quantity;
      const valid = validateCart(store, user, cart);
      if (!valid.ok) return errorResponse(res, 409, valid.code, valid.message, valid.details);
      store.saveCart(cart);
      await persistCart(store, cart);
      return res.json({ cart: cartView(store, user, cart) });
    }),
  );
  app.delete(
    "/api/cart/items/:dishId",
    catchRoute(async (req, res) => {
      const user = requireUser(store, req, res);
      if (!user) return;
      const dishId = String(req.params.dishId);
      const cart = structuredClone(store.getCart(user.id));
      const next = cart.items.filter((item) => item.dishId !== dishId);
      if (next.length === cart.items.length) return errorResponse(res, 404, "CART_ITEM_NOT_FOUND", "Cart item not found.");
      cart.items = next;
      if (!cart.items.length) cart.restaurantId = undefined;
      store.saveCart(cart);
      await persistCart(store, cart);
      return res.json({ cart: cartView(store, user, cart) });
    }),
  );
  app.post(
    "/api/cart/replace",
    catchRoute(async (req, res) => {
      const user = requireUser(store, req, res);
      if (!user) return;
      const input = parseOrBad(replacementSchema, req.body, res);
      if (!input) return;
      const current = store.getCart(user.id);
      const old = current.items.find((item) => item.dishId === input.oldDishId);
      const replacement = store.dataset.dishesById.get(input.newDishId);
      if (!old || !replacement) return errorResponse(res, 404, "DISH_NOT_FOUND", "Original or replacement dish not found.");
      const safety = checkDish(user, replacement);
      if (!safety.ok) return errorResponse(res, 409, safety.code, safety.message, safety.details);
      if (replacement.restaurant_id !== current.restaurantId)
        return errorResponse(res, 409, "RESTAURANT_MISMATCH", "Replacement must be from the cart restaurant.");
      const cart = structuredClone(current);
      const index = cart.items.findIndex((item) => item.dishId === input.oldDishId);
      cart.items[index] = lineFromDish(replacement, input.quantity, replacement.restaurant_id);
      const valid = validateCart(store, user, cart);
      if (!valid.ok) return errorResponse(res, 409, valid.code, valid.message, valid.details);
      store.saveCart(cart);
      await persistCart(store, cart);
      return res.json({ cart: cartView(store, user, cart) });
    }),
  );
  app.delete(
    "/api/cart",
    catchRoute(async (req, res) => {
      const user = requireUser(store, req, res);
      if (!user) return;
      const cart = store.getCart(user.id);
      cart.items = [];
      cart.restaurantId = undefined;
      cart.budgetOverride = undefined;
      store.saveCart(cart);
      await persistCart(store, cart);
      return res.json({ cart: cartView(store, user, cart) });
    }),
  );

  app.post(
    "/api/orders/preview",
    catchRoute(async (req, res) => {
      const user = requireUser(store, req, res);
      if (!user) return;
      const cart = store.getCart(user.id);
      if (!cart.items.length) return errorResponse(res, 409, "EMPTY_CART", "Cart is empty.");
      const valid = validateCart(store, user, cart);
      if (!valid.ok) return errorResponse(res, 409, valid.code, valid.message, valid.details);
      const view = cartView(store, user, cart);
      const confirmation = store.createConfirmation({
        userId: user.id,
        cartId: cart.id,
        cartVersion: cart.version,
        snapshotHash: store.snapshotHash(cart),
        total: view.total,
        expiresAt: Date.now() + 5 * 60 * 1000,
        requiresHighValueConfirmation: view.total > 2000,
      });
      await store.persistence?.persistConfirmation?.(confirmation);
      return res.status(201).json({
        ...view,
        confirmationId: confirmation.id,
        confirmationExpiresAt: new Date(confirmation.expiresAt).toISOString(),
        requiresHighValueConfirmation: confirmation.requiresHighValueConfirmation,
      });
    }),
  );
  app.post(
    "/api/orders/approve",
    catchRoute(async (req, res) => {
      const user = requireUser(store, req, res);
      if (!user) return;
      const input = parseOrBad(approvalSchema, req.body, res);
      if (!input) return;
      const confirmation = store.confirmations.get(input.confirmationId);
      if (!confirmation || confirmation.userId !== user.id || confirmation.expiresAt <= Date.now() || confirmation.consumedAt)
        return errorResponse(res, 409, "INVALID_CONFIRMATION", "Confirmation is invalid, expired, or already consumed.");
      if (!confirmation.requiresHighValueConfirmation)
        return errorResponse(res, 400, "NOT_REQUIRED", "Additional high-value approval is not required.");
      const cart = store.getCart(user.id);
      if (cart.version !== confirmation.cartVersion || store.snapshotHash(cart) !== confirmation.snapshotHash)
        return errorResponse(res, 409, "STALE_CONFIRMATION", "Cart changed after preview.");
      const approval = store.createApproval({
        userId: user.id,
        confirmationId: confirmation.id,
        cartVersion: cart.version,
        expiresAt: Date.now() + 5 * 60 * 1000,
      });
      await store.persistence?.persistApproval?.(approval);
      return res.status(201).json({ approvalNonce: approval.nonce, expiresAt: new Date(approval.expiresAt).toISOString() });
    }),
  );
  app.post(
    "/api/orders/place",
    catchRoute(async (req, res) => {
      const user = requireUser(store, req, res);
      if (!user) return;
      const input = parseOrBad(placeSchema, req.body, res);
      if (!input) return;
      const confirmation = store.confirmations.get(input.confirmationId);
      const cart = store.getCart(user.id);
      if (!confirmation || confirmation.userId !== user.id || confirmation.expiresAt <= Date.now() || confirmation.consumedAt)
        return errorResponse(res, 409, "INVALID_CONFIRMATION", "Confirmation is invalid, expired, or already consumed.");
      if (confirmation.cartVersion !== cart.version || confirmation.snapshotHash !== store.snapshotHash(cart))
        return errorResponse(res, 409, "STALE_CONFIRMATION", "Cart changed after preview.");
      if (input.stage === "approve") {
        if (!confirmation.requiresHighValueConfirmation)
          return errorResponse(res, 400, "NOT_REQUIRED", "Additional high-value approval is not required.");
        const approval = store.createApproval({
          userId: user.id,
          confirmationId: confirmation.id,
          cartVersion: cart.version,
          expiresAt: Date.now() + 5 * 60 * 1000,
        });
        return res.status(201).json({ approvalNonce: approval.nonce, expiresAt: new Date(approval.expiresAt).toISOString() });
      }
      const valid = validateCart(store, user, cart);
      if (!valid.ok) return errorResponse(res, 409, valid.code, valid.message, valid.details);
      if (confirmation.requiresHighValueConfirmation) {
        if (!input.approvalNonce)
          return errorResponse(res, 409, "HIGH_VALUE_APPROVAL_REQUIRED", "Additional explicit approval is required for this order.");
        const approval = store.approvals.get(input.approvalNonce);
        if (
          !approval ||
          approval.userId !== user.id ||
          approval.confirmationId !== confirmation.id ||
          approval.cartVersion !== cart.version ||
          approval.expiresAt <= Date.now() ||
          approval.consumedAt
        )
          return errorResponse(res, 409, "INVALID_HIGH_VALUE_APPROVAL", "High-value approval is invalid or expired.");
      }
      const restaurant = store.dataset.restaurantsById.get(cart.restaurantId!);
      const view = cartView(store, user, cart);
      const order: Order = {
        id: randomUUID(),
        userId: user.id,
        restaurantId: restaurant!.id,
        items: structuredClone(cart.items),
        total: view.total,
        etaMinutes: view.estimatedEtaMinutes!,
        status: "PLACED",
        address: user.address,
        createdAt: now(),
        updatedAt: now(),
        idempotencyKey: confirmation.id,
      };
      if (store.persistence?.checkoutAtomic) {
        const persisted = await store.persistence.checkoutAtomic({
          userId: user.id,
          confirmationId: confirmation.id,
          approvalNonce: input.approvalNonce,
          order,
          cart,
          snapshotHash: store.snapshotHash(cart),
        });
        if (!persisted.ok) return errorResponse(res, 409, persisted.code, persisted.message);
      }
      const approval = input.approvalNonce ? store.approvals.get(input.approvalNonce) : undefined;
      if (approval) approval.consumedAt = Date.now();
      confirmation.consumedAt = Date.now();
      store.createOrder(order);
      cart.items = [];
      cart.restaurantId = undefined;
      cart.budgetOverride = undefined;
      if (store.persistence?.checkoutAtomic) {
        cart.version += 1;
        cart.updatedAt = now();
        store.carts.set(cart.id, cart);
      } else {
        store.saveCart(cart);
        await persistCart(store, cart);
      }
      return res.status(201).json({ order });
    }),
  );
  app.get(
    "/api/orders",
    catchRoute((req, res) => {
      const user = requireUser(store, req, res);
      if (user) res.json({ orders: store.getOrdersForUser(user.id) });
    }),
  );
  app.get(
    "/api/orders/:orderId/stream",
    catchRoute((req, res) => {
      const user = requireUser(store, req, res);
      if (!user) return;
      const orderId = String(req.params.orderId);
      if (!store.getOrderForUser(user.id, orderId)) return errorResponse(res, 404, "ORDER_NOT_FOUND", "Order not found.");
      res.status(200).set({ "Content-Type": "text/event-stream", "Cache-Control": "no-cache", Connection: "keep-alive" });
      res.flushHeaders();
      let elapsed = 0;
      const send = () => {
        const order = store.getOrderForUser(user.id, orderId);
        if (!order) return;
        res.write(`event: order\ndata: ${JSON.stringify({ order })}\n\n`);
        if (order.status === "DELIVERED" || order.cancelledAt || elapsed >= 30000) {
          clearInterval(timer);
          res.end();
        }
        elapsed += 1000;
      };
      const timer = setInterval(send, 1000);
      req.on("close", () => clearInterval(timer));
      send();
    }),
  );
  app.get(
    "/api/orders/:orderId",
    catchRoute((req, res) => {
      const user = requireUser(store, req, res);
      if (!user) return;
      const order = store.getOrderForUser(user.id, String(req.params.orderId));
      if (!order) return errorResponse(res, 404, "ORDER_NOT_FOUND", "Order not found.");
      return res.json({ order });
    }),
  );
  app.post(
    "/api/orders/:orderId/status",
    catchRoute(async (req, res) => {
      const user = requireUser(store, req, res);
      if (!user) return;
      const input = parseOrBad(statusUpdateSchema, req.body, res);
      if (!input) return;
      const order = store.getOrderForUser(user.id, String(req.params.orderId));
      if (!order) return errorResponse(res, 404, "ORDER_NOT_FOUND", "Order not found.");
      const updated = store.persistence?.transitionOrder
        ? await store.persistence.transitionOrder(user.id, order.id, input.status, now())
        : store.transition(order, input.status)
          ? order
          : null;
      if (!updated)
        return errorResponse(res, 409, "INVALID_ORDER_TRANSITION", `Cannot transition from ${order.status} to ${input.status}.`);
      Object.assign(order, updated);
      return res.json({ order: updated });
    }),
  );
  app.post(
    "/api/orders/:orderId/cancel",
    catchRoute(async (req, res) => {
      const user = requireUser(store, req, res);
      if (!user) return;
      const order = store.getOrderForUser(user.id, String(req.params.orderId));
      if (!order) return errorResponse(res, 404, "ORDER_NOT_FOUND", "Order not found.");
      const cancelledAt = now();
      const updated = store.persistence?.cancelOrder
        ? await store.persistence.cancelOrder(user.id, order.id, cancelledAt)
        : order.cancelledAt || !["PLACED", "ACCEPTED"].includes(order.status)
          ? null
          : Object.assign(order, { cancelledAt, updatedAt: cancelledAt });
      if (!updated) return errorResponse(res, 409, "CANNOT_CANCEL", "Order is no longer eligible for cancellation.");
      Object.assign(order, updated);
      return res.json({ cancelled: true, order: updated });
    }),
  );

  app.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (error instanceof Error && error.message === "CART_VERSION_CONFLICT")
      return errorResponse(res, 409, "CART_VERSION_CONFLICT", "Cart changed concurrently; reload the cart and retry.");
    console.error(error);
    return errorResponse(res, 500, "INTERNAL_ERROR", "Unexpected server error.");
  });
  return app;
}
