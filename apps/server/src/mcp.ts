import type { Express, Request } from "express";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { z } from "zod";
import { citySchema, dietSchema, allergenSchema, placeSchema } from "../../../packages/contracts/src/index.js";
import { checkDish, checkBudget, estimateEta } from "./policy.js";
import { cartTotal, cartView, lineFromDish, validateCart, verifyBearerToken } from "./app.js";
import type { Cart, Order } from "./types.js";
import { MemoryStore } from "./store.js";
import { randomUUID } from "node:crypto";
import { normalizeSearchText, searchScore } from "./search.js";

const emptyInput = {};
const outputSchema = { result: z.unknown() };
const result = (value: unknown) => ({
  structuredContent: { result: value },
  content: [{ type: "text" as const, text: JSON.stringify(value) }],
});
const failure = (code: string, message: string, details?: unknown) => ({
  isError: true,
  structuredContent: { result: { error: { code, message, ...(details === undefined ? {} : { details }) } } },
  content: [{ type: "text" as const, text: JSON.stringify({ error: { code, message, ...(details === undefined ? {} : { details }) } }) }],
});

function now() {
  return new Date().toISOString();
}

function registerCommerceTools(server: McpServer, store: MemoryStore, userId: string) {
  const user = () => store.getUser(userId);
  const authenticated = () => user() ?? null;

  server.registerTool(
    "search_restaurants",
    {
      description: "Search open restaurants and safe matching dishes for the authenticated profile.",
      inputSchema: {
        city: citySchema,
        query: z.string().trim().min(1).max(120).optional(),
        restaurantId: z
          .string()
          .regex(/^R\d{3}$/)
          .optional(),
        restaurantName: z.string().trim().min(1).max(120).optional(),
        cuisine: z.string().trim().min(1).max(80).optional(),
        diet: dietSchema.optional(),
        jain: z.boolean().optional(),
        excludeAllergens: z.array(allergenSchema).optional(),
        minPrice: z.number().positive().optional(),
        maxPrice: z.number().positive().optional(),
        minRating: z.number().min(0).max(5).optional(),
        maxEta: z.number().positive().optional(),
        spiceLevel: z.number().int().min(0).max(5).optional(),
      },
      outputSchema,
    },
    async (input) => {
      const profile = authenticated();
      if (!profile) return failure("UNAUTHORIZED", "Authentication is required.");
      const excluded = new Set(input.excludeAllergens ?? []);
      const results = store.dataset.restaurants
        .filter(
          (restaurant) =>
            restaurant.city === input.city &&
            restaurant.is_open &&
            (!input.restaurantId || restaurant.id === input.restaurantId) &&
            (!input.restaurantName ||
              normalizeSearchText(restaurant.name).includes(normalizeSearchText(input.restaurantName)) ||
              normalizeSearchText(input.restaurantName).includes(normalizeSearchText(restaurant.name))) &&
            (!input.cuisine || restaurant.cuisine.toLowerCase() === input.cuisine.toLowerCase()) &&
            (!input.minRating || restaurant.rating >= input.minRating),
        )
        .map((restaurant) => {
          const matches = store.dataset.dishes
            .filter(
              (dish) =>
                dish.restaurant_id === restaurant.id &&
                searchScore(input.query, restaurant, dish) !== null &&
                checkDish(profile, dish).ok &&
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
                (input.minPrice === undefined || dish.price >= input.minPrice) &&
                (input.maxPrice === undefined || dish.price <= input.maxPrice) &&
                (input.spiceLevel === undefined || dish.spice_level === input.spiceLevel) &&
                (input.maxEta === undefined || estimateEta(profile, restaurant, dish.prep_minutes) <= input.maxEta),
            )
            .sort(
              (a, b) =>
                (searchScore(input.query, restaurant, b) ?? 0) - (searchScore(input.query, restaurant, a) ?? 0) || b.rating - a.rating,
            );
          return {
            restaurant,
            matchingDishes: matches.map((dish) => ({ ...dish, estimatedEtaMinutes: estimateEta(profile, restaurant, dish.prep_minutes) })),
          };
        })
        .filter((entry) => entry.matchingDishes.length > 0);
      return result({ results });
    },
  );

  server.registerTool(
    "get_menu",
    {
      description: "Get a restaurant menu with deterministic safety decisions.",
      inputSchema: { restaurantId: z.string().regex(/^R\d{3}$/) },
      outputSchema,
    },
    async ({ restaurantId }) => {
      const profile = authenticated();
      if (!profile) return failure("UNAUTHORIZED", "Authentication is required.");
      const restaurant = store.dataset.restaurantsById.get(restaurantId);
      if (!restaurant) return failure("RESTAURANT_NOT_FOUND", "Restaurant not found.");
      return result({
        restaurant,
        menu: store.dataset.dishes
          .filter((dish) => dish.restaurant_id === restaurant.id)
          .map((dish) => ({ dish, safety: checkDish(profile, dish) })),
      });
    },
  );

  server.registerTool(
    "add_to_cart",
    {
      description: "Add or safely mutate the authenticated user's single-restaurant cart.",
      inputSchema: {
        operation: z.enum(["add", "remove", "set_quantity", "replace", "clear"]).default("add"),
        dishId: z
          .string()
          .regex(/^D\d{4}$/)
          .optional(),
        newDishId: z
          .string()
          .regex(/^D\d{4}$/)
          .optional(),
        quantity: z.number().int().min(1).max(50).optional(),
        itemIndex: z.number().int().min(0).max(49).optional(),
        budget: z.number().int().positive().max(100000).optional(),
      },
      outputSchema,
    },
    async ({ operation, dishId, newDishId, quantity, itemIndex, budget }) => {
      const profile = authenticated();
      if (!profile) return failure("UNAUTHORIZED", "Authentication is required.");
      const cart = structuredClone(store.getCart(profile.id));
      if (operation !== "clear" && budget !== undefined) cart.budgetOverride = budget;
      const selected =
        itemIndex === undefined ? (dishId ? cart.items.find((item) => item.dishId === dishId) : undefined) : cart.items[itemIndex];
      if (operation === "clear") {
        cart.items = [];
        cart.restaurantId = undefined;
        cart.budgetOverride = undefined;
      } else if (operation === "remove") {
        if (!selected) return failure("CART_ITEM_NOT_FOUND", "That dish is not in the cart.");
        if (quantity !== undefined && quantity < selected.quantity) {
          selected.quantity -= quantity;
          selected.price = selected.unitPrice * selected.quantity;
        } else {
          cart.items = cart.items.filter((item) => item.dishId !== selected.dishId);
        }
        if (!cart.items.length) cart.restaurantId = undefined;
      } else if (operation === "set_quantity") {
        if (!selected) return failure("CART_ITEM_NOT_FOUND", "That dish is not in the cart.");
        if (!quantity) return failure("QUANTITY_REQUIRED", "A quantity is required.");
        selected.quantity = quantity;
        selected.price = selected.unitPrice * quantity;
      } else {
        const targetId = operation === "replace" ? newDishId : dishId;
        if (!targetId) return failure("DISH_REQUIRED", "A dish is required for this cart operation.");
        const dish = store.dataset.dishesById.get(targetId);
        if (!dish) return failure("DISH_NOT_FOUND", "Dish not found.");
        const restaurant = store.dataset.restaurantsById.get(dish.restaurant_id);
        if (!restaurant || !restaurant.is_open) return failure("RESTAURANT_CLOSED", "The restaurant is closed.");
        const safety = checkDish(profile, dish);
        if (!safety.ok) return failure(safety.code, safety.message, safety.details);
        if (cart.restaurantId && cart.restaurantId !== restaurant.id && !(operation === "replace" && selected && cart.items.length === 1))
          return failure("MULTI_RESTAURANT_CART", "Cart can contain items from one restaurant at a time.");
        if (!quantity) return failure("QUANTITY_REQUIRED", "A quantity is required when adding or replacing a dish.");
        cart.restaurantId = restaurant.id;
        cart.budgetOverride = budget ?? cart.budgetOverride;
        if (operation === "replace") {
          if (!selected) return failure("CART_ITEM_NOT_FOUND", "The dish to replace is not in the cart.");
          cart.items = cart.items.filter((item) => item.dishId !== selected.dishId);
          const existing = cart.items.find((item) => item.dishId === dish.id);
          const nextQuantity = (existing?.quantity ?? 0) + quantity;
          if (nextQuantity > 50) return failure("INVALID_QUANTITY", "Quantity cannot exceed 50.");
          const line = lineFromDish(dish, nextQuantity, restaurant.id);
          if (existing) Object.assign(existing, line);
          else cart.items.push(line);
        } else {
          const existing = cart.items.find((item) => item.dishId === dish.id);
          const nextQuantity = (existing?.quantity ?? 0) + quantity;
          if (nextQuantity > 50) return failure("INVALID_QUANTITY", "Quantity cannot exceed 50.");
          const line = lineFromDish(dish, nextQuantity, restaurant.id);
          if (existing) Object.assign(existing, line);
          else cart.items.push(line);
        }
      }
      const budgetResult = checkBudget(profile, cartTotal(cart), cart.budgetOverride);
      if (!budgetResult.ok) return failure(budgetResult.code, budgetResult.message, budgetResult.details);
      store.saveCart(cart);
      await store.persistence?.persistCart?.(cart);
      return result({ cart: cartView(store, profile, cart) });
    },
  );

  server.registerTool(
    "view_cart",
    { description: "View the authenticated user's cart.", inputSchema: emptyInput, outputSchema },
    async () => {
      const profile = authenticated();
      return profile
        ? result({ cart: cartView(store, profile, store.getCart(profile.id)) })
        : failure("UNAUTHORIZED", "Authentication is required.");
    },
  );

  server.registerTool(
    "preview_order",
    { description: "Validate the cart and create a short-lived order confirmation.", inputSchema: emptyInput, outputSchema },
    async () => {
      const profile = authenticated();
      if (!profile) return failure("UNAUTHORIZED", "Authentication is required.");
      const cart = store.getCart(profile.id);
      if (!cart.items.length) return failure("EMPTY_CART", "Cart is empty.");
      const valid = validateCart(store, profile, cart);
      if (!valid.ok) return failure(valid.code, valid.message, valid.details);
      const view = cartView(store, profile, cart);
      const confirmation = store.createConfirmation({
        userId: profile.id,
        cartId: cart.id,
        cartVersion: cart.version,
        snapshotHash: store.snapshotHash(cart),
        total: view.total,
        expiresAt: Date.now() + 5 * 60 * 1000,
        requiresHighValueConfirmation: view.total > 2000,
      });
      await store.persistence?.persistConfirmation?.(confirmation);
      return result({
        ...view,
        confirmationId: confirmation.id,
        confirmationExpiresAt: new Date(confirmation.expiresAt).toISOString(),
        requiresHighValueConfirmation: confirmation.requiresHighValueConfirmation,
      });
    },
  );

  server.registerTool(
    "place_order",
    {
      description: "Place an order only with explicit confirmation; above INR 2,000 also requires a server-issued approval nonce.",
      inputSchema: placeSchema.shape,
      outputSchema,
    },
    async ({ confirmationId, explicitConfirmation, approvalNonce, stage }) => {
      const profile = authenticated();
      if (!profile) return failure("UNAUTHORIZED", "Authentication is required.");
      if (!explicitConfirmation) return failure("EXPLICIT_CONFIRMATION_REQUIRED", "Explicit confirmation is required.");
      const confirmation = store.confirmations.get(confirmationId);
      const cart = store.getCart(profile.id);
      if (!confirmation || confirmation.userId !== profile.id || confirmation.expiresAt <= Date.now() || confirmation.consumedAt)
        return failure("INVALID_CONFIRMATION", "Confirmation is invalid, expired, or already consumed.");
      if (confirmation.cartVersion !== cart.version || confirmation.snapshotHash !== store.snapshotHash(cart))
        return failure("STALE_CONFIRMATION", "Cart changed after preview.");
      if (stage === "approve") {
        if (!confirmation.requiresHighValueConfirmation) return failure("NOT_REQUIRED", "Additional high-value approval is not required.");
        const approval = store.createApproval({
          userId: profile.id,
          confirmationId: confirmation.id,
          cartVersion: cart.version,
          expiresAt: Date.now() + 5 * 60 * 1000,
        });
        await store.persistence?.persistApproval?.(approval);
        return result({ approvalNonce: approval.nonce, expiresAt: new Date(approval.expiresAt).toISOString(), approvalStage: true });
      }
      const valid = validateCart(store, profile, cart);
      if (!valid.ok) return failure(valid.code, valid.message, valid.details);
      if (confirmation.requiresHighValueConfirmation) {
        if (approvalNonce) {
          const approval = store.approvals.get(approvalNonce);
          if (
            !approval ||
            approval.userId !== profile.id ||
            approval.confirmationId !== confirmation.id ||
            approval.cartVersion !== cart.version ||
            approval.expiresAt <= Date.now() ||
            approval.consumedAt
          )
            return failure("INVALID_HIGH_VALUE_APPROVAL", "High-value approval is invalid or expired.");
        } else return failure("HIGH_VALUE_APPROVAL_REQUIRED", "Additional explicit approval is required for this order.");
      }
      const restaurant = store.dataset.restaurantsById.get(cart.restaurantId!);
      const view = cartView(store, profile, cart);
      const order: Order = {
        id: randomUUID(),
        userId: profile.id,
        restaurantId: restaurant!.id,
        items: structuredClone(cart.items),
        total: view.total,
        etaMinutes: view.estimatedEtaMinutes!,
        status: "PLACED",
        address: profile.address,
        createdAt: now(),
        updatedAt: now(),
        idempotencyKey: confirmation.id,
      };
      if (store.persistence?.checkoutAtomic) {
        const persisted = await store.persistence.checkoutAtomic({
          userId: profile.id,
          confirmationId: confirmation.id,
          approvalNonce,
          order,
          cart,
          snapshotHash: store.snapshotHash(cart),
        });
        if (!persisted.ok) return failure(persisted.code, persisted.message);
      }
      const approval = approvalNonce ? store.approvals.get(approvalNonce) : undefined;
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
      } else store.saveCart(cart);
      return result({ order });
    },
  );

  server.registerTool(
    "track_order",
    {
      description: "Track the authenticated user's most recent order or a supplied owned order.",
      inputSchema: { orderId: z.string().uuid().optional() },
      outputSchema,
    },
    async ({ orderId }) => {
      const profile = authenticated();
      if (!profile) return failure("UNAUTHORIZED", "Authentication is required.");
      const order = orderId ? store.getOrderForUser(profile.id, orderId) : store.getOrdersForUser(profile.id)[0];
      return order ? result({ order }) : failure("ORDER_NOT_FOUND", "Order not found.");
    },
  );

  server.registerTool(
    "cancel_order",
    {
      description: "Cancel an eligible owned order; cancelled orders cannot progress.",
      inputSchema: { orderId: z.string().uuid() },
      outputSchema,
    },
    async ({ orderId }) => {
      const profile = authenticated();
      if (!profile) return failure("UNAUTHORIZED", "Authentication is required.");
      const order = store.getOrderForUser(profile.id, orderId);
      if (!order) return failure("ORDER_NOT_FOUND", "Order not found.");
      const cancelledAt = now();
      const updated = store.persistence?.cancelOrder
        ? await store.persistence.cancelOrder(profile.id, order.id, cancelledAt)
        : order.cancelledAt || !["PLACED", "ACCEPTED"].includes(order.status)
          ? null
          : Object.assign(order, { cancelledAt, updatedAt: cancelledAt });
      if (!updated) return failure("CANNOT_CANCEL", "Order is no longer eligible for cancellation.");
      Object.assign(order, updated);
      return result({ cancelled: true, order: updated });
    },
  );
}

export function attachMcp(app: Express, store: MemoryStore) {
  app.use("/mcp", (req, res, next) => {
    const request = req as Request & { userId?: string };
    const subject = verifyBearerToken(req.header("authorization"));
    if (!subject) return res.status(401).json({ error: { code: "UNAUTHORIZED", message: "Bearer authentication is required." } });
    request.userId = subject;
    return next();
  });
  app.post("/mcp", async (req, res) => {
    const userId = (req as Request & { userId?: string }).userId;
    if (!userId) return;
    try {
      const server = new McpServer({ name: "twiggy-genie", version: "0.3.0" });
      registerCommerceTools(server, store, userId);
      const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
      await server.connect(transport);
      await transport.handleRequest(req, res, req.body);
    } catch (error) {
      console.error("MCP request failed", error);
      if (!res.headersSent) res.status(500).json({ error: { code: "MCP_INTERNAL_ERROR", message: "MCP request failed." } });
    }
  });
  app.get("/mcp", (_req, res) => res.status(405).set("Allow", "POST").send("Method Not Allowed"));
  app.delete("/mcp", (_req, res) => res.status(405).set("Allow", "POST").send("Method Not Allowed"));
}
