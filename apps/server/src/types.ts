import type { Allergen, City, Diet } from "../../../packages/contracts/src/index.js";

export type Restaurant = {
  id: string;
  name: string;
  city: City;
  cuisine: string;
  description: string;
  lat: number;
  lng: number;
  rating: number;
  open_hours: string;
  is_open: boolean;
  price_band: number;
};
export type Dish = {
  id: string;
  restaurant_id: string;
  name: string;
  veg_type: "veg" | "egg" | "nonveg";
  jain_friendly: boolean;
  spice_level: number;
  allergens: Allergen[];
  price: number;
  prep_minutes: number;
  rating: number;
};
export type User = {
  id: string;
  email: string;
  passwordHash: string;
  address?: string;
  city: City;
  latitude?: number;
  longitude?: number;
  diet: Diet;
  allergens: Allergen[];
  budget?: number;
  createdAt: string;
};
export type CartLine = {
  dishId: string;
  restaurantId: string;
  name: string;
  quantity: number;
  unitPrice: number;
  price: number;
  allergens: Allergen[];
  vegType: Dish["veg_type"];
  jainFriendly: boolean;
  prepMinutes: number;
};
export type Cart = {
  id: string;
  userId: string;
  restaurantId?: string;
  items: CartLine[];
  version: number;
  budgetOverride?: number;
  updatedAt: string;
};
export type Confirmation = {
  id: string;
  userId: string;
  cartId: string;
  cartVersion: number;
  snapshotHash: string;
  total: number;
  expiresAt: number;
  consumedAt?: number;
  requiresHighValueConfirmation: boolean;
};
export type Approval = {
  nonce: string;
  userId: string;
  confirmationId: string;
  cartVersion: number;
  expiresAt: number;
  consumedAt?: number;
};
export type OrderStatus = "PLACED" | "ACCEPTED" | "PREPARING" | "OUT_FOR_DELIVERY" | "DELIVERED";
export type Order = {
  id: string;
  userId: string;
  restaurantId: string;
  items: CartLine[];
  total: number;
  etaMinutes: number;
  status: OrderStatus;
  address?: string;
  createdAt: string;
  updatedAt: string;
  idempotencyKey: string;
  cancelledAt?: string;
};

export type ConversationMessage = {
  role: "user" | "assistant";
  content: string;
  createdAt: string;
};

export type AgentConstraints = {
  city?: City;
  query?: string;
  /** Natural-language restaurant identity; resolved against the authoritative catalogue. */
  restaurant?: string;
  restaurantId?: string;
  diet?: Diet;
  excludeAllergens?: Allergen[];
  minPrice?: number;
  maxPrice?: number;
  explicitBudget?: number;
  exactPrice?: number;
  minRating?: number;
  exactRating?: number;
  maxEta?: number;
  quantity?: number;
  ranking?: "cheapest" | "highest_rated" | "fastest";
  tieBreak?: "cheapest" | "highest_rated" | "fastest";
  resultCount?: number;
  excludeDishIds?: string[];
};

export type ConversationResult = {
  dishId: string;
  restaurantId: string;
  restaurantName?: string;
  restaurantCuisine?: string;
  name: string;
  price: number;
  rating?: number;
  etaMinutes?: number;
  vegType?: Dish["veg_type"];
  jainFriendly?: boolean;
  spiceLevel?: number;
  allergens?: Allergen[];
};

export type ConversationState = {
  id: string;
  userId: string;
  messages: ConversationMessage[];
  lastSearch?: {
    resultSetId?: string;
    city: string;
    query?: string;
    dishId?: string;
    restaurantId?: string;
    maxPrice?: number;
    results?: ConversationResult[];
    /** Exact ordered dish IDs rendered in the latest numbered list. */
    displayedDishIds?: string[];
    selectedDishId?: string;
    selectedReason?: "cheapest" | "highest_rated" | "fastest" | "explicit";
  };
  pendingConfirmationId?: string;
  pendingRequiresHighValueApproval?: boolean;
  approvalNonce?: string;
  lastOrderId?: string;
  lastCart?: { items: Array<{ dishId: string; name: string; quantity: number; unitPrice?: number; restaurantId?: string }> };
  activeConstraints?: AgentConstraints;
  pendingClarification?: string;
  updatedAt: string;
};
