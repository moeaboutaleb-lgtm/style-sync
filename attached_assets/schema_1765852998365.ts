import { sql } from "drizzle-orm";
import { pgTable, text, varchar, boolean, timestamp, jsonb, index, uniqueIndex } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// Session storage table for Replit Auth
// (IMPORTANT) This table is mandatory for Replit Auth, don't drop it.
export const sessions = pgTable(
  "sessions",
  {
    sid: varchar("sid").primaryKey(),
    sess: jsonb("sess").notNull(),
    expire: timestamp("expire").notNull(),
  },
  (table) => [index("IDX_session_expire").on(table.expire)],
);

// User storage table for Replit Auth
// (IMPORTANT) This table is mandatory for Replit Auth, don't drop it.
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
}, (table) => ({
  uniqueUserOutfitPerDay: uniqueIndex("unique_user_outfit_per_day").on(table.userId, sql`DATE(${table.date})`),
}));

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
