import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Image,
  ActivityIndicator,
  SafeAreaView,
  Dimensions,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { getAuthClient, checkAuthStatus } from "../lib/authClient";

const { width: SCREEN_WIDTH } = Dimensions.get("window");

export default function StylistScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const insets = useSafeAreaInsets();
  const [isAuthChecking, setIsAuthChecking] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const client = getAuthClient();

  useEffect(() => {
    checkAuthStatus().then((auth) => {
      setIsAuthenticated(auth);
      setIsAuthChecking(false);
    });
  }, []);

  const { data: items = [], isLoading } = useQuery({
    queryKey: ["/api/wardrobe"],
    queryFn: async () => {
      const response = await client.get("/api/wardrobe");
      return response.data;
    },
    enabled: isAuthenticated,
  });

  if (isAuthChecking) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#a855f7" />
        </View>
      </SafeAreaView>
    );
  }

  if (!isAuthenticated) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.errorContainer}>
          <View style={styles.errorIcon}>
            <Ionicons name="sparkles" size={32} color="#ffffff" />
          </View>
          <Text style={styles.errorTitle}>Login Required</Text>
          <Text style={styles.errorText}>Please log in to use the AI Stylist</Text>
          <TouchableOpacity style={styles.loginButton} onPress={() => router.push("/login")}>
            <Text style={styles.loginButtonText}>Go to Login</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      {/* HEADER */}
      <LinearGradient colors={["#000000", "rgba(0,0,0,0.95)", "transparent"]} style={styles.headerGradient}>
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <LinearGradient colors={["#a855f7", "#ec4899"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.headerIconBox}>
              <Ionicons name="sparkles" size={20} color="#ffffff" />
            </LinearGradient>
            <View>
              <Text style={styles.headerWelcome}>AI Stylist</Text>
              <Text style={styles.headerName}>Get Outfits</Text>
            </View>
          </View>
          <TouchableOpacity style={styles.notificationButton}>
            <Ionicons name="help-circle-outline" size={20} color="#ffffff" />
          </TouchableOpacity>
        </View>
      </LinearGradient>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        {/* HERO CARD */}
        <View style={styles.heroSection}>
          <LinearGradient colors={["#4f46e5", "#7c3aed", "#ec4899"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.heroCard}>
            <View style={styles.heroGlowTop} />
            <View style={styles.heroGlowBottom} />
            <View style={styles.heroContent}>
              <Ionicons name="sparkles" size={24} color="#fbbf24" style={{ marginBottom: 12 }} />
              <Text style={styles.heroTitle}>Get Your{"\n"}Perfect Outfit</Text>
              <Text style={styles.heroSub}>AI will generate 6 complete looks in different styles based on your wardrobe</Text>
              <TouchableOpacity style={styles.heroButton}>
                <Text style={styles.heroButtonText}>Generate Outfit</Text>
              </TouchableOpacity>
            </View>
          </LinearGradient>
        </View>

        {/* STYLE PREFERENCES */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Style Preferences</Text>
          <View style={styles.styleGrid}>
            {["Casual", "Formal", "Sporty", "Elegant", "Streetwear", "Minimal"].map((style) => (
              <TouchableOpacity key={style} style={styles.styleChip}>
                <Text style={styles.styleChipText}>{style}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* OCCASIONS */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Occasions</Text>
          <View style={styles.occasionGrid}>
            {[
              { id: "work", icon: "briefcase", name: "Work" },
              { id: "party", icon: "wine", name: "Party" },
              { id: "casual", icon: "walk", name: "Casual" },
              { id: "gym", icon: "fitness", name: "Gym" },
            ].map((occ) => (
              <LinearGradient
                key={occ.id}
                colors={["rgba(255,255,255,0.05)", "rgba(0,0,0,0.1)"]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.occasionCard}
              >
                <Ionicons name={occ.icon as any} size={24} color="#a855f7" />
                <Text style={styles.occasionName}>{occ.name}</Text>
              </LinearGradient>
            ))}
          </View>
        </View>

        {/* SURPRISE ME */}
        <View style={styles.section}>
          <TouchableOpacity style={styles.surpriseButton}>
            <View style={styles.surpriseDice}>
              <Ionicons name="dice-outline" size={20} color="#a855f7" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.surpriseTitle}>Surprise Me</Text>
              <Text style={styles.surpriseSub}>Random outfit from your wardrobe</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color="#a855f7" />
          </TouchableOpacity>
        </View>

        {/* RECENT OUTFITS */}
        {items.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Recent Items</Text>
            <View style={styles.recentItems}>
              {items.slice(0, 4).map((item: any) => (
                <TouchableOpacity key={item.id} style={styles.recentItemCard}>
                  {item.imageUrl ? (
                    <Image source={{ uri: item.imageUrl }} style={styles.recentItemImage} />
                  ) : (
                    <View style={styles.recentItemPlaceholder}>
                      <Ionicons name="shirt-outline" size={24} color="#6b7280" />
                    </View>
                  )}
                  <Text style={styles.recentItemName} numberOfLines={1}>
                    {item.name}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        )}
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
  errorContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 24,
  },
  errorIcon: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: "rgba(168,85,247,0.2)",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 20,
  },
  errorTitle: {
    fontSize: 22,
    fontWeight: "700",
    color: "#ffffff",
    marginBottom: 8,
  },
  errorText: {
    fontSize: 14,
    color: "#9ca3af",
    textAlign: "center",
    marginBottom: 24,
  },
  loginButton: {
    backgroundColor: "#a855f7",
    paddingVertical: 14,
    paddingHorizontal: 32,
    borderRadius: 24,
  },
  loginButtonText: {
    color: "#ffffff",
    fontSize: 16,
    fontWeight: "600",
  },
  headerGradient: {
    paddingHorizontal: 24,
    paddingVertical: 12,
  },
  header: {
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
    paddingVertical: 24,
    paddingBottom: 140,
  },
  heroSection: {
    paddingHorizontal: 24,
    marginBottom: 32,
  },
  heroCard: {
    borderRadius: 28,
    padding: 28,
    overflow: "hidden",
  },
  heroGlowTop: {
    position: "absolute",
    top: -20,
    right: -20,
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: "rgba(255,255,255,0.1)",
  },
  heroGlowBottom: {
    position: "absolute",
    bottom: -30,
    left: -30,
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: "rgba(255,255,255,0.05)",
  },
  heroContent: {
    position: "relative",
    zIndex: 1,
  },
  heroTitle: {
    fontSize: 28,
    fontWeight: "800",
    color: "#ffffff",
    lineHeight: 36,
    marginBottom: 12,
  },
  heroSub: {
    fontSize: 13,
    color: "rgba(255,255,255,0.8)",
    marginBottom: 20,
  },
  heroButton: {
    backgroundColor: "#ffffff",
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 24,
    alignSelf: "flex-start",
  },
  heroButtonText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#7c3aed",
  },
  section: {
    paddingHorizontal: 24,
    marginBottom: 32,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#ffffff",
    marginBottom: 16,
  },
  styleGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  styleChip: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.05)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
  },
  styleChipText: {
    fontSize: 13,
    fontWeight: "500",
    color: "#9ca3af",
  },
  occasionGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
  },
  occasionCard: {
    width: (SCREEN_WIDTH - 60) / 2,
    padding: 16,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    alignItems: "center",
    gap: 8,
  },
  occasionName: {
    fontSize: 13,
    fontWeight: "600",
    color: "#ffffff",
  },
  surpriseButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
    backgroundColor: "rgba(255,255,255,0.05)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    borderRadius: 20,
    padding: 16,
  },
  surpriseDice: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: "rgba(168,85,247,0.2)",
    justifyContent: "center",
    alignItems: "center",
  },
  surpriseTitle: {
    fontSize: 15,
    fontWeight: "600",
    color: "#ffffff",
  },
  surpriseSub: {
    fontSize: 12,
    color: "#9ca3af",
  },
  recentItems: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
  },
  recentItemCard: {
    width: (SCREEN_WIDTH - 60) / 2,
    height: 160,
  },
  recentItemImage: {
    width: "100%",
    height: "85%",
    borderRadius: 16,
  },
  recentItemPlaceholder: {
    width: "100%",
    height: "85%",
    borderRadius: 16,
    backgroundColor: "rgba(255,255,255,0.05)",
    justifyContent: "center",
    alignItems: "center",
  },
  recentItemName: {
    fontSize: 12,
    fontWeight: "500",
    color: "#9ca3af",
    marginTop: 8,
  },
});
