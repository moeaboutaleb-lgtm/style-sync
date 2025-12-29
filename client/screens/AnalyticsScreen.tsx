import React, { useMemo } from "react";
import { 
  View, 
  Text, 
  ScrollView, 
  StyleSheet, 
  ActivityIndicator, 
  RefreshControl, 
  Dimensions,
  TouchableOpacity,
  Image,
  Platform
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQuery } from "@tanstack/react-query";
import { getAuthClient } from "../lib/authClient";
import { useTheme } from "@/hooks/useTheme";
import { THEMES, TYPOGRAPHY } from "@/constants/theme";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useNavigation } from "@react-navigation/native";
import { LinearGradient } from "expo-linear-gradient";

const { width } = Dimensions.get("window");

// --- 1. VISUAL COMPONENTS ---

// The "Completeness" Progress Bar
const FoundationBar = ({ label, current, target, theme }: any) => {
  const progress = Math.min(current / target, 1);
  const isComplete = current >= target;
  
  return (
    <View style={styles.foundationRow}>
      <View style={styles.foundationInfo}>
        <Text style={[styles.foundationLabel, { color: theme.colors.text }]}>{label}</Text>
        <Text style={[styles.foundationCount, { color: isComplete ? theme.colors.text : theme.colors.textSecondary }]}>
          {current}/{target}
        </Text>
      </View>
      <View style={[styles.track, { backgroundColor: theme.colors.surfaceCard }]}>
        <View 
          style={[
            styles.fill, 
            { 
              width: `${progress * 100}%`, 
              backgroundColor: isComplete ? theme.colors.text : theme.colors.accentSecondary 
            }
          ]} 
        />
      </View>
    </View>
  );
};

// Item Card for "Most Worn" / "Rediscover"
const InsightItemCard = ({ item, count, label, theme, onPress }: any) => (
  <TouchableOpacity 
    style={[styles.insightCard, { borderColor: theme.colors.border, backgroundColor: theme.colors.surfaceCard }]}
    onPress={onPress}
    activeOpacity={0.9}
  >
    <View style={styles.insightImageContainer}>
      {item.imageUrl ? (
        <Image source={{ uri: item.imageUrl }} style={styles.insightImage} />
      ) : (
        <Ionicons name="shirt-outline" size={32} color={theme.colors.textSecondary} />
      )}
      <View style={[styles.badge, { backgroundColor: theme.colors.backgroundRoot }]}>
        <Text style={[styles.badgeText, { color: theme.colors.text }]}>
          {count} {label}
        </Text>
      </View>
    </View>
    <Text style={[styles.insightName, { color: theme.colors.text }]} numberOfLines={1}>{item.name}</Text>
    <Text style={[styles.insightBrand, { color: theme.colors.textSecondary }]}>{item.brand || item.category}</Text>
  </TouchableOpacity>
);

export default function AnalyticsScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<any>();
  const { isDark } = useTheme();
  const theme = isDark ? THEMES.midnight : THEMES.quietLuxury;
  const client = getAuthClient();

  // --- 2. DATA FETCHING ---
  // We fetch Items and Outfits to calculate our own "Premium Analytics"
  const { data: items = [], isLoading: itemsLoading } = useQuery({
    queryKey: ["/api/wardrobe"],
    queryFn: async () => (await client.get("/api/wardrobe")).data
  });

  const { data: outfits = [], isLoading: outfitsLoading, refetch, isRefetching } = useQuery({
    queryKey: ["/api/outfits"],
    queryFn: async () => (await client.get("/api/outfits")).data
  });

  const isLoading = itemsLoading || outfitsLoading;

  // --- 3. INTELLIGENCE ENGINE (The Logic) ---
  const analytics = useMemo(() => {
    // A. Wardrobe Foundation Logic (The "5 Item" Rule)
    const counts: Record<string, number> = { Tops: 0, Bottoms: 0, Shoes: 0, Outerwear: 0 };
    items.forEach((item: any) => {
      // Simple categorization matching
      if (item.category === "Tops") counts.Tops++;
      else if (item.category === "Bottoms") counts.Bottoms++;
      else if (item.category === "Shoes") counts.Shoes++;
      else if (item.category === "Outerwear") counts.Outerwear++;
    });

    const categories = [
      { label: "TOPS", current: counts.Tops, target: 5 },
      { label: "BOTTOMS", current: counts.Bottoms, target: 5 },
      { label: "SHOES", current: counts.Shoes, target: 5 },
      // Optional: Outerwear target can be lower
      { label: "OUTERWEAR", current: counts.Outerwear, target: 3 }, 
    ];

    const isUnlockable = categories.every(c => c.current >= c.target);
    const totalProgress = categories.reduce((acc, curr) => acc + Math.min(curr.current, curr.target), 0);
    const totalTarget = categories.reduce((acc, curr) => acc + curr.target, 0);
    const overallPercentage = Math.round((totalProgress / totalTarget) * 100);

    // B. Usage Analytics (Most/Least Worn)
    const usageMap: Record<string, number> = {};
    // Initialize all items with 0 usage
    items.forEach((item: any) => { usageMap[item.id] = 0; });
    
    // Count occurrences in outfits
    outfits.forEach((outfit: any) => {
      if (outfit.selectedItemIds) {
        outfit.selectedItemIds.forEach((id: string) => {
          if (usageMap[id] !== undefined) usageMap[id]++;
        });
      }
    });

    // Sort items by usage
    const sortedItems = [...items].sort((a: any, b: any) => usageMap[b.id] - usageMap[a.id]);
    
    const heavyRotation = sortedItems.slice(0, 5).filter(i => usageMap[i.id] > 0);
    const rediscover = sortedItems.reverse().slice(0, 5).filter(i => usageMap[i.id] === 0);

    return { categories, isUnlockable, overallPercentage, heavyRotation, rediscover, usageMap };
  }, [items, outfits]);

  if (isLoading) return <View style={[styles.container, styles.centered, { backgroundColor: theme.colors.backgroundRoot }]}><ActivityIndicator color={theme.colors.text} /></View>;

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.backgroundRoot }]}>
      <ScrollView 
        contentContainerStyle={[styles.content, { paddingTop: insets.top + 20 }]} 
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={theme.colors.text} />}
        showsVerticalScrollIndicator={false}
      >
        <Text style={[styles.headerTitle, { color: theme.colors.text }]}>STYLE DNA</Text>
        <Text style={[styles.headerSub, { color: theme.colors.textSecondary }]}>
          WARDROBE HEALTH & INSIGHTS
        </Text>
        
        {/* --- SECTION 1: WARDROBE FOUNDATION (The "Unlock" Feature) --- */}
        <View style={[styles.section, styles.foundationCard, { borderColor: theme.colors.border, backgroundColor: theme.colors.backgroundRoot }]}>
          <View style={styles.foundationHeader}>
            <View>
              <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>Wardrobe Foundation</Text>
              <Text style={[styles.sectionDesc, { color: theme.colors.textSecondary }]}>
                {analytics.isUnlockable 
                  ? "Foundation complete. Studio AI unlocked." 
                  : "Build your base to unlock full AI styling."}
              </Text>
            </View>
            <View style={[styles.percentBadge, { backgroundColor: analytics.isUnlockable ? theme.colors.text : theme.colors.surfaceCard }]}>
              <Text style={[styles.percentText, { color: analytics.isUnlockable ? theme.colors.textInverse : theme.colors.text }]}>
                {analytics.overallPercentage}%
              </Text>
            </View>
          </View>
          
          <View style={styles.barContainer}>
            {analytics.categories.map((cat, idx) => (
              <FoundationBar key={idx} label={cat.label} current={cat.current} target={cat.target} theme={theme} />
            ))}
          </View>

          {!analytics.isUnlockable && (
            <TouchableOpacity 
              style={[styles.actionButton, { backgroundColor: theme.colors.text }]}
              onPress={() => {
                if(Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                navigation.navigate("AddItem");
              }}
            >
              <Text style={[styles.actionButtonText, { color: theme.colors.textInverse }]}>ADD MISSING ITEMS</Text>
              <Ionicons name="arrow-forward" size={12} color={theme.colors.textInverse} />
            </TouchableOpacity>
          )}
        </View>

        {/* --- SECTION 2: HEAVY ROTATION (Top Tier Data) --- */}
        {analytics.heavyRotation.length > 0 && (
          <View style={styles.section}>
            <View style={styles.sectionHeaderRow}>
               <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>Heavy Rotation</Text>
               <Ionicons name="repeat" size={18} color={theme.colors.textSecondary} />
            </View>
            <Text style={[styles.sectionDesc, { color: theme.colors.textSecondary, marginBottom: 16 }]}>
              Your most styled pieces this season.
            </Text>
            
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.cardsRow}>
              {analytics.heavyRotation.map((item: any) => (
                <InsightItemCard 
                  key={item.id} 
                  item={item} 
                  count={analytics.usageMap[item.id]} 
                  label="LOOKS" 
                  theme={theme}
                  onPress={() => {}} // Could open item detail
                />
              ))}
            </ScrollView>
          </View>
        )}

        {/* --- SECTION 3: REDISCOVER (Sustainability Feature) --- */}
        {analytics.rediscover.length > 0 && (
          <View style={styles.section}>
            <View style={styles.sectionHeaderRow}>
               <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>Rediscover</Text>
               <Ionicons name="sparkles-outline" size={18} color={theme.colors.textSecondary} />
            </View>
            <Text style={[styles.sectionDesc, { color: theme.colors.textSecondary, marginBottom: 16 }]}>
              Hidden gems you haven't styled yet.
            </Text>
            
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.cardsRow}>
              {analytics.rediscover.map((item: any) => (
                <InsightItemCard 
                  key={item.id} 
                  item={item} 
                  count="0" 
                  label="WEARS" 
                  theme={theme} 
                  onPress={() => {
                    // Smart UX: If I click an unused item, take me to generate an outfit with it!
                    if(Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    // You might pass this item ID to the generate screen in the future
                    navigation.navigate("Generate"); 
                  }}
                />
              ))}
            </ScrollView>
          </View>
        )}

        {/* --- SECTION 4: COLOR PALETTE (Visual DNA) --- */}
        <View style={[styles.section, { marginBottom: 40 }]}>
           <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>Palette DNA</Text>
           <View style={[styles.paletteContainer, { borderColor: theme.colors.border }]}>
              {/* Fake Generated Palette for Visuals based on common luxury tones */}
              <LinearGradient 
                 colors={['#1a1a1a', '#4a4a4a', '#8B4513', '#D4B896', '#F5F5F5']} 
                 start={{x: 0, y: 0}} end={{x: 1, y: 0}}
                 style={styles.dnaGradient}
              />
              <View style={styles.dnaOverlay}>
                 <Text style={[styles.dnaText, { color: "#FFF" }]}>DOMINANT TONES</Text>
              </View>
           </View>
           <Text style={[styles.sectionDesc, { color: theme.colors.textSecondary, marginTop: 12 }]}>
              Your wardrobe leans towards Neutrals and Earth Tones.
           </Text>
        </View>

      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  centered: { justifyContent: "center", alignItems: "center" },
  content: { padding: 24, paddingBottom: 100 },
  
  headerTitle: { fontFamily: TYPOGRAPHY.serif, fontSize: 32, letterSpacing: 2 },
  headerSub: { fontSize: 10, letterSpacing: 1.5, textTransform: 'uppercase', marginBottom: 40, marginTop: 4 },
  
  section: { marginBottom: 48 },
  foundationCard: { borderWidth: 1, padding: 24, borderRadius: 4 },
  foundationHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 24 },
  
  sectionTitle: { fontFamily: TYPOGRAPHY.serif, fontSize: 20, marginBottom: 6 },
  sectionDesc: { fontSize: 13, lineHeight: 20 },
  sectionHeaderRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 },

  percentBadge: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 2 },
  percentText: { fontSize: 16, fontWeight: '700' },
  
  barContainer: { gap: 16, marginBottom: 24 },
  foundationRow: { gap: 6 },
  foundationInfo: { flexDirection: 'row', justifyContent: 'space-between' },
  foundationLabel: { fontSize: 10, fontWeight: '700', letterSpacing: 1 },
  foundationCount: { fontSize: 10 },
  track: { height: 2, width: '100%', borderRadius: 1 },
  fill: { height: '100%', borderRadius: 1 },

  actionButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 14, gap: 8, borderRadius: 2 },
  actionButtonText: { fontSize: 11, fontWeight: '700', letterSpacing: 1 },

  cardsRow: { gap: 16 },
  insightCard: { width: 140, borderWidth: 1, padding: 12, borderRadius: 4 },
  insightImageContainer: { height: 140, width: '100%', marginBottom: 12, justifyContent: 'center', alignItems: 'center', position: 'relative' },
  insightImage: { width: '100%', height: '100%', resizeMode: 'cover', borderRadius: 2 },
  insightName: { fontSize: 13, fontWeight: '600', marginBottom: 2 },
  insightBrand: { fontSize: 11 },
  
  badge: { position: 'absolute', bottom: 4, left: 4, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 2 },
  badgeText: { fontSize: 8, fontWeight: '700' },

  paletteContainer: { height: 60, width: '100%', borderWidth: 1, marginTop: 12, position: 'relative' },
  dnaGradient: { width: '100%', height: '100%' },
  dnaOverlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, justifyContent: 'center', alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.1)' },
  dnaText: { fontSize: 10, fontWeight: '700', letterSpacing: 2 },
});
