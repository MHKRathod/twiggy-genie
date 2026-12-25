import { createHash, randomBytes, randomUUID } from "node:crypto";
import type { Dataset } from "./data.js";
import type { Approval, Cart, Confirmation, ConversationState, Order, OrderStatus, User } from "./types.js";

export type PersistentStoreHooks = {
  persistUser?: (user: User) => Promise<void>;
  persistCart?: (cart: Cart) => Promise<void>;
  persistConfirmation?: (confirmation: Confirmation) => Promise<void>;
  persistApproval?: (approval: Approval) => Promise<void>;
  persistOrder?: (order: Order) => Promise<void>;
  cancelOrder?: (userId: string, orderId: string, cancelledAt: string) => Promise<Order | null>;
  transitionOrder?: (userId: string, orderId: string, next: OrderStatus, updatedAt: string) => Promise<Order | null>;
  persistConversation?: (conversation: ConversationState) => Promise<void>;
  checkoutAtomic?: (input: {
    userId: string;
    confirmationId: string;
    approvalNonce?: string;
    order: Order;
    cart: Cart;
    snapshotHash: string;
  }) => Promise<{ ok: true } | { ok: false; code: string; message: string }>;
};

export class MemoryStore {
  persistence?: PersistentStoreHooks;
  readonly users = new Map<string, User>();
  readonly usersByEmail = new Map<string, User>();
  readonly carts = new Map<string, Cart>();
  readonly confirmations = new Map<string, Confirmation>();
  readonly approvals = new Map<string, Approval>();
  readonly orders = new Map<string, Order>();
  readonly conversations = new Map<string, ConversationState>();
  constructor(readonly dataset: Dataset) {}
  createUser(input: Omit<User, "id" | "createdAt">): User {
    const user = { ...input, id: randomUUID(), createdAt: new Date().toISOString() };
    this.users.set(user.id, user);
    this.usersByEmail.set(user.email.toLowerCase(), user);
    const cart: Cart = { id: randomUUID(), userId: user.id, items: [], version: 0, updatedAt: new Date().toISOString() };
    this.carts.set(cart.id, cart);
    return user;
  }
  findUserByEmail(email: string) {
    return this.usersByEmail.get(email.toLowerCase());
  }
  getUser(id: string) {
    return this.users.get(id);
  }
  getConversation(userId: string, conversationId?: string) {
    const id = conversationId ?? randomUUID();
    const existing = this.conversations.get(id);
    if (existing && existing.userId !== userId) return undefined;
    if (existing) return existing;
    const conversation: ConversationState = { id, userId, messages: [], updatedAt: new Date().toISOString() };
    this.conversations.set(id, conversation);
    return conversation;
  }
  saveConversation(conversation: ConversationState) {
    this.conversations.set(conversation.id, conversation);
    void this.persistence?.persistConversation?.(conversation);
  }
  listConversations(userId: string) {
    return [...this.conversations.values()]
      .filter((conversation) => conversation.userId === userId)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }
  updateUser(id: string, changes: Partial<User>) {
    const user = this.users.get(id);
    if (!user) return undefined;
    Object.assign(user, changes);
    void this.persistence?.persistUser?.(user);
    return user;
  }
  getCart(userId: string): Cart {
    let cart = [...this.carts.values()].find((candidate) => candidate.userId === userId);
    if (!cart) {
      cart = { id: randomUUID(), userId, items: [], version: 0, updatedAt: new Date().toISOString() };
      this.carts.set(cart.id, cart);
    }
    return cart;
  }
  saveCart(cart: Cart) {
    cart.version += 1;
    cart.updatedAt = new Date().toISOString();
    this.carts.set(cart.id, cart);
    for (const confirmation of this.confirmations.values())
      if (confirmation.userId === cart.userId && confirmation.cartId === cart.id && !confirmation.consumedAt) {
        confirmation.expiresAt = 0;
        void this.persistence?.persistConfirmation?.(confirmation);
      }
  }
  createConfirmation(value: Omit<Confirmation, "id">) {
    const id = randomBytes(32).toString("base64url");
    const confirmation = { ...value, id };
    this.confirmations.set(id, confirmation);
    void this.persistence?.persistConfirmation?.(confirmation);
    return confirmation;
  }
  createApproval(value: Omit<Approval, "nonce">) {
    const nonce = randomBytes(32).toString("base64url");
    const approval = { ...value, nonce };
    this.approvals.set(nonce, approval);
    void this.persistence?.persistApproval?.(approval);
    return approval;
  }
  snapshotHash(cart: Cart) {
    return createHash("sha256")
      .update(JSON.stringify({ version: cart.version, restaurantId: cart.restaurantId, items: cart.items }))
      .digest("hex");
  }
  getOrderForUser(userId: string, orderId: string) {
    const order = this.orders.get(orderId);
    return order?.userId === userId ? order : undefined;
  }
  getOrdersForUser(userId: string) {
    return [...this.orders.values()].filter((order) => order.userId === userId).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }
  createOrder(order: Order) {
    this.orders.set(order.id, order);
    void this.persistence?.persistOrder?.(order);
  }
  transition(order: Order, next: OrderStatus) {
    const allowed: Record<OrderStatus, OrderStatus[]> = {
      PLACED: ["ACCEPTED"],
      ACCEPTED: ["PREPARING"],
      PREPARING: ["OUT_FOR_DELIVERY"],
      OUT_FOR_DELIVERY: ["DELIVERED"],
      DELIVERED: [],
    };
    if (order.cancelledAt || !allowed[order.status].includes(next)) return false;
    order.status = next;
    order.updatedAt = new Date().toISOString();
    void this.persistence?.persistOrder?.(order);
    return true;
  }
}
