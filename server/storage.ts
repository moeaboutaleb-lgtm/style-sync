import { users, clothingItems, userPreferences, savedOutfits, dailyInspirations, userInspirationAssignments, type User, type UpsertUser, type ClothingItem, type InsertClothingItem, type UserPreferences, type InsertUserPreferences, type SavedOutfit, type InsertSavedOutfit, type DailyInspiration, type InsertDailyInspiration, type UserInspirationAssignment, type InsertUserInspirationAssignment } from "@shared/schema";
import { db } from "./db";
import { eq, and, gte, lte, sql, inArray, desc } from "drizzle-orm";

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
  deleteClothingItem(id: string, userId: string): Promise<void>;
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

  async deleteClothingItem(id: string, userId: string): Promise<void> {
    await db.delete(clothingItems).where(and(
      eq(clothingItems.id, id),
      eq(clothingItems.userId, userId)
    ));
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

  // Daily Inspirations operations
  async getDailyInspirations(date: Date, gender: string, weatherType?: string): Promise<DailyInspiration[]> {
    const startOfDay = new Date(date);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(date);
    endOfDay.setHours(23, 59, 59, 999);

    const baseConditions = [
      gte(dailyInspirations.date, startOfDay),
      lte(dailyInspirations.date, endOfDay),
      eq(dailyInspirations.gender, gender),
    ];
    
    // Try weather-specific first if provided
    if (weatherType) {
      const weatherResults = await db.select().from(dailyInspirations).where(and(...baseConditions, eq(dailyInspirations.weatherType, weatherType)));
      if (weatherResults.length > 0) {
        return weatherResults;
      }
      // Fallback: return ANY data for this gender if no weather match
      console.log(`No ${weatherType} inspirations found for ${gender}, falling back to any available`);
    }

    // Return any available for this gender
    return db.select().from(dailyInspirations).where(and(...baseConditions));
  }

  async getDailyInspirationsByIds(ids: string[]): Promise<DailyInspiration[]> {
    if (ids.length === 0) return [];
    return db.select().from(dailyInspirations).where(inArray(dailyInspirations.id, ids));
  }

  async getLatestAvailableInspirations(gender: string, weatherType?: string): Promise<DailyInspiration[]> {
    const OCCASIONS = ['Work', 'Casual', 'Date Night', 'Gym'];
    
    // Get all distinct dates with inspirations for this gender, ordered newest first
    const datesResult = await db
      .selectDistinct({ date: dailyInspirations.date })
      .from(dailyInspirations)
      .where(eq(dailyInspirations.gender, gender))
      .orderBy(desc(dailyInspirations.date))
      .limit(10); // Check up to 10 days back

    for (const row of datesResult) {
      const checkDate = new Date(row.date);
      const startOfDay = new Date(checkDate);
      startOfDay.setHours(0, 0, 0, 0);
      const endOfDay = new Date(checkDate);
      endOfDay.setHours(23, 59, 59, 999);

      // Build query conditions - filter by weather type if provided
      const conditions = [
        gte(dailyInspirations.date, startOfDay),
        lte(dailyInspirations.date, endOfDay),
        eq(dailyInspirations.gender, gender)
      ];
      
      if (weatherType) {
        conditions.push(eq(dailyInspirations.weatherType, weatherType));
      }

      const dayInspirations = await db.select().from(dailyInspirations).where(and(...conditions));

      // Check if this day has all 4 occasions with at least 2 each for this weather type
      const occasionCounts: Record<string, number> = {};
      for (const insp of dayInspirations) {
        occasionCounts[insp.occasion] = (occasionCounts[insp.occasion] || 0) + 1;
      }
      
      const isComplete = OCCASIONS.every(occ => (occasionCounts[occ] || 0) >= 2);
      
      if (isComplete) {
        console.log(`Fallback: Using COMPLETE ${weatherType || 'any'} inspirations from ${startOfDay.toISOString().split('T')[0]} for ${gender} (${dayInspirations.length} total)`);
        return dayInspirations;
      }
      
      console.log(`Skipping ${startOfDay.toISOString().split('T')[0]} for ${weatherType || 'any'} - incomplete (${Object.entries(occasionCounts).map(([k,v]) => `${k}:${v}`).join(', ')})`);
    }

    console.log(`No complete ${weatherType || 'any'} inspiration day found for ${gender}`);
    return [];
  }

  async createDailyInspiration(inspiration: InsertDailyInspiration): Promise<DailyInspiration> {
    const date = typeof inspiration.date === 'string' ? new Date(inspiration.date) : inspiration.date;
    const [created] = await db
      .insert(dailyInspirations)
      .values({ ...inspiration, date })
      .returning();
    return created;
  }

  async createManyDailyInspirations(inspirations: InsertDailyInspiration[]): Promise<DailyInspiration[]> {
    if (inspirations.length === 0) return [];
    const values = inspirations.map(insp => ({
      ...insp,
      date: typeof insp.date === 'string' ? new Date(insp.date) : insp.date,
    }));
    // Use ON CONFLICT DO NOTHING for concurrency safety - if another process
    // already inserted this slot, we skip rather than fail
    return db.insert(dailyInspirations).values(values).onConflictDoNothing().returning();
  }

  async clearDailyInspirations(beforeDate: Date): Promise<void> {
    await db.delete(dailyInspirations).where(lte(dailyInspirations.date, beforeDate));
  }

  async clearDailyInspirationsForCohort(date: Date, gender: string, weatherType: string): Promise<void> {
    const startOfDay = new Date(date);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(date);
    endOfDay.setHours(23, 59, 59, 999);

    await db.delete(dailyInspirations).where(
      and(
        gte(dailyInspirations.date, startOfDay),
        lte(dailyInspirations.date, endOfDay),
        eq(dailyInspirations.gender, gender),
        eq(dailyInspirations.weatherType, weatherType)
      )
    );
  }

  // User Inspiration Assignments
  async getUserInspirationAssignment(userId: string, date: Date): Promise<UserInspirationAssignment | undefined> {
    const startOfDay = new Date(date);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(date);
    endOfDay.setHours(23, 59, 59, 999);

    const [assignment] = await db.select().from(userInspirationAssignments).where(
      and(
        eq(userInspirationAssignments.userId, userId),
        gte(userInspirationAssignments.date, startOfDay),
        lte(userInspirationAssignments.date, endOfDay)
      )
    );
    return assignment || undefined;
  }

  async createUserInspirationAssignment(assignment: InsertUserInspirationAssignment & { userId: string }): Promise<UserInspirationAssignment> {
    const date = typeof assignment.date === 'string' ? new Date(assignment.date) : assignment.date;
    const [created] = await db
      .insert(userInspirationAssignments)
      .values({ ...assignment, date })
      .returning();
    return created;
  }

  async deleteUserInspirationAssignment(userId: string, date: Date): Promise<void> {
    const startOfDay = new Date(date);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(date);
    endOfDay.setHours(23, 59, 59, 999);

    await db.delete(userInspirationAssignments).where(
      and(
        eq(userInspirationAssignments.userId, userId),
        gte(userInspirationAssignments.date, startOfDay),
        lte(userInspirationAssignments.date, endOfDay)
      )
    );
  }

  async clearOldAssignments(beforeDate: Date): Promise<void> {
    await db.delete(userInspirationAssignments).where(lte(userInspirationAssignments.date, beforeDate));
  }

  async upsertDailyInspiration(inspiration: InsertDailyInspiration): Promise<DailyInspiration> {
    const date = typeof inspiration.date === 'string' ? new Date(inspiration.date) : inspiration.date;
    const [result] = await db
      .insert(dailyInspirations)
      .values({ ...inspiration, date })
      .onConflictDoUpdate({
        target: [dailyInspirations.date, dailyInspirations.occasion, dailyInspirations.gender, dailyInspirations.weatherType, dailyInspirations.slot],
        set: {
          name: inspiration.name,
          description: inspiration.description,
          heroImage: inspiration.heroImage,
          compatibilityReason: inspiration.compatibilityReason,
          pieces: inspiration.pieces,
        },
      })
      .returning();
    return result;
  }

  async upsertManyDailyInspirations(inspirations: InsertDailyInspiration[]): Promise<DailyInspiration[]> {
    if (inspirations.length === 0) return [];
    const results: DailyInspiration[] = [];
    for (const insp of inspirations) {
      const result = await this.upsertDailyInspiration(insp);
      results.push(result);
    }
    return results;
  }

  async getCohortStatus(date: Date): Promise<{
    complete: Array<{ gender: string; weatherType: string; occasion: string; count: number }>;
    incomplete: Array<{ gender: string; weatherType: string; occasion: string; count: number }>;
    summary: { total: number; complete: number; incomplete: number };
  }> {
    const startOfDay = new Date(date);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(date);
    endOfDay.setHours(23, 59, 59, 999);

    const rows = await db.select({
      gender: dailyInspirations.gender,
      weatherType: dailyInspirations.weatherType,
      occasion: dailyInspirations.occasion,
      count: sql<number>`count(*)::int`,
    })
      .from(dailyInspirations)
      .where(and(
        gte(dailyInspirations.date, startOfDay),
        lte(dailyInspirations.date, endOfDay)
      ))
      .groupBy(dailyInspirations.gender, dailyInspirations.weatherType, dailyInspirations.occasion);

    const complete: Array<{ gender: string; weatherType: string; occasion: string; count: number }> = [];
    const incomplete: Array<{ gender: string; weatherType: string; occasion: string; count: number }> = [];

    for (const row of rows) {
      if (row.count >= 3) {
        complete.push(row);
      } else {
        incomplete.push(row);
      }
    }

    return {
      complete,
      incomplete,
      summary: { total: rows.length, complete: complete.length, incomplete: incomplete.length },
    };
  }

  async getIncompleteCohorts(date: Date, genders: string[], weatherTypes: string[], occasions: string[]): Promise<Array<{ gender: string; weatherType: string; occasion: string }>> {
    const status = await this.getCohortStatus(date);
    const existingCohorts = new Set(
      [...status.complete, ...status.incomplete]
        .filter(c => c.count >= 3)
        .map(c => `${c.gender}|${c.weatherType}|${c.occasion}`)
    );

    const missing: Array<{ gender: string; weatherType: string; occasion: string }> = [];
    for (const gender of genders) {
      for (const weatherType of weatherTypes) {
        for (const occasion of occasions) {
          const key = `${gender}|${weatherType}|${occasion}`;
          if (!existingCohorts.has(key)) {
            missing.push({ gender, weatherType, occasion });
          }
        }
      }
    }
    return missing;
  }

  async getDailyInspirationsExact(date: Date, gender: string, weatherType: string, occasion: string): Promise<DailyInspiration[]> {
    const startOfDay = new Date(date);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(date);
    endOfDay.setHours(23, 59, 59, 999);

    return db.select().from(dailyInspirations).where(and(
      gte(dailyInspirations.date, startOfDay),
      lte(dailyInspirations.date, endOfDay),
      eq(dailyInspirations.gender, gender),
      eq(dailyInspirations.weatherType, weatherType),
      eq(dailyInspirations.occasion, occasion)
    ));
  }
}

export const storage = new DatabaseStorage();
