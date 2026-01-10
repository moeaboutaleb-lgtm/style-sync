import { sql } from "drizzle-orm";
import { pgTable, text, varchar, boolean, timestamp, jsonb, index, uniqueIndex, serial, integer } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const sessions = pgTable(
  "sessions",
  {
    sid: varchar("sid").primaryKey(),
    sess: jsonb("sess").notNull(),
    expire: timestamp("expire").notNull(),
  },
  (table) => [index("IDX_session_expire").on(table.expire)],
);

export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  email: varchar("email").unique(),
  firstName: varchar("first_name"),
  lastName: varchar("last_name"),
  profileImageUrl: varchar("profile_image_url"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export type UpsertUser = typeof users.$inferInsert;
export type User = typeof users.$inferSelect;

export const clothingItems = pgTable("clothing_items", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  category: text("category").notNull(),
  source: text("source").notNull(),
  imageUrl: text("image_url").default(sql`NULL`),
  color: text("color").default(sql`NULL`),
  materials: text("materials").array().default(sql`ARRAY[]::text[]`),
  tags: text("tags").array().default(sql`ARRAY[]::text[]`),
  isSelected: boolean("is_selected").notNull().default(false),
}, (table) => [
  index("clothing_items_user_id_idx").on(table.userId),
  index("clothing_items_user_id_selected_idx").on(table.userId, table.isSelected),
]);

export const insertClothingItemSchema = createInsertSchema(clothingItems).omit({
  id: true,
  userId: true,
}).extend({
  imageUrl: z.string().nullable().optional(),
  color: z.string().nullable().optional(),
  materials: z.array(z.string()).optional().default([]),
  tags: z.array(z.string()).optional().default([]),
});

export type InsertClothingItem = z.infer<typeof insertClothingItemSchema>;
export type ClothingItem = typeof clothingItems.$inferSelect;

// Interface for AI clothing analysis response
export interface ClothingAnalysis {
  name: string;
  category: string | null;
  color: string | null;
  materials: string[];
  tags: string[];  // Style attributes: texture, fit, vibe, pattern details, features
}

export const userPreferences = pgTable("user_preferences", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().unique().references(() => users.id, { onDelete: "cascade" }),
  modelGender: text("model_gender").notNull().default("female"),
});

export const insertUserPreferencesSchema = createInsertSchema(userPreferences).omit({
  id: true,
  userId: true,
});

export type InsertUserPreferences = z.infer<typeof insertUserPreferencesSchema>;
export type UserPreferences = typeof userPreferences.$inferSelect;

export const savedOutfits = pgTable("saved_outfits", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  date: timestamp("date").notNull(),
  outfitName: text("outfit_name"),
  style: text("style").notNull(),
  selectedItemIds: text("selected_item_ids").array().notNull().default(sql`ARRAY[]::text[]`),
  aiSuggestedPieces: jsonb("ai_suggested_pieces").notNull().default(sql`'[]'::jsonb`),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertSavedOutfitSchema = createInsertSchema(savedOutfits).omit({
  id: true,
  userId: true,
  createdAt: true,
  updatedAt: true,
}).extend({
  date: z.string().or(z.date()),
  outfitName: z.string().optional().nullable(),
  selectedItemIds: z.array(z.string()),
  aiSuggestedPieces: z.array(z.any()),
});

export type InsertSavedOutfit = z.infer<typeof insertSavedOutfitSchema>;
export type SavedOutfit = typeof savedOutfits.$inferSelect;

// Daily Inspirations - Pool of AI-generated outfits refreshed daily
export const dailyInspirations = pgTable("daily_inspirations", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  date: timestamp("date").notNull(), // The date this inspiration is for
  occasion: text("occasion").notNull(), // Work, Casual, Date Night, Gym
  gender: text("gender").notNull().default("female"), // male or female
  weatherType: text("weather_type").notNull().default("mild"), // hot, cold, mild, rainy
  slot: text("slot").notNull().default("1"), // Slot 1, 2, or 3 within occasion
  name: text("name").notNull(), // "Power Linen Edit"
  description: text("description").notNull(), // "Breathable tailoring for the heat."
  heroImage: text("hero_image").notNull(), // URL to hero image
  compatibilityReason: text("compatibility_reason").notNull(), // AI styling note
  pieces: jsonb("pieces").notNull().default(sql`'[]'::jsonb`), // Array of piece objects
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => [
  index("daily_inspirations_date_idx").on(table.date),
  index("daily_inspirations_occasion_idx").on(table.occasion),
  index("daily_inspirations_gender_idx").on(table.gender),
  uniqueIndex("daily_inspirations_slot_unique_idx").on(table.date, table.occasion, table.gender, table.weatherType, table.slot),
]);

export const insertDailyInspirationSchema = createInsertSchema(dailyInspirations).omit({
  id: true,
  createdAt: true,
}).extend({
  date: z.string().or(z.date()),
  pieces: z.array(z.object({
    name: z.string(),
    brand: z.string().optional(),
    color: z.string().optional(),
    material: z.string().optional(),
    imageUrl: z.string().nullable().optional(),
    buyUrl: z.string().optional(),
  })),
});

export type InsertDailyInspiration = z.infer<typeof insertDailyInspirationSchema>;
export type DailyInspiration = typeof dailyInspirations.$inferSelect;

// User Inspiration Assignments - Tracks which inspirations were shown to each user today
export const userInspirationAssignments = pgTable("user_inspiration_assignments", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  date: timestamp("date").notNull(), // The date of assignment
  inspirationIds: jsonb("inspiration_ids").notNull().default(sql`'[]'::jsonb`), // Array of inspiration IDs by occasion
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => [
  index("user_inspiration_assignments_user_date_idx").on(table.userId, table.date),
]);

export const insertUserInspirationAssignmentSchema = createInsertSchema(userInspirationAssignments).omit({
  id: true,
  createdAt: true,
}).extend({
  date: z.string().or(z.date()),
  inspirationIds: z.record(z.string(), z.array(z.string())), // { "Work": ["id1", "id2"], "Casual": ["id3"] }
});

export type InsertUserInspirationAssignment = z.infer<typeof insertUserInspirationAssignmentSchema>;
export type UserInspirationAssignment = typeof userInspirationAssignments.$inferSelect;

// AI Metrics - Track API usage for dashboard analytics
export const aiMetrics = pgTable("ai_metrics", {
  id: serial("id").primaryKey(),
  provider: text("provider").notNull(), // 'claude', 'cloudflare', 'together', 'openai', 'gemini'
  task: text("task").notNull(), // 'outfit_generation', 'image_analysis', 'color_verification'
  success: boolean("success").notNull(),
  responseTime: integer("response_time"), // milliseconds
  tokensUsed: integer("tokens_used"),
  errorMessage: text("error_message"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => [
  index("ai_metrics_date_idx").on(table.createdAt),
  index("ai_metrics_provider_idx").on(table.provider),
]);

// Verification Cache - Store verification results to avoid duplicate API calls
export const verificationCache = pgTable("verification_cache", {
  id: serial("id").primaryKey(),
  imageUrl: text("image_url").notNull(),
  desiredColor: text("desired_color").notNull(),
  desiredMaterial: text("desired_material"),
  category: text("category").notNull(),
  isMatch: boolean("is_match").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => [
  // Composite unique constraint to prevent duplicates
  uniqueIndex("verification_cache_unique_idx").on(table.imageUrl, table.desiredColor, table.desiredMaterial, table.category),
  // Index for fast lookups
  index("verification_cache_lookup_idx").on(table.imageUrl, table.desiredColor),
  // Index for cleanup queries
  index("verification_cache_cleanup_idx").on(table.createdAt),
]);
