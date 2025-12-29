import { users, clothingItems, userPreferences, savedOutfits, type User, type UpsertUser, type ClothingItem, type InsertClothingItem, type UserPreferences, type InsertUserPreferences, type SavedOutfit, type InsertSavedOutfit } from "@shared/schema";
import { db } from "./db";
import { eq, and, gte, lte, sql } from "drizzle-orm";

export interface IStorage {
  // Replit Auth user operations (mandatory)
  getUser(id: string): Promise<User | undefined>;
  upsertUser(user: UpsertUser): Promise<User>;
  
  // Clothing items operations (per user)
  getAllClothingItems(userId: string): Promise<ClothingItem[]>;
  getAllClothingItemsLite(userId: string): Promise<Omit<ClothingItem, 'imageUrl'>[]>;
  getClothingItem(id: string, userId: string): Promise<ClothingItem | undefined>;
  getClothingItemImage(id: string, userId: string): Promise<string | null>;
  createClothingItem(item: InsertClothingItem, userId: string): Promise<ClothingItem>;
  toggleClothingItemSelection(id: string, userId: string): Promise<ClothingItem | undefined>;
  setClothingItemsSelection(userId: string, selectedIds: string[]): Promise<void>;
  updateClothingItemTags(id: string, userId: string, tags: string[]): Promise<ClothingItem | undefined>;
  clearAllClothingItems(userId: string): Promise<void>;
  
  // User preferences operations (per user)
  getUserPreferences(userId: string): Promise<UserPreferences>;
  updateUserPreferences(userId: string, prefs: Partial<InsertUserPreferences>): Promise<UserPreferences>;
  
  // Saved outfits operations (per user)
  getSavedOutfits(userId: string, startDate?: Date, endDate?: Date): Promise<SavedOutfit[]>;
  getSavedOutfitByDate(userId: string, date: Date): Promise<SavedOutfit | undefined>;
  createSavedOutfit(outfit: InsertSavedOutfit, userId: string): Promise<SavedOutfit>;
  updateSavedOutfit(id: string, userId: string, updates: Partial<InsertSavedOutfit>): Promise<SavedOutfit | undefined>;
  deleteSavedOutfit(id: string, userId: string): Promise<void>;
}

export class DatabaseStorage implements IStorage {
  // Replit Auth user operations
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user || undefined;
  }

  async upsertUser(userData: UpsertUser): Promise<User> {
    const [user] = await db
      .insert(users)
      .values(userData)
      .onConflictDoUpdate({
        target: users.id,
        set: {
          ...userData,
          updatedAt: new Date(),
        },
      })
      .returning();
    return user;
  }

  // Clothing items operations (per user) - returns full items including images
  async getAllClothingItems(userId: string): Promise<ClothingItem[]> {
    const startTime = Date.now();
    console.log(`[DB] Starting getAllClothingItems for user ${userId}`);
    const result = await db.select().from(clothingItems).where(eq(clothingItems.userId, userId));
    console.log(`[DB] getAllClothingItems completed in ${Date.now() - startTime}ms, returned ${result.length} items`);
    return result;
  }
  
  // Get clothing items without image data for fast list loading
  async getAllClothingItemsLite(userId: string): Promise<Omit<ClothingItem, 'imageUrl'>[]> {
    const startTime = Date.now();
    console.log(`[DB] Starting getAllClothingItemsLite for user ${userId}`);
    const result = await db.select({
      id: clothingItems.id,
      userId: clothingItems.userId,
      name: clothingItems.name,
      category: clothingItems.category,
      source: clothingItems.source,
      color: clothingItems.color,
      materials: clothingItems.materials,
      tags: clothingItems.tags,
      isSelected: clothingItems.isSelected,
    }).from(clothingItems).where(eq(clothingItems.userId, userId));
    console.log(`[DB] getAllClothingItemsLite completed in ${Date.now() - startTime}ms, returned ${result.length} items`);
    return result;
  }
  
  // Get just the image for a single item (for lazy loading)
  async getClothingItemImage(id: string, userId: string): Promise<string | null> {
    const [item] = await db.select({
      imageUrl: clothingItems.imageUrl,
    }).from(clothingItems).where(and(
      eq(clothingItems.id, id),
      eq(clothingItems.userId, userId)
    ));
    return item?.imageUrl || null;
  }

  async getClothingItem(id: string, userId: string): Promise<ClothingItem | undefined> {
    const [item] = await db
      .select()
      .from(clothingItems)
      .where(and(
        eq(clothingItems.id, id),
        eq(clothingItems.userId, userId)
      ));
    return item || undefined;
  }

  async createClothingItem(insertItem: InsertClothingItem, userId: string): Promise<ClothingItem> {
    const [item] = await db
      .insert(clothingItems)
      .values({ ...insertItem, userId })
      .returning();
    return item;
  }

  async toggleClothingItemSelection(id: string, userId: string): Promise<ClothingItem | undefined> {
    const item = await this.getClothingItem(id, userId);
    if (!item) return undefined;
    
    const [updated] = await db
      .update(clothingItems)
      .set({ isSelected: !item.isSelected })
      .where(and(
        eq(clothingItems.id, id),
        eq(clothingItems.userId, userId)
      ))
      .returning();
    
    return updated;
  }

  async setClothingItemsSelection(userId: string, selectedIds: string[]): Promise<void> {
    // First, deselect all items for this user
    await db
      .update(clothingItems)
      .set({ isSelected: false })
      .where(eq(clothingItems.userId, userId));
    
    // Then, select the specified items
    if (selectedIds.length > 0) {
      for (const id of selectedIds) {
        await db
          .update(clothingItems)
          .set({ isSelected: true })
          .where(and(
            eq(clothingItems.id, id),
            eq(clothingItems.userId, userId)
          ));
      }
    }
  }

  async updateClothingItemTags(id: string, userId: string, tags: string[]): Promise<ClothingItem | undefined> {
    const item = await this.getClothingItem(id, userId);
    if (!item) return undefined;
    
    const [updated] = await db
      .update(clothingItems)
      .set({ tags })
      .where(and(
        eq(clothingItems.id, id),
        eq(clothingItems.userId, userId)
      ))
      .returning();
    
    return updated;
  }

  async clearAllClothingItems(userId: string): Promise<void> {
    await db.delete(clothingItems).where(eq(clothingItems.userId, userId));
  }

  // User preferences operations (per user)
  async getUserPreferences(userId: string): Promise<UserPreferences> {
    const [prefs] = await db.select().from(userPreferences).where(eq(userPreferences.userId, userId));
    if (!prefs) {
      const [newPrefs] = await db
        .insert(userPreferences)
        .values({ userId, modelGender: "female" })
        .returning();
      return newPrefs;
    }
    return prefs;
  }

  async updateUserPreferences(userId: string, updates: Partial<InsertUserPreferences>): Promise<UserPreferences> {
    const current = await this.getUserPreferences(userId);
    const [updated] = await db
      .update(userPreferences)
      .set(updates)
      .where(eq(userPreferences.id, current.id))
      .returning();
    return updated;
  }

  // Saved outfits operations (per user)
  async getSavedOutfits(userId: string, startDate?: Date, endDate?: Date): Promise<SavedOutfit[]> {
    let query = db.select().from(savedOutfits).where(eq(savedOutfits.userId, userId));
    
    if (startDate && endDate) {
      return await db
        .select()
        .from(savedOutfits)
        .where(and(
          eq(savedOutfits.userId, userId),
          gte(savedOutfits.date, startDate),
          lte(savedOutfits.date, endDate)
        ));
    }
    
    return await query;
  }

  async getSavedOutfitByDate(userId: string, date: Date): Promise<SavedOutfit | undefined> {
    const startOfDay = new Date(date);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(date);
    endOfDay.setHours(23, 59, 59, 999);

    const [outfit] = await db
      .select()
      .from(savedOutfits)
      .where(and(
        eq(savedOutfits.userId, userId),
        gte(savedOutfits.date, startOfDay),
        lte(savedOutfits.date, endOfDay)
      ));
    
    return outfit || undefined;
  }

  async createSavedOutfit(insertOutfit: InsertSavedOutfit, userId: string): Promise<SavedOutfit> {
    const date = typeof insertOutfit.date === 'string' ? new Date(insertOutfit.date) : insertOutfit.date;
    
    const existing = await this.getSavedOutfitByDate(userId, date);
    if (existing) {
      throw new Error(`DUPLICATE_OUTFIT: An outfit already exists for ${date.toISOString().split('T')[0]}`);
    }
    
    const [outfit] = await db
      .insert(savedOutfits)
      .values({ 
        ...insertOutfit, 
        date,
        userId 
      })
      .returning();
    return outfit;
  }

  async updateSavedOutfit(id: string, userId: string, updates: Partial<InsertSavedOutfit>): Promise<SavedOutfit | undefined> {
    const [outfit] = await db
      .select()
      .from(savedOutfits)
      .where(and(
        eq(savedOutfits.id, id),
        eq(savedOutfits.userId, userId)
      ));
    
    if (!outfit) return undefined;

    const updateData: any = { ...updates };
    if (updates.date) {
      updateData.date = typeof updates.date === 'string' ? new Date(updates.date) : updates.date;
    }
    updateData.updatedAt = new Date();

    const [updated] = await db
      .update(savedOutfits)
      .set(updateData)
      .where(and(
        eq(savedOutfits.id, id),
        eq(savedOutfits.userId, userId)
      ))
      .returning();
    
    return updated;
  }

  async deleteSavedOutfit(id: string, userId: string): Promise<void> {
    await db
      .delete(savedOutfits)
      .where(and(
        eq(savedOutfits.id, id),
        eq(savedOutfits.userId, userId)
      ));
  }
}

export const storage = new DatabaseStorage();
