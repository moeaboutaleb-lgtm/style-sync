import React from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  RefreshControl,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQuery } from "@tanstack/react-query";
import { Ionicons } from "@expo/vector-icons";
import { COLORS } from "../theme";

interface AnalyticsData {
  summary: {
    totalItems: number;
    totalOutfits: number;
    itemsWithImages: number;
    recentlyAdded: Array<{
      id: string;
      name: string;
      category: string;
      addedAt: string;
    }>;
  };
  colorDistribution: Array<{
    color: string;
    count: number;
    percentage: number;
  }>;
  categoryDistribution: Array<{
    category: string;
    count: number;
    percentage: number;
  }>;
  materialDistribution: Array<{
    material: string;
    count: number;
  }>;
  outfitHistory: Array<{
    month: string;
    count: number;
  }>;
  stylePreferences: Array<{
    style: string;
    count: number;
  }>;
}

const COLOR_MAP: Record<string, string> = {
  Black: "#000000",
  White: "#FFFFFF",
  Navy: "#1E3A5F",
  Gray: "#6B7280",
  Brown: "#8B4513",
  Beige: "#D4B896",
  Red: "#DC2626",
  Pink: "#EC4899",
  Purple: "#A855F7",
  Blue: "#3B82F6",
  Green: "#10B981",
  Yellow: "#FBBF24",
  Orange: "#F97316",
};

export default function AnalyticsScreen() {
  const insets = useSafeAreaInsets();

  const { data, isLoading, error, refetch, isRefetching } = useQuery<AnalyticsData>({
    queryKey: ["/api/analytics"],
  });

  if (isLoading) {
    return (
      <View style={[styles.container, styles.centered]}>
        <ActivityIndicator size="large" color={COLORS.purple} />
        <Text style={styles.loadingText}>Loading analytics...</Text>
      </View>
    );
  }

  if (error || !data) {
    return (
      <View style={[styles.container, styles.centered]}>
        <Ionicons name="analytics-outline" size={48} color="#6b7280" />
        <Text style={styles.errorText}>Could not load analytics</Text>
        <Text style={styles.errorSubtext}>Add some items to your wardrobe first</Text>
      </View>
    );
  }

  const maxCategoryCount = Math.max(...data.categoryDistribution.map(c => c.count), 1);
  const maxColorCount = Math.max(...data.colorDistribution.map(c => c.count), 1);

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 100 },
        ]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={refetch}
            tintColor={COLORS.purple}
          />
        }
      >
        <Text style={styles.screenTitle}>Wardrobe Analytics</Text>

        <View style={styles.summaryRow}>
          <View style={styles.summaryCard}>
            <LinearGradient
              colors={["#a855f7", "#ec4899"]}
              style={styles.summaryGradient}
            >
              <Ionicons name="shirt-outline" size={24} color="#fff" />
              <Text style={styles.summaryValue}>{data.summary.totalItems}</Text>
              <Text style={styles.summaryLabel}>Items</Text>
            </LinearGradient>
          </View>
          <View style={styles.summaryCard}>
            <LinearGradient
              colors={["#3b82f6", "#06b6d4"]}
              style={styles.summaryGradient}
            >
              <Ionicons name="albums-outline" size={24} color="#fff" />
              <Text style={styles.summaryValue}>{data.summary.totalOutfits}</Text>
              <Text style={styles.summaryLabel}>Outfits</Text>
            </LinearGradient>
          </View>
          <View style={styles.summaryCard}>
            <LinearGradient
              colors={["#10b981", "#14b8a6"]}
              style={styles.summaryGradient}
            >
              <Ionicons name="camera-outline" size={24} color="#fff" />
              <Text style={styles.summaryValue}>{data.summary.itemsWithImages}</Text>
              <Text style={styles.summaryLabel}>With Photos</Text>
            </LinearGradient>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Category Breakdown</Text>
          <View style={styles.chartContainer}>
            {data.categoryDistribution.map((item) => (
              <View key={item.category} style={styles.barRow}>
                <Text style={styles.barLabel}>{item.category}</Text>
                <View style={styles.barTrack}>
                  <LinearGradient
                    colors={["#a855f7", "#ec4899"]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={[
                      styles.barFill,
                      { width: `${(item.count / maxCategoryCount) * 100}%` },
                    ]}
                  />
                </View>
                <Text style={styles.barValue}>{item.count}</Text>
              </View>
            ))}
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Color Palette</Text>
          <View style={styles.colorGrid}>
            {data.colorDistribution.slice(0, 8).map((item) => (
              <View key={item.color} style={styles.colorItem}>
                <View
                  style={[
                    styles.colorSwatch,
                    {
                      backgroundColor: COLOR_MAP[item.color] || "#6b7280",
                      borderWidth: item.color === "White" ? 1 : 0,
                      borderColor: "rgba(255,255,255,0.3)",
                    },
                  ]}
                />
                <Text style={styles.colorName}>{item.color}</Text>
                <Text style={styles.colorCount}>{item.percentage}%</Text>
              </View>
            ))}
          </View>
        </View>

        {data.materialDistribution.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Top Materials</Text>
            <View style={styles.tagContainer}>
              {data.materialDistribution.map((item) => (
                <View key={item.material} style={styles.materialTag}>
                  <Text style={styles.materialText}>
                    {item.material} ({item.count})
                  </Text>
                </View>
              ))}
            </View>
          </View>
        )}

        {data.stylePreferences.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Style Preferences</Text>
            <View style={styles.styleGrid}>
              {data.stylePreferences.map((item) => (
                <View key={item.style} style={styles.styleCard}>
                  <Text style={styles.styleCount}>{item.count}</Text>
                  <Text style={styles.styleName}>
                    {item.style.replace("_", " ")}
                  </Text>
                </View>
              ))}
            </View>
          </View>
        )}

        {data.summary.recentlyAdded.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Recently Added</Text>
            {data.summary.recentlyAdded.map((item) => (
              <View key={item.id} style={styles.recentItem}>
                <View style={styles.recentDot} />
                <View style={styles.recentInfo}>
                  <Text style={styles.recentName}>{item.name}</Text>
                  <Text style={styles.recentCategory}>{item.category}</Text>
                </View>
              </View>
            ))}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#000",
  },
  centered: {
    justifyContent: "center",
    alignItems: "center",
  },
  loadingText: {
    color: "#9ca3af",
    marginTop: 12,
    fontSize: 14,
  },
  errorText: {
    color: "#fff",
    fontSize: 18,
    fontWeight: "600",
    marginTop: 16,
  },
  errorSubtext: {
    color: "#9ca3af",
    fontSize: 14,
    marginTop: 8,
  },
  scrollContent: {
    paddingHorizontal: 20,
  },
  screenTitle: {
    fontSize: 28,
    fontWeight: "700",
    color: "#fff",
    marginBottom: 24,
  },
  summaryRow: {
    flexDirection: "row",
    gap: 12,
    marginBottom: 28,
  },
  summaryCard: {
    flex: 1,
    borderRadius: 16,
    overflow: "hidden",
  },
  summaryGradient: {
    padding: 16,
    alignItems: "center",
  },
  summaryValue: {
    fontSize: 28,
    fontWeight: "700",
    color: "#fff",
    marginTop: 8,
  },
  summaryLabel: {
    fontSize: 12,
    color: "rgba(255,255,255,0.8)",
    marginTop: 4,
  },
  section: {
    marginBottom: 28,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: "#fff",
    marginBottom: 16,
  },
  chartContainer: {
    gap: 12,
  },
  barRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  barLabel: {
    width: 80,
    fontSize: 13,
    color: "#d1d5db",
  },
  barTrack: {
    flex: 1,
    height: 8,
    backgroundColor: "rgba(255,255,255,0.1)",
    borderRadius: 4,
    overflow: "hidden",
  },
  barFill: {
    height: "100%",
    borderRadius: 4,
  },
  barValue: {
    width: 30,
    fontSize: 13,
    color: "#9ca3af",
    textAlign: "right",
  },
  colorGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 16,
  },
  colorItem: {
    alignItems: "center",
    width: 70,
  },
  colorSwatch: {
    width: 40,
    height: 40,
    borderRadius: 20,
    marginBottom: 8,
  },
  colorName: {
    fontSize: 12,
    color: "#d1d5db",
    marginBottom: 2,
  },
  colorCount: {
    fontSize: 11,
    color: "#9ca3af",
  },
  tagContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  materialTag: {
    backgroundColor: "rgba(168, 85, 247, 0.2)",
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "rgba(168, 85, 247, 0.3)",
  },
  materialText: {
    color: "#d1d5db",
    fontSize: 13,
  },
  styleGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
  },
  styleCard: {
    backgroundColor: "rgba(255,255,255,0.08)",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: "center",
    minWidth: 100,
  },
  styleCount: {
    fontSize: 20,
    fontWeight: "700",
    color: COLORS.purple,
  },
  styleName: {
    fontSize: 12,
    color: "#9ca3af",
    marginTop: 4,
    textTransform: "capitalize",
  },
  recentItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255,255,255,0.08)",
  },
  recentDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.purple,
    marginRight: 12,
  },
  recentInfo: {
    flex: 1,
  },
  recentName: {
    fontSize: 14,
    color: "#fff",
    fontWeight: "500",
  },
  recentCategory: {
    fontSize: 12,
    color: "#9ca3af",
    marginTop: 2,
  },
});
