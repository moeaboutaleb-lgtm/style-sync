import React, { useState } from "react";
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  Image,
  Platform,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useQuery } from "@tanstack/react-query";
import { getAuthClient } from "../lib/authClient";
import { useTheme } from "@/hooks/useTheme";
import { THEMES, TYPOGRAPHY } from "@/constants/theme";
import * as Haptics from "expo-haptics";

const splitIntoColumns = (items: any[]) => {
  const col1: any[] = [];
  const col2: any[] = [];
  items.forEach((item, i) => {
    if (i % 2 === 0) col1.push(item);
    else col2.push(item);
  });
  return [col1, col2];
};

export default function WardrobeScreen() {
  const { isDark } = useTheme();
  const theme = isDark ? THEMES.midnight : THEMES.quietLuxury;
  const [activeCategory, setActiveCategory] = useState("All");
  const client = getAuthClient();

  const { data: items = [] } = useQuery({
    queryKey: ["/api/wardrobe"],
    queryFn: async () => {
      const response = await client.get("/api/wardrobe");
      return response.data;
    },
  });

  const filteredItems = activeCategory === "All" 
    ? items 
    : items.filter((i: any) => i.category === activeCategory);

  const [col1, col2] = splitIntoColumns(filteredItems);

  const handleCategoryPress = (cat: string) => {
    if (Platform.OS !== 'web') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
    setActiveCategory(cat);
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.backgroundRoot }]}>
      <View style={styles.header}>
        <Text style={[styles.title, { color: theme.colors.text }]}>THE ARCHIVE</Text>
        <Text style={[styles.subtitle, { color: theme.colors.textSecondary }]}>
          {filteredItems.length} PIECES
        </Text>
      </View>

      <View style={styles.filterBar}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 24, paddingHorizontal: 24 }}>
          {["All", "Tops", "Bottoms", "Shoes", "Outerwear", "Accessories"].map((cat) => (
            <TouchableOpacity key={cat} onPress={() => handleCategoryPress(cat)}>
              <Text style={[
                styles.filterText, 
                { color: activeCategory === cat ? theme.colors.text : theme.colors.textSecondary }
              ]}>
                {cat.toUpperCase()}
              </Text>
              {activeCategory === cat ? <View style={[styles.activeDot, { backgroundColor: theme.colors.text }]} /> : null}
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        <View style={styles.masonryContainer}>
          <View style={styles.column}>
            {col1.map((item: any, idx: number) => (
              <ItemCard key={idx} item={item} heightIndex={idx} theme={theme} />
            ))}
          </View>
          <View style={styles.column}>
            {col2.map((item: any, idx: number) => (
              <ItemCard key={idx} item={item} heightIndex={idx + 1} theme={theme} />
            ))}
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const ItemCard = ({ item, heightIndex, theme }: any) => {
  const height = heightIndex % 3 === 0 ? 260 : 180;
  
  return (
    <TouchableOpacity style={styles.card} activeOpacity={0.9}>
      <View style={[styles.imageContainer, { height, backgroundColor: theme.colors.surfaceCard }]}>
        {item.imageUrl ? (
          <Image source={{ uri: item.imageUrl }} style={styles.image} resizeMode="cover" />
        ) : (
          <View style={styles.placeholder}>
            <Ionicons name="shirt-outline" size={24} color={theme.colors.textSecondary} />
          </View>
        )}
      </View>
      <View style={styles.meta}>
        <Text style={[styles.itemName, { color: theme.colors.text }]} numberOfLines={1}>{item.name}</Text>
        <Text style={[styles.itemBrand, { color: theme.colors.textSecondary }]}>{item.brand || "Unknown"}</Text>
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, paddingTop: 60 },
  header: { paddingHorizontal: 24, marginBottom: 24 },
  title: {
    fontFamily: TYPOGRAPHY.serif,
    fontSize: 32,
    letterSpacing: 1,
  },
  subtitle: {
    fontSize: 12,
    letterSpacing: 2,
    marginTop: 4,
  },
  filterBar: { height: 40, marginBottom: 16 },
  filterText: { fontSize: 12, letterSpacing: 1, fontWeight: "500" },
  activeDot: { height: 2, width: "100%", marginTop: 4 },
  scrollContent: { paddingHorizontal: 24, paddingBottom: 100 },
  masonryContainer: { flexDirection: 'row', gap: 16 },
  column: { flex: 1, gap: 24 },
  card: { marginBottom: 8 },
  imageContainer: { width: '100%', marginBottom: 8 },
  image: { width: '100%', height: '100%' },
  placeholder: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  meta: { paddingLeft: 4 },
  itemName: { fontSize: 13, fontWeight: "500", marginBottom: 2 },
  itemBrand: { fontSize: 10, textTransform: 'uppercase' },
});
