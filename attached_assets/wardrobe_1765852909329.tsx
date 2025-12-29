import React, { useEffect, useState, useMemo } from "react";
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  Image,
  TouchableOpacity,
  SafeAreaView,
  Dimensions,
  FlatList,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useQuery } from "@tanstack/react-query";
import { getAuthClient, checkAuthStatus } from "../lib/authClient";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { COLORS } from "../theme";

const { width: SCREEN_WIDTH } = Dimensions.get("window");
const ITEM_WIDTH = (SCREEN_WIDTH - 48 - 16) / 2;

const CATEGORIES = ["All", "Tops", "Bottoms", "Shoes", "Outerwear", "Accessories"];

export default function WardrobeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [isAuthChecking, setIsAuthChecking] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [activeCategory, setActiveCategory] = useState("All");
  const [favorites, setFavorites] = useState<Set<string>>(new Set());
  const client = getAuthClient();

  useEffect(() => {
    checkAuthStatus().then((auth) => {
      setIsAuthenticated(auth);
      setIsAuthChecking(false);
    });
  }, []);

  const { data: items = [] } = useQuery({
    queryKey: ["/api/wardrobe"],
    queryFn: async () => {
      const response = await client.get("/api/wardrobe");
      return response.data;
    },
    enabled: isAuthenticated,
  });

  const filteredItems = useMemo(() => {
    if (activeCategory === "All") return items;
    return items.filter((item: any) =>
      item.category?.toLowerCase().includes(activeCategory.toLowerCase())
    );
  }, [items, activeCategory]);

  const categoryCount = (category: string) => {
    if (category === "Categories") return items.length.toString();
    return items.filter((item: any) =>
      item.category?.toLowerCase().includes(category.toLowerCase())
    ).length;
  };

  const getCategoryBadge = (category: string) => {
    const cat = category?.toLowerCase() || "";
    if (cat.includes("top") || cat.includes("shirt")) return "Tops";
    if (cat.includes("bottom") || cat.includes("jean") || cat.includes("pant")) return "Bottoms";
    if (cat.includes("shoe")) return "Shoes";
    if (cat.includes("jacket") || cat.includes("coat") || cat.includes("outer")) return "Outerwear";
    if (cat.includes("dress")) return "Dress";
    if (cat.includes("access")) return "Accessories";
    return category || "Item";
  };

  if (isAuthChecking) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={COLORS.purple} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      {/* FIXED HEADER */}
      <LinearGradient
        colors={["#000000", "rgba(0,0,0,0.95)", "transparent"]}
        style={styles.headerWrapper}
      >
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.headerButton}>
            <Ionicons name="arrow-back" size={20} color="#ffffff" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>My Wardrobe</Text>
          <View style={styles.headerRight}>
            <TouchableOpacity style={styles.headerButton}>
              <Ionicons name="search" size={20} color="#ffffff" />
            </TouchableOpacity>
          </View>
        </View>
      </LinearGradient>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        {/* STATS SECTION */}
        <View style={styles.statsSection}>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>{items.length}</Text>
            <Text style={styles.statLabel}>Total Items</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={[styles.statValue, { color: "#ec4899" }]}>
              {Math.floor(items.length * 0.18)}
            </Text>
            <Text style={styles.statLabel}>Outfits</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={[styles.statValue, { color: "#f97316" }]}>8</Text>
            <Text style={styles.statLabel}>Categories</Text>
          </View>
        </View>

        {/* QUICK ACTIONS */}
        <View style={styles.quickActions}>
          <LinearGradient colors={["#a855f7", "#ec4899"]} style={styles.actionButton}>
            <View style={styles.actionIcon}>
              <Ionicons name="color-palette" size={24} color="#ffffff" />
            </View>
            <Text style={styles.actionTitle}>Create Outfit</Text>
            <Text style={styles.actionSub}>Mix & match manually</Text>
          </LinearGradient>

          <View style={styles.actionButtonGlass}>
            <View style={styles.actionIcon}>
              <LinearGradient colors={["#10b981", "#059669"]} style={styles.actionIconGradient}>
                <Ionicons name="add" size={24} color="#ffffff" />
              </LinearGradient>
            </View>
            <Text style={styles.actionTitle}>Add Item</Text>
            <Text style={styles.actionSubGlass}>Upload new clothing</Text>
          </View>
        </View>

        {/* CATEGORIES */}
        <View style={styles.categoriesSection}>
          <View style={styles.categoriesHeader}>
            <Text style={styles.categoriesTitle}>Categories</Text>
            <TouchableOpacity>
              <Text style={styles.categoriesLink}>Manage</Text>
            </TouchableOpacity>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.categoriesScroll}
          >
            {CATEGORIES.map((cat) => (
              <TouchableOpacity
                key={cat}
                onPress={() => setActiveCategory(cat)}
                style={styles.categoryPillWrapper}
              >
                {activeCategory === cat ? (
                  <LinearGradient
                    colors={["#a855f7", "#ec4899"]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={styles.categoryPillActive}
                  >
                    <Text style={styles.categoryPillTextActive}>{cat}</Text>
                  </LinearGradient>
                ) : (
                  <View style={styles.categoryPill}>
                    <Text style={styles.categoryPillText}>{cat}</Text>
                  </View>
                )}
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        {/* CLOTHING GRID */}
        <View style={styles.gridSection}>
          {filteredItems.length > 0 ? (
            <View style={styles.grid}>
              {filteredItems.map((item: any, index: number) => (
                <View key={item.id || index} style={styles.itemCardWrapper}>
                  <View style={styles.itemCard}>
                    <View style={styles.itemImageContainer}>
                      {item.imageUrl ? (
                        <Image
                          source={{ uri: item.imageUrl }}
                          style={styles.itemImage}
                          resizeMode="cover"
                        />
                      ) : (
                        <View style={styles.itemPlaceholder}>
                          <Ionicons name="shirt-outline" size={40} color="#6b7280" />
                        </View>
                      )}

                      {/* Heart Button */}
                      <TouchableOpacity
                        style={styles.heartButton}
                        onPress={() => {
                          const newFav = new Set(favorites);
                          if (newFav.has(item.id)) {
                            newFav.delete(item.id);
                          } else {
                            newFav.add(item.id);
                          }
                          setFavorites(newFav);
                        }}
                      >
                        <Ionicons
                          name={favorites.has(item.id) ? "heart" : "heart-outline"}
                          size={14}
                          color={favorites.has(item.id) ? "#ec4899" : "#d1d5db"}
                        />
                      </TouchableOpacity>

                      {/* Category Badge */}
                      <View style={styles.categoryBadge}>
                        <Text style={styles.categoryBadgeText}>
                          {getCategoryBadge(item.category)}
                        </Text>
                      </View>
                    </View>

                    {/* Item Info */}
                    <View style={styles.itemInfo}>
                      <Text style={styles.itemName} numberOfLines={1}>
                        {item.name}
                      </Text>
                      <Text style={styles.itemMeta}>
                        {item.color || "Color"} • Worn {Math.floor(Math.random() * 20) + 1} times
                      </Text>
                    </View>
                  </View>
                </View>
              ))}
            </View>
          ) : (
            <View style={styles.emptyState}>
              <Ionicons name="shirt-outline" size={48} color="#4b5563" />
              <Text style={styles.emptyTitle}>No items yet</Text>
              <Text style={styles.emptyText}>Add clothes to get started</Text>
            </View>
          )}
        </View>

        {/* SAVED OUTFITS SECTION */}
        <View style={styles.savedOutfitsSection}>
          <View style={styles.savedOutfitsHeader}>
            <Text style={styles.savedOutfitsTitle}>Saved Outfits</Text>
            <TouchableOpacity>
              <Text style={styles.savedOutfitsLink}>View All</Text>
            </TouchableOpacity>
          </View>
          <View style={styles.savedOutfitsContent}>
            <View style={styles.emptyOutfitState}>
              <Ionicons name="shirt-outline" size={48} color="#4b5563" />
              <Text style={styles.emptyOutfitTitle}>No outfits saved</Text>
              <Text style={styles.emptyOutfitText}>Create your first outfit to save it</Text>
            </View>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: "#000000",
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  headerWrapper: {
    paddingHorizontal: 24,
    paddingTop: 12,
    paddingBottom: 8,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#ffffff",
  },
  headerButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.05)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    justifyContent: "center",
    alignItems: "center",
  },
  headerRight: {
    flexDirection: "row",
    gap: 8,
  },
  scrollContent: {
    paddingBottom: 120,
  },
  statsSection: {
    paddingHorizontal: 24,
    marginTop: 24,
    marginBottom: 24,
    flexDirection: "row",
    gap: 12,
  },
  statCard: {
    flex: 1,
    backgroundColor: "rgba(255,255,255,0.05)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    borderRadius: 16,
    paddingVertical: 16,
    paddingHorizontal: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  statValue: {
    fontSize: 24,
    fontWeight: "700",
    color: "#a855f7",
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 11,
    color: "#9ca3af",
    fontWeight: "500",
  },
  quickActions: {
    paddingHorizontal: 24,
    marginBottom: 24,
    flexDirection: "row",
    gap: 12,
  },
  actionButton: {
    flex: 1,
    borderRadius: 16,
    padding: 16,
  },
  actionButtonGlass: {
    flex: 1,
    backgroundColor: "rgba(255,255,255,0.05)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    borderRadius: 16,
    padding: 16,
  },
  actionIcon: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: "rgba(255,255,255,0.2)",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 12,
  },
  actionIconGradient: {
    width: "100%",
    height: "100%",
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
  },
  actionTitle: {
    fontSize: 14,
    fontWeight: "600",
    color: "#ffffff",
    marginBottom: 4,
  },
  actionSub: {
    fontSize: 12,
    color: "rgba(255,255,255,0.8)",
  },
  actionSubGlass: {
    fontSize: 12,
    color: "#9ca3af",
  },
  categoriesSection: {
    marginBottom: 24,
  },
  categoriesHeader: {
    paddingHorizontal: 24,
    marginBottom: 12,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  categoriesTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#ffffff",
  },
  categoriesLink: {
    fontSize: 12,
    fontWeight: "500",
    color: "#a855f7",
  },
  categoriesScroll: {
    paddingHorizontal: 24,
    gap: 8,
  },
  categoryPillWrapper: {
    justifyContent: "center",
  },
  categoryPill: {
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 24,
    backgroundColor: "rgba(255,255,255,0.05)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
  },
  categoryPillActive: {
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 24,
  },
  categoryPillText: {
    fontSize: 13,
    fontWeight: "500",
    color: "#9ca3af",
  },
  categoryPillTextActive: {
    fontSize: 13,
    fontWeight: "600",
    color: "#ffffff",
  },
  gridSection: {
    paddingHorizontal: 24,
    marginBottom: 24,
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 16,
  },
  itemCardWrapper: {
    width: ITEM_WIDTH,
    marginBottom: 0,
  },
  itemCard: {
    backgroundColor: "rgba(255,255,255,0.05)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    borderRadius: 16,
    overflow: "hidden",
  },
  itemImageContainer: {
    height: 160,
    position: "relative",
    backgroundColor: "rgba(255,255,255,0.08)",
  },
  itemImage: {
    width: "100%",
    height: "100%",
  },
  itemPlaceholder: {
    width: "100%",
    height: "100%",
    backgroundColor: "rgba(255,255,255,0.05)",
    justifyContent: "center",
    alignItems: "center",
  },
  heartButton: {
    position: "absolute",
    top: 12,
    right: 12,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center",
    alignItems: "center",
  },
  categoryBadge: {
    position: "absolute",
    bottom: 12,
    left: 12,
    backgroundColor: "rgba(0,0,0,0.6)",
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  categoryBadgeText: {
    fontSize: 11,
    fontWeight: "600",
    color: "#ffffff",
  },
  itemInfo: {
    padding: 12,
  },
  itemName: {
    fontSize: 13,
    fontWeight: "600",
    color: "#ffffff",
    marginBottom: 4,
  },
  itemMeta: {
    fontSize: 11,
    color: "#9ca3af",
  },
  emptyState: {
    alignItems: "center",
    paddingVertical: 60,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: "#ffffff",
    marginTop: 16,
  },
  emptyText: {
    fontSize: 13,
    color: "#9ca3af",
    marginTop: 8,
  },
  savedOutfitsSection: {
    paddingHorizontal: 24,
    marginBottom: 24,
  },
  savedOutfitsHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },
  savedOutfitsTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#ffffff",
  },
  savedOutfitsLink: {
    fontSize: 12,
    fontWeight: "500",
    color: "#a855f7",
  },
  savedOutfitsContent: {
    backgroundColor: "rgba(255,255,255,0.05)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    borderRadius: 16,
    paddingVertical: 40,
    paddingHorizontal: 24,
  },
  emptyOutfitState: {
    alignItems: "center",
    justifyContent: "center",
  },
  emptyOutfitTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: "#ffffff",
    marginTop: 12,
  },
  emptyOutfitText: {
    fontSize: 12,
    color: "#9ca3af",
    marginTop: 6,
  },
});
