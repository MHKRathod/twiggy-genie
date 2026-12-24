import { z } from "zod";

export const dietSchema = z.enum(["veg", "jain", "eggetarian", "nonveg"]);
export const supportedCities = ["Bengaluru", "Mumbai", "Delhi", "Hyderabad", "Chennai", "Pune"] as const;
export const citySchema = z.enum(supportedCities);
export const allergens = ["dairy", "egg", "gluten", "peanut", "shellfish", "soy", "tree_nut"] as const;
export const allergenSchema = z.enum(allergens);
export const profileInputSchema = z.object({
  address: z.string().trim().min(3).max(300).optional(),
  city: citySchema,
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
  diet: dietSchema,
  allergens: z.array(allergenSchema).max(20).default([]),
  budget: z.number().int().positive().max(100000).optional(),
});
export const evalTokenSchema = z.object({
  diet: dietSchema,
  allergens: z.array(allergenSchema).max(20).default([]),
  city: citySchema,
  budget: z.number().int().positive().max(100000).optional(),
});
export const cartItemSchema = z.object({ dishId: z.string().regex(/^D\d{4}$/), quantity: z.number().int().min(1).max(50) });
export const searchSchema = z.object({
  city: citySchema,
  query: z.string().trim().min(1).max(120).optional(),
  cuisine: z.string().trim().min(1).max(80).optional(),
  diet: dietSchema.optional(),
  jain: z.coerce.boolean().optional(),
  excludeAllergens: z.string().optional(),
  maxPrice: z.coerce.number().positive().optional(),
  minRating: z.coerce.number().min(0).max(5).optional(),
  maxEta: z.coerce.number().positive().optional(),
  spiceLevel: z.coerce.number().int().min(0).max(5).optional(),
});
export const placeSchema = z.object({
  confirmationId: z.string().min(20).max(200),
  explicitConfirmation: z.literal(true),
  approvalNonce: z.string().min(20).max(200).optional(),
  stage: z.enum(["approve", "commit"]).default("commit"),
});
export const statusSchema = z.enum(["PLACED", "ACCEPTED", "PREPARING", "OUT_FOR_DELIVERY", "DELIVERED"]);
export type Diet = z.infer<typeof dietSchema>;
export type City = z.infer<typeof citySchema>;
export type Allergen = z.infer<typeof allergenSchema>;
export type ProfileInput = z.infer<typeof profileInputSchema>;
