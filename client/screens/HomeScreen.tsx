import React, { useEffect, useState, useRef, useMemo } from "react";
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  StatusBar,
  Dimensions,
  Platform,
  Modal,
  ActivityIndicator,
  Linking,
  Alert,
  Animated,
  Easing,
  Image,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import * as Haptics from "expo-haptics";
import * as Location from "expo-location";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { getAuthClient, checkAuthStatus } from "../lib/authClient";
import { useTheme } from "@/hooks/useTheme";
import { THEMES, TYPOGRAPHY } from "@/constants/theme";
import { LinearGradient } from "expo-linear-gradient";

const { width } = Dimensions.get("window");
const CARD_WIDTH = width * 0.75;

// --- 1. VISUAL ENGINE: "THE WAVE" STUDIO ---
const StudioLightHero = ({ themeData, onPress, isDark }: any) => {
  const waveAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    // Continuous Wave Motion
    Animated.loop(
      Animated.sequence([
        Animated.timing(waveAnim, {
          toValue: 1,
          duration: 6000, // 6 seconds for a visible, clear sweep
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(waveAnim, {
          toValue: 0,
          duration: 6000,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    ).start();
  }, []);

  const palette = isDark ? themeData.dark : themeData.light;

  // 1. Move the light wave horizontally across the card
  const translateX = waveAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [-width * 0.8, width * 0.8], // Sweep from left to right
  });

  // 2. Subtle opacity breathing to make the wave feel natural
  const opacity = waveAnim.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: [0.3, 0.7, 0.3], // Fades in and out slightly during movement
  });

  // Text Colors
  const textColor = isDark ? "#FFFFFF" : "#1A1A1A";
  const subTextColor = isDark ? "rgba(255,255,255,0.8)" : "rgba(0,0,0,0.7)";
  const badgeBorder = isDark ? "rgba(255,255,255,0.3)" : "rgba(0,0,0,0.3)";
  const btnBg = isDark ? "#FFFFFF" : "#1A1A1A";
  const btnText = isDark ? "#000000" : "#FFFFFF";

  return (
    <View style={[styles.heroContainer, { backgroundColor: palette.base }]}>
      
      {/* THE MOVING WAVE LAYER */}
      <Animated.View
        style={[
          StyleSheet.absoluteFill,
          {
            transform: [{ translateX }, { skewX: '-20deg' }], // Skew for a diagonal premium light shaft look
            opacity,
            width: '200%', // Wider than screen to allow movement
            left: '-50%', // Center it initially
          }
        ]}
      >
        <LinearGradient
          // The "Wave" itself: Transparent -> Bright Light -> Transparent
          colors={['transparent', palette.highlight, 'transparent']}
          start={{ x: 0, y: 0.5 }}
          end={{ x: 1, y: 0.5 }}
          style={{ flex: 1 }}
        />
      </Animated.View>

      {/* Static Gradient Overlay for Depth (So it doesn't look flat) */}
      <LinearGradient
        colors={[palette.shadow, 'transparent']}
        start={{ x: 0, y: 1 }}
        end={{ x: 0, y: 0 }}
        style={[StyleSheet.absoluteFill, { opacity: 0.4 }]}
      />

      {/* Content Content Layer */}
      <View style={styles.heroContent}>
        <View style={styles.heroHeaderRow}>
          <View style={[styles.borderBadge, { borderColor: badgeBorder }]}>
            <Text style={[styles.borderBadgeText, { color: textColor }]}>{themeData.label}</Text>
          </View>
          <Text style={[styles.dateText, { color: subTextColor }]}>TODAY'S EDIT</Text>
        </View>

        <View style={styles.heroMain}>
          <Text style={[styles.heroTitle, { color: textColor }]}>{themeData.title}</Text>
          <View style={[styles.separator, { backgroundColor: textColor }]} />
          <Text style={[styles.heroSubtitle, { color: subTextColor }]}>{themeData.subtitle}</Text>
        </View>

        <TouchableOpacity 
          style={[styles.ctaButton, { backgroundColor: btnBg }]} 
          onPress={onPress} 
          activeOpacity={0.9}
        >
          <Text style={[styles.ctaText, { color: btnText }]}>OPEN STUDIO</Text>
          <Ionicons name="arrow-forward" size={12} color={btnText} />
        </TouchableOpacity>
      </View>
    </View>
  );
};

// --- 2. UPDATED PALETTES (High Contrast for Visible Waves) ---
const EDITORIAL_MOODS = [
  { 
    id: "mon", label: "MONDAY", title: "Minimalist\nFocus", subtitle: "Clear lines. Neutral tones.", 
    dark: { base: "#1C1917", highlight: "rgba(255,255,255,0.15)", shadow: "#000" }, // Stone Dark
    light: { base: "#E5E5E5", highlight: "rgba(255,255,255,0.8)", shadow: "rgba(0,0,0,0.05)" }, // Concrete Light
    tab: "Work" 
  },
  { 
    id: "tue", label: "TRENDING", title: "Urban\nUtility", subtitle: "Structured forms for the city.", 
    dark: { base: "#0F172A", highlight: "rgba(56, 189, 248, 0.2)", shadow: "#000" }, // Navy
    light: { base: "#F1F5F9", highlight: "rgba(56, 189, 248, 0.3)", shadow: "rgba(0,0,0,0.05)" }, // Ice Blue
    tab: "Casual" 
  },
  { 
    id: "wed", label: "WORKWEAR", title: "Modern\nPower", subtitle: "Refined silhouettes.", 
    dark: { base: "#18181B", highlight: "rgba(255,255,255,0.15)", shadow: "#000" }, // Zinc
    light: { base: "#FFFFFF", highlight: "rgba(0,0,0,0.08)", shadow: "rgba(0,0,0,0.1)" }, // White (Dark wave on white)
    tab: "Work" 
  },
  { 
    id: "thu", label: "TEXTURE", title: "Soft\nStructure", subtitle: "Comfort in every layer.", 
    dark: { base: "#3F2E28", highlight: "rgba(215, 204, 200, 0.2)", shadow: "#000" }, // Espresso
    light: { base: "#F5F5F4", highlight: "rgba(255,255,255,0.9)", shadow: "rgba(0,0,0,0.05)" }, // Warm Stone
    tab: "Casual" 
  },
  { 
    id: "fri", label: "NIGHT OUT", title: "After\nHours", subtitle: "Sophisticated evening wear.", 
    dark: { base: "#020617", highlight: "rgba(16, 185, 129, 0.15)", shadow: "#000" }, // Obsidian
    light: { base: "#F0FDF4", highlight: "rgba(22, 163, 74, 0.2)", shadow: "rgba(0,0,0,0.05)" }, // Pale Mint
    tab: "Date Night" 
  },
  { 
    id: "sat", label: "WEEKEND", title: "Slow\nLiving", subtitle: "Ease into the reset.", 
    dark: { base: "#2A2522", highlight: "rgba(251, 191, 36, 0.15)", shadow: "#000" }, // Brown/Gold
    light: { base: "#FFFAF0", highlight: "rgba(251, 191, 36, 0.25)", shadow: "rgba(0,0,0,0.05)" }, // Cream
    tab: "Casual" 
  },
  { 
    id: "sun", label: "RESET", title: "In\nMotion", subtitle: "Prepare for the week ahead.", 
    dark: { base: "#171717", highlight: "rgba(255,255,255,0.15)", shadow: "#000" }, // Carbon
    light: { base: "#F3F4F6", highlight: "rgba(255,255,255,1)", shadow: "rgba(0,0,0,0.05)" }, // Sport Grey
    tab: "Gym" 
  }
];

// --- 3. STRUCTURED CARD ---
const StructuredCard = ({ item, onPress, theme }: any) => {
  return (
    <TouchableOpacity 
      style={[styles.structCard, { backgroundColor: theme.colors.surfaceCard, borderColor: theme.colors.border }]}
      activeOpacity={0.95}
      onPress={onPress}
    >
      <View style={styles.structCardHeader}>
         <Text style={[styles.structLabel, { color: theme.colors.textSecondary }]}>
           {item.style?.toUpperCase() || "LOOK"}
         </Text>
         <View style={[styles.dot, { backgroundColor: theme.colors.text }]} />
      </View>

      <View style={styles.structCardBody}>
         <Text style={[styles.structTitle, { color: theme.colors.text }]}>{item.name}</Text>
         <Text style={[styles.structDesc, { color: theme.colors.textSecondary }]}>{item.description}</Text>
      </View>

      <View style={styles.structCardFooter}>
         <Text style={[styles.structAction, { color: theme.colors.text }]}>VIEW DETAILS</Text>
         <Ionicons name="arrow-forward" size={12} color={theme.colors.text} />
      </View>
    </TouchableOpacity>
  );
};

const OCCASIONS = ["Work", "Casual", "Date Night", "Gym"];
const FALLBACK_WEATHER = { temp: "72°", condition: "Sunny", location: "Your Location", summary: "Perfect weather for light layers.", icon: "sunny-outline" as const };

const FALLBACK_INSPIRATIONS: Record<string, any[]> = {
  "Work": [{ id: "fb1", name: "Power Linen", style: "Work", description: "Breathable tailoring.", compatibilityReason: "Linen regulates temperature.", pieces: [{ name: "Linen Blazer", brand: "Theory" }, { name: "Silk Camisole", brand: "Cuyana" }] }],
  "Casual": [{ id: "fb3", name: "City Walker", style: "Casual", description: "Comfortable chic.", compatibilityReason: "Durable denim.", pieces: [{ name: "Denim Jacket", brand: "Levi's" }] }],
  "Date Night": [{ id: "fb4", name: "Sunset Cocktails", style: "Date Night", description: "Effortless elegance.", compatibilityReason: "Silk reflects light.", pieces: [{ name: "Slip Dress", brand: "Reformation" }] }],
  "Gym": [{ id: "fb5", name: "Morning Run", style: "Gym", description: "Technical fabrics.", compatibilityReason: "Moisture-wicking.", pieces: [{ name: "Align Leggings", brand: "Lululemon" }] }],
};

export default function HomeScreen() {
  const navigation = useNavigation<any>();
  const client = getAuthClient();
  const queryClient = useQueryClient();
  const { isDark } = useTheme();
  const theme = isDark ? THEMES.midnight : THEMES.quietLuxury;
  
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  
  const todaysMood = useMemo(() => {
    const today = new Date();
    const index = today.getDay(); 
    const moodIndex = index === 0 ? 6 : index - 1; 
    return EDITORIAL_MOODS[moodIndex] || EDITORIAL_MOODS[0];
  }, []);

  const [selectedOccasion, setSelectedOccasion] = useState(todaysMood.tab);
  const [selectedOutfit, setSelectedOutfit] = useState<any | null>(null);
  const [userLocation, setUserLocation] = useState<{ lat: number; lon: number } | null>(null);

  useEffect(() => {
    checkAuthStatus().then(setIsAuthenticated);
    (async () => {
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status === "granted") {
          const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Low });
          setUserLocation({ lat: loc.coords.latitude, lon: loc.coords.longitude });
        }
      } catch (e) { console.log("Location unavailable"); }
    })();
  }, []);

  const { data: weatherData } = useQuery({
    queryKey: ["/api/inspirations/weather", userLocation?.lat, userLocation?.lon],
    queryFn: async () => {
      const lat = userLocation?.lat ?? 40.7128;
      const lon = userLocation?.lon ?? -74.0060;
      const response = await client.get(`/api/inspirations/weather?lat=${lat}&lon=${lon}`);
      return response.data;
    },
    staleTime: 1000 * 60 * 30,
  });

  const { data: inspirationsData, isLoading: inspirationsLoading } = useQuery({
    queryKey: ["/api/inspirations/daily", weatherData?.weatherType],
    queryFn: async () => {
      const weatherType = weatherData?.weatherType || "mild";
      const response = await client.get(`/api/inspirations/daily?weatherType=${weatherType}`);
      return response.data;
    },
    enabled: isAuthenticated && !!weatherData,
    staleTime: 1000 * 60 * 60,
  });

  const handlePress = (route: string) => {
    if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    navigation.navigate(route);
  };

  const handleOccasionChange = (occ: string) => {
    if (Platform.OS !== 'web') Haptics.selectionAsync();
    setSelectedOccasion(occ);
  };

  const openBuyLink = (url: string) => Linking.openURL(url);

  const saveOutfitMutation = useMutation({
    mutationFn: async (outfit: any) => {
      return (await client.post("/api/outfits", {
        outfitName: outfit.name || `${outfit.style} Inspiration`,
        aiSuggestedPieces: outfit.pieces || [],
        selectedItemIds: [],
        style: outfit.style,
        date: new Date().toISOString()
      })).data;
    },
    onSuccess: () => {
      if (Platform.OS !== "web") Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      queryClient.invalidateQueries({ queryKey: ["/api/outfits"] });
      Alert.alert("Saved", "Added to your archive.");
      setSelectedOutfit(null);
    },
    onError: () => Alert.alert("Error", "Could not save outfit.")
  });

  const weather = weatherData || FALLBACK_WEATHER;
  const inspirations = inspirationsData && Object.keys(inspirationsData).length > 0 ? inspirationsData : FALLBACK_INSPIRATIONS;
  const currentInspirations = inspirations[selectedOccasion] || [];

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.backgroundRoot }]}>
      <StatusBar barStyle={isDark ? "light-content" : "dark-content"} />
      
      <View style={[styles.header, { backgroundColor: theme.colors.backgroundRoot }]}>
        <Text style={[styles.logoText, { color: theme.colors.text }]}>JUJU</Text>
        <TouchableOpacity onPress={() => handlePress("Calendar")}>
          <Ionicons name="calendar-clear-outline" size={22} color={theme.colors.text} />
        </TouchableOpacity>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 100 }}>
        
        {/* HERO: VISIBLE LIGHT WAVES */}
        <StudioLightHero themeData={todaysMood} onPress={() => handlePress("Generate")} isDark={isDark} />

        <View style={styles.dailySection}>
          <View style={styles.weatherHeader}>
            <View style={styles.weatherRow}>
              <Ionicons name={(weather.icon || "sunny-outline") as any} size={18} color={theme.colors.accentSecondary} />
              <Text style={[styles.weatherText, { color: theme.colors.textSecondary }]}>
                {weather.location} • {weather.temp}
              </Text>
            </View>
            <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>Daily Inspiration</Text>
            <Text style={[styles.weatherSummary, { color: theme.colors.textSecondary }]}>
              {weather.summary}
            </Text>
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabsContainer}>
            {OCCASIONS.map((occ) => {
              const isActive = selectedOccasion === occ;
              return (
                <TouchableOpacity 
                  key={occ} 
                  onPress={() => handleOccasionChange(occ)}
                  style={[styles.tab, isActive && { borderBottomColor: theme.colors.text }]}
                >
                  <Text style={[styles.tabText, { color: isActive ? theme.colors.text : theme.colors.textSecondary, fontWeight: isActive ? "600" : "400" }]}>
                    {occ.toUpperCase()}
                  </Text>
                </TouchableOpacity>
              )
            })}
          </ScrollView>

          {inspirationsLoading ? (
            <View style={styles.loadingContainer}><ActivityIndicator size="small" color={theme.colors.text} /></View>
          ) : (
            <ScrollView 
              horizontal 
              showsHorizontalScrollIndicator={false} 
              contentContainerStyle={styles.cardsScroll}
              decelerationRate="fast"
              snapToInterval={CARD_WIDTH + 16}
            >
              {currentInspirations.map((item: any) => (
                <StructuredCard 
                  key={item.id}
                  item={item}
                  theme={theme}
                  onPress={() => {
                    if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    setSelectedOutfit(item);
                  }}
                />
              ))}
            </ScrollView>
          )}
        </View>

        <View style={styles.navContainer}>
          {[
            { label: "Wardrobe", route: "Wardrobe" },
            { label: "Analytics", route: "Analytics" },
            { label: "Add Item", route: "AddItem" },
          ].map((item) => (
            <TouchableOpacity 
              key={item.label}
              style={[styles.navChip, { borderColor: theme.colors.border }]}
              onPress={() => handlePress(item.route)}
            >
              <Text style={[styles.navText, { color: theme.colors.text }]}>{item.label}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </ScrollView>

      {/* MODAL */}
      <Modal visible={!!selectedOutfit} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setSelectedOutfit(null)}>
        {selectedOutfit && (
          <View style={[styles.modalContainer, { backgroundColor: theme.colors.backgroundRoot }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: theme.colors.text }]}>THE EDIT</Text>
              <TouchableOpacity onPress={() => setSelectedOutfit(null)} style={styles.closeButton}>
                <Ionicons name="close" size={24} color={theme.colors.text} />
              </TouchableOpacity>
            </View>

            <ScrollView contentContainerStyle={styles.modalScroll}>
              <View style={styles.detailHeader}>
                <Text style={[styles.detailName, { color: theme.colors.text }]}>{selectedOutfit.name}</Text>
                <Text style={[styles.detailStyle, { color: theme.colors.textSecondary }]}>
                  {selectedOutfit.style} • {selectedOutfit.pieces?.length} Items
                </Text>
                <Text style={[styles.stylistNote, { color: theme.colors.textSecondary }]}>
                  "{selectedOutfit.compatibilityReason}"
                </Text>
              </View>

              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.cardsRow} decelerationRate="fast" snapToInterval={width * 0.7 + 16}>
                {(selectedOutfit.pieces || []).map((piece: any, idx: number) => (
                  <View key={idx} style={[styles.detailCard, { backgroundColor: theme.colors.surfaceCard, width: width * 0.75 }]}>
                    <View style={styles.detailImageContainer}>
                      {piece.imageUrl ? (
                        <Image source={{ uri: piece.imageUrl }} style={styles.detailImage} resizeMode="contain" />
                      ) : (
                        <Ionicons name="shirt-outline" size={60} color={theme.colors.textSecondary} />
                      )}
                    </View>
                    <View style={[styles.detailMeta, { borderTopColor: isDark ? 'rgba(255,255,255,0.1)' : '#f0f0f0' }]}>
                      <Text style={[styles.pieceName, { color: theme.colors.text }]}>{piece.name}</Text>
                      <View style={styles.detailRow}>
                        <Text style={[styles.pieceSub, { color: theme.colors.textSecondary }]}>{piece.brand || "Suggested"}</Text>
                        {piece.buyUrl && (
                          <TouchableOpacity onPress={() => openBuyLink(piece.buyUrl)}>
                            <Text style={[styles.shopLink, { color: theme.colors.text }]}>SHOP</Text>
                          </TouchableOpacity>
                        )}
                      </View>
                    </View>
                  </View>
                ))}
              </ScrollView>

              <View style={styles.saveContainer}>
                <TouchableOpacity 
                  style={[styles.saveButton, { backgroundColor: theme.colors.text }]}
                  onPress={() => saveOutfitMutation.mutate(selectedOutfit)}
                  disabled={saveOutfitMutation.isPending}
                >
                  {saveOutfitMutation.isPending ? <ActivityIndicator color={theme.colors.textInverse} /> : <Text style={[styles.saveButtonText, { color: theme.colors.textInverse }]}>SAVE TO WARDROBE</Text>}
                </TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        )}
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: "row", justifyContent: "space-between", alignItems: "center",
    paddingHorizontal: 24, paddingTop: 60, paddingBottom: 16, zIndex: 10,
  },
  logoText: { fontFamily: TYPOGRAPHY.serif, fontSize: 20, letterSpacing: 3, fontWeight: "700" },

  // HERO (Studio Light)
  heroContainer: {
    height: 480, width: width, marginBottom: 40,
    position: 'relative', overflow: 'hidden',
  },
  heroContent: {
    flex: 1, paddingHorizontal: 28, paddingVertical: 60, justifyContent: 'space-between',
  },
  heroHeaderRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  borderBadge: { 
    borderWidth: 1,
    paddingHorizontal: 10, paddingVertical: 6, borderRadius: 2 
  },
  borderBadgeText: { fontSize: 10, fontWeight: "800", letterSpacing: 1.5 },
  dateText: { fontSize: 10, fontWeight: "600", letterSpacing: 1 },
  
  heroMain: { justifyContent: 'center', flex: 1 },
  heroTitle: {
    fontFamily: TYPOGRAPHY.serif, fontSize: 52, lineHeight: 56,
    letterSpacing: -1, marginBottom: 16,
  },
  separator: { width: 40, height: 1, marginBottom: 16 },
  heroSubtitle: {
    fontSize: 16, lineHeight: 24,
    fontWeight: "400", maxWidth: '90%',
  },
  
  ctaButton: { 
    paddingVertical: 16, paddingHorizontal: 32, 
    borderRadius: 2, flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'flex-start' 
  },
  ctaText: { fontSize: 12, fontWeight: "800", letterSpacing: 1.2 },

  // DAILY SECTION
  dailySection: { marginBottom: 48 },
  weatherHeader: { paddingHorizontal: 24, marginBottom: 20 },
  weatherRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8 },
  weatherText: { fontSize: 12, letterSpacing: 0.5, fontWeight: "500" },
  sectionTitle: { fontFamily: TYPOGRAPHY.serif, fontSize: 28, marginBottom: 6 },
  weatherSummary: { fontSize: 14, lineHeight: 20 },
  tabsContainer: { paddingHorizontal: 24, gap: 24, marginBottom: 24 },
  tab: { paddingBottom: 8, borderBottomWidth: 1, borderBottomColor: 'transparent' },
  tabText: { fontSize: 12, letterSpacing: 1 },

  // STRUCTURED CARDS
  cardsScroll: { paddingHorizontal: 24, gap: 16 },
  structCard: {
    width: CARD_WIDTH, height: 320, borderRadius: 4, borderWidth: 1,
    padding: 24, justifyContent: 'space-between',
  },
  structCardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  structLabel: { fontSize: 10, fontWeight: '700', letterSpacing: 1 },
  dot: { width: 4, height: 4, borderRadius: 2 },
  structCardBody: { flex: 1, justifyContent: 'center' },
  structTitle: { fontFamily: TYPOGRAPHY.serif, fontSize: 32, lineHeight: 38, marginBottom: 12 },
  structDesc: { fontSize: 14, lineHeight: 22 },
  structCardFooter: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  structAction: { fontSize: 11, fontWeight: '800', letterSpacing: 1 },

  // NAV
  navContainer: {
    flexDirection: 'row', flexWrap: 'wrap', gap: 8,
    paddingHorizontal: 24, marginBottom: 48,
  },
  navChip: {
    borderWidth: 1, paddingHorizontal: 20, paddingVertical: 10, borderRadius: 100,
  },
  navText: { fontSize: 12, textTransform: 'uppercase', letterSpacing: 1 },

  loadingContainer: { height: 400, justifyContent: 'center', alignItems: 'center' },

  // MODAL
  modalContainer: { flex: 1, paddingTop: 20 },
  modalHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", padding: 24, borderBottomWidth: 1, borderBottomColor: "#eee" },
  modalTitle: { fontFamily: Platform.OS === 'ios' ? 'Didot' : 'serif', fontSize: 20, letterSpacing: 2 },
  closeButton: { padding: 4 },
  modalScroll: { paddingBottom: 100 },
  detailHeader: { paddingHorizontal: 24, marginBottom: 24, marginTop: 16 },
  detailName: { fontSize: 28, fontFamily: Platform.OS === 'ios' ? 'Didot' : 'serif', marginBottom: 8 },
  detailStyle: { fontSize: 14, letterSpacing: 1, textTransform: 'uppercase', marginBottom: 16 },
  stylistNote: { fontSize: 14, lineHeight: 22, fontStyle: 'italic' },
  cardsRow: { paddingHorizontal: 24, gap: 16 },
  detailCard: { height: 450, borderRadius: 4, overflow: 'hidden' },
  detailImageContainer: { flex: 1, position: 'relative', justifyContent: 'center', alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.02)' },
  detailImage: { width: '80%', height: '80%' },
  detailMeta: { padding: 16, borderTopWidth: 1 },
  pieceName: { fontSize: 16, fontFamily: Platform.OS === 'ios' ? 'Didot' : 'serif', marginBottom: 4 },
  pieceSub: { fontSize: 10, letterSpacing: 1, textTransform: 'uppercase' },
  detailRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  shopLink: { fontSize: 10, fontWeight: '700', textDecorationLine: 'underline' },
  saveContainer: { padding: 24, paddingBottom: 40 },
  saveButton: { height: 56, justifyContent: 'center', alignItems: 'center', borderRadius: 2 },
  saveButtonText: { fontSize: 14, fontWeight: '700', letterSpacing: 2 },
});
