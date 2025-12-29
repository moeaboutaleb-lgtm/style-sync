import React, { useEffect, useRef, useState } from "react";
import {
  SafeAreaView,
  View,
  Text,
  StyleSheet,
  Image,
  Pressable,
  Animated,
  Dimensions,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Feather, Ionicons, MaterialIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQuery } from "@tanstack/react-query";
import { getAuthClient, checkAuthStatus } from "../lib/authClient";
import { COLORS } from "../theme";

const { width } = Dimensions.get("window");
const RECENT_CARD_WIDTH = (width - 48 - 12) / 2;

const RECENT_ITEMS = [
  {
    id: "1",
    title: "Leather Jacket",
    subtitle: "Outerwear • Black",
    image: "https://storage.googleapis.com/uxpilot-auth.appspot.com/f63b44934f-723dd699aadc04f3d41a.png",
  },
  {
    id: "2",
    title: "White Sneakers",
    subtitle: "Shoes • White",
    image: "https://storage.googleapis.com/uxpilot-auth.appspot.com/f6797a4a50-98560bc6be24ca95f6f7.png",
  },
  {
    id: "3",
    title: "Denim Jeans",
    subtitle: "Bottoms • Blue",
    image: "https://storage.googleapis.com/uxpilot-auth.appspot.com/3406d49af9-35671d83e16eff3980a2.png",
  },
  {
    id: "4",
    title: "Knit Sweater",
    subtitle: "Tops • Beige",
    image: "https://storage.googleapis.com/uxpilot-auth.appspot.com/3b74555ede-14fd7da40ff3d6d4a392.png",
  },
];

const CATEGORY_CARDS = [
  { id: "tops", label: "Tops", count: "64", icon: "shirt", color: ["#a855f7", "#7c3aed"], borderColor: "#a855f7" },
  { id: "bottoms", label: "Bottoms", count: "42", icon: "cut", color: ["#ec4899", "#db2777"], borderColor: "#ec4899" },
  { id: "shoes", label: "Shoes", count: "28", icon: "footsteps", color: ["#3b82f6", "#2563eb"], borderColor: "#3b82f6" },
  { id: "outerwear", label: "Outerwear", count: "18", icon: "coat", color: ["#f59e0b", "#d97706"], borderColor: "#f59e0b" },
  { id: "access", label: "Access.", count: "96", icon: "gem", color: ["#10b981", "#059669"], borderColor: "#10b981" },
];

export default function HomeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [isAuthChecking, setIsAuthChecking] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [favorites, setFavorites] = useState<Set<string>>(new Set());
  const screenFade = useRef(new Animated.Value(0)).current;
  const scrollY = useRef(new Animated.Value(0)).current;
  const client = getAuthClient();

  useEffect(() => {
    checkAuthStatus().then((auth) => {
      setIsAuthenticated(auth);
      setIsAuthChecking(false);
    });
  }, []);

  useEffect(() => {
    Animated.timing(screenFade, {
      toValue: 1,
      duration: 300,
      useNativeDriver: true,
    }).start();
  }, []);

  const { data: items = [] } = useQuery({
    queryKey: ["/api/wardrobe"],
    queryFn: async () => {
      const response = await client.get("/api/wardrobe");
      return response.data;
    },
    enabled: isAuthenticated,
  });

  // Calculate category counts from real data
  const getCategoryCount = (category: string) => {
    return items.filter((item: any) => item.category?.toLowerCase().includes(category.toLowerCase())).length;
  };

  // Get recent 4 items from backend
  const recentItems = items.slice(0, 4).map((item: any) => ({
    id: item.id,
    title: item.name,
    subtitle: `${item.category || "Item"} • ${item.color || ""}`,
    image: item.imageUrl || "https://via.placeholder.com/200",
  }));

  const headerOpacity = scrollY.interpolate({
    inputRange: [0, 100],
    outputRange: [1, 0.95],
    extrapolate: "clamp",
  });

  if (isAuthChecking) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={[styles.loadingContainer]}>
          <ActivityIndicator size="large" color={COLORS.purple} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <Animated.View style={[styles.root, { opacity: screenFade }]}>
        {/* FIXED HEADER */}
        <Animated.View style={[styles.headerWrapper, { opacity: headerOpacity }]}>
          <LinearGradient colors={["#000000", "rgba(0,0,0,0.95)", "transparent"]} style={styles.headerGradient}>
            <View style={styles.headerRow}>
              <View style={styles.headerLeft}>
                <LinearGradient colors={["#a855f7", "#ec4899"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.headerIconBox}>
                  <Ionicons name="shirt" size={20} color="#ffffff" />
                </LinearGradient>
                <View>
                  <Text style={styles.headerWelcome}>Welcome back</Text>
                  <Text style={styles.headerName}>Emma</Text>
                </View>
              </View>
              <TouchableOpacity style={styles.notificationButton}>
                <Ionicons name="notifications" size={16} color="#ffffff" />
              </TouchableOpacity>
            </View>
          </LinearGradient>
        </Animated.View>

        {/* SCROLL CONTENT */}
        <Animated.ScrollView
          showsVerticalScrollIndicator={false}
          scrollEventThrottle={16}
          onScroll={Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], { useNativeDriver: false })}
          contentContainerStyle={styles.scrollContent}
        >
          {/* HERO SECTION */}
          <View style={styles.heroSection}>
            <Text style={styles.heroTitle}>Your Digital{"\n"}Wardrobe</Text>
            <Text style={styles.heroSub}>{items.length} items • {Math.floor(items.length * 0.19)} outfits created</Text>
          </View>

          {/* QUICK STATS */}
          <View style={styles.statsSection}>
            <View style={[styles.statCard, { borderColor: "rgba(168,85,247,0.2)" }]}>
              <LinearGradient colors={["rgba(168,85,247,0.2)", "rgba(168,85,247,0.05)"]} style={styles.statGradient}>
                <Text style={styles.statValue}>{items.length}</Text>
                <Text style={styles.statLabel}>Total Items</Text>
              </LinearGradient>
            </View>
            <View style={[styles.statCard, { borderColor: "rgba(236,72,153,0.2)" }]}>
              <LinearGradient colors={["rgba(236,72,153,0.2)", "rgba(236,72,153,0.05)"]} style={styles.statGradient}>
                <Text style={styles.statValue}>{Math.floor(items.length * 0.19)}</Text>
                <Text style={styles.statLabel}>Outfits</Text>
              </LinearGradient>
            </View>
            <View style={[styles.statCard, { borderColor: "rgba(59,130,246,0.2)" }]}>
              <LinearGradient colors={["rgba(59,130,246,0.2)", "rgba(59,130,246,0.05)"]} style={styles.statGradient}>
                <Text style={styles.statValue}>{favorites.size}</Text>
                <Text style={styles.statLabel}>Favorites</Text>
              </LinearGradient>
            </View>
          </View>

          {/* AI SUGGESTION */}
          <View style={styles.aiSection}>
            <LinearGradient colors={["#4f46e5", "#9333ea", "#ec4899"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.aiCard}>
              <View style={styles.aiGlowTop} />
              <View style={styles.aiGlowBottom} />
              <View style={styles.aiContent}>
                <View style={styles.aiBadgeRow}>
                  <MaterialIcons name="auto-awesome" size={16} color="#fbbf24" />
                  <Text style={styles.aiBadgeText}>AI STYLIST</Text>
                </View>
                <Text style={styles.aiTitle}>Today's Outfit Suggestion</Text>
                <Text style={styles.aiSub}>Based on weather & your style</Text>
                <TouchableOpacity style={styles.aiButton}>
                  <Text style={styles.aiButtonText}>See Suggestion</Text>
                </TouchableOpacity>
              </View>
            </LinearGradient>
          </View>

          {/* CATEGORIES */}
          <View style={styles.categoriesSection}>
            <View style={styles.categoryHeader}>
              <Text style={styles.categoryTitle}>Categories</Text>
              <TouchableOpacity>
                <Text style={styles.categoryLink}>View All</Text>
              </TouchableOpacity>
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.categoriesScroll}>
              {CATEGORY_CARDS.map((cat) => {
                const borderColorMap: Record<string, string> = {
                  "#a855f7": "rgba(168,85,247,0.3)",
                  "#ec4899": "rgba(236,72,153,0.3)",
                  "#3b82f6": "rgba(59,130,246,0.3)",
                  "#f59e0b": "rgba(245,158,11,0.3)",
                  "#10b981": "rgba(16,185,129,0.3)",
                };
                return (
                  <View key={cat.id} style={styles.categoryCardWrapper}>
                    <LinearGradient
                      colors={[
                        `rgba(${parseInt(cat.borderColor.slice(1, 3), 16)},${parseInt(cat.borderColor.slice(3, 5), 16)},${parseInt(cat.borderColor.slice(5, 7), 16)},0.3)`,
                        `rgba(${parseInt(cat.borderColor.slice(1, 3), 16)},${parseInt(cat.borderColor.slice(3, 5), 16)},${parseInt(cat.borderColor.slice(5, 7), 16)},0.1)`,
                      ]}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 1 }}
                      style={[styles.categoryCardGradient, { borderColor: borderColorMap[cat.borderColor] || cat.borderColor }]}
                    >
                      <Ionicons name={cat.icon as any} size={28} color={cat.borderColor} />
                      <Text style={styles.categoryLabel}>{cat.label}</Text>
                      <Text style={styles.categoryCount}>{getCategoryCount(cat.label)}</Text>
                    </LinearGradient>
                  </View>
                );
              })}
            </ScrollView>
          </View>

          {/* RECENT ITEMS */}
          <View style={styles.recentSection}>
            <View style={styles.recentHeader}>
              <Text style={styles.recentTitle}>Recent Items</Text>
              <TouchableOpacity>
                <Text style={styles.recentLink}>See All</Text>
              </TouchableOpacity>
            </View>
            <View style={styles.recentGrid}>
              {recentItems.length > 0 ? (
                recentItems.map((item) => (
                  <View key={item.id} style={styles.recentCardWrapper}>
                    <LinearGradient colors={["rgba(255,255,255,0.05)", "rgba(0,0,0,0.1)"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.recentCardGradient}>
                      <View style={styles.recentImageContainer}>
                        <Image source={{ uri: item.image }} style={styles.recentImage} />
                        <TouchableOpacity
                          style={styles.recentHeartButton}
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
                          <Ionicons name={favorites.has(item.id) ? "heart" : "heart-outline"} size={14} color={favorites.has(item.id) ? "#f472b6" : "#ffffff"} />
                        </TouchableOpacity>
                      </View>
                      <View style={styles.recentCardBody}>
                        <Text style={styles.recentCardTitle}>{item.title}</Text>
                        <Text style={styles.recentCardSub}>{item.subtitle}</Text>
                      </View>
                    </LinearGradient>
                  </View>
                ))
              ) : (
                <View style={{ width: "100%", paddingVertical: 40, alignItems: "center" }}>
                  <Text style={{ color: "#9ca3af", fontSize: 13 }}>No items yet. Add some to your wardrobe!</Text>
                </View>
              )}
            </View>
          </View>

          {/* CTA */}
          <View style={styles.ctaSection}>
            <LinearGradient colors={["rgba(16,185,129,0.2)", "rgba(20,184,166,0.05)"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.ctaCard}>
              <View style={styles.ctaContent}>
                <Text style={styles.ctaTitle}>Create New Outfit</Text>
                <Text style={styles.ctaSub}>Mix & match your items</Text>
              </View>
              <LinearGradient colors={["#10b981", "#14b8a6"]} style={styles.ctaButton}>
                <Feather name="plus" size={24} color="#ffffff" />
              </LinearGradient>
            </LinearGradient>
          </View>
        </Animated.ScrollView>
      </Animated.View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: "#000000",
  },
  root: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    backgroundColor: "#000000",
    justifyContent: "center",
    alignItems: "center",
  },
  headerWrapper: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    zIndex: 50,
  },
  headerGradient: {
    paddingHorizontal: 24,
    paddingVertical: 12,
  },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  headerLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  headerIconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
  },
  headerWelcome: {
    fontSize: 11,
    color: "#9ca3af",
  },
  headerName: {
    fontSize: 14,
    fontWeight: "600",
    color: "#ffffff",
  },
  notificationButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.05)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    justifyContent: "center",
    alignItems: "center",
  },
  scrollContent: {
    paddingTop: 100,
    paddingBottom: 120,
  },
  heroSection: {
    paddingHorizontal: 24,
    marginBottom: 32,
  },
  heroTitle: {
    fontSize: 32,
    fontWeight: "800",
    color: "#ffffff",
    lineHeight: 40,
    marginBottom: 8,
  },
  heroSub: {
    fontSize: 13,
    color: "#9ca3af",
  },
  statsSection: {
    paddingHorizontal: 24,
    marginBottom: 32,
    flexDirection: "row",
    gap: 12,
  },
  statCard: {
    flex: 1,
    height: 120,
    borderRadius: 24,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(168,85,247,0.2)",
  },
  statGradient: {
    flex: 1,
    padding: 16,
    justifyContent: "space-between",
  },
  statValue: {
    fontSize: 24,
    fontWeight: "700",
    color: "#ffffff",
  },
  statLabel: {
    fontSize: 11,
    color: "#9ca3af",
  },
  aiSection: {
    paddingHorizontal: 24,
    marginBottom: 32,
  },
  aiCard: {
    borderRadius: 24,
    padding: 24,
    overflow: "hidden",
  },
  aiGlowTop: {
    position: "absolute",
    top: 0,
    right: 0,
    width: 128,
    height: 128,
    borderRadius: 64,
    backgroundColor: "rgba(255,255,255,0.1)",
  },
  aiGlowBottom: {
    position: "absolute",
    bottom: 0,
    left: 0,
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: "rgba(255,255,255,0.05)",
  },
  aiContent: {
    position: "relative",
    zIndex: 1,
  },
  aiBadgeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 12,
  },
  aiBadgeText: {
    fontSize: 11,
    fontWeight: "600",
    color: "#f9fafb",
    letterSpacing: 0.5,
  },
  aiTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: "#ffffff",
    marginBottom: 8,
  },
  aiSub: {
    fontSize: 13,
    color: "rgba(255,255,255,0.8)",
    marginBottom: 16,
  },
  aiButton: {
    backgroundColor: "#ffffff",
    paddingHorizontal: 24,
    paddingVertical: 10,
    borderRadius: 24,
    alignSelf: "flex-start",
  },
  aiButtonText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#7c3aed",
  },
  categoriesSection: {
    marginBottom: 32,
  },
  categoryHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 24,
    marginBottom: 16,
  },
  categoryTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#ffffff",
  },
  categoryLink: {
    fontSize: 13,
    fontWeight: "500",
    color: "#a855f7",
  },
  categoriesScroll: {
    paddingHorizontal: 24,
    gap: 12,
  },
  categoryCardWrapper: {
    width: 96,
    height: 128,
  },
  categoryCardGradient: {
    flex: 1,
    borderRadius: 16,
    borderWidth: 1,
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
  },
  categoryLabel: {
    fontSize: 12,
    fontWeight: "500",
    color: "#ffffff",
  },
  categoryCount: {
    fontSize: 11,
    color: "#9ca3af",
  },
  recentSection: {
    paddingHorizontal: 24,
    marginBottom: 32,
  },
  recentHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },
  recentTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#ffffff",
  },
  recentLink: {
    fontSize: 13,
    fontWeight: "500",
    color: "#a855f7",
  },
  recentGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
  },
  recentCardWrapper: {
    width: RECENT_CARD_WIDTH,
    height: 280,
  },
  recentCardGradient: {
    flex: 1,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    overflow: "hidden",
  },
  recentImageContainer: {
    height: 200,
    position: "relative",
  },
  recentImage: {
    width: "100%",
    height: "100%",
  },
  recentHeartButton: {
    position: "absolute",
    top: 12,
    right: 12,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "rgba(0,0,0,0.5)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.2)",
    justifyContent: "center",
    alignItems: "center",
  },
  recentCardBody: {
    padding: 16,
  },
  recentCardTitle: {
    fontSize: 13,
    fontWeight: "600",
    color: "#ffffff",
    marginBottom: 4,
  },
  recentCardSub: {
    fontSize: 11,
    color: "#9ca3af",
  },
  ctaSection: {
    paddingHorizontal: 24,
  },
  ctaCard: {
    borderRadius: 24,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    padding: 24,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  ctaContent: {
    flex: 1,
  },
  ctaTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#ffffff",
    marginBottom: 4,
  },
  ctaSub: {
    fontSize: 12,
    color: "#9ca3af",
  },
  ctaButton: {
    width: 56,
    height: 56,
    borderRadius: 16,
    justifyContent: "center",
    alignItems: "center",
  },
});
