import React, { useEffect, useState, useCallback } from "react";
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
  Alert,
  Modal,
  Linking,
  Platform,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useNavigation } from "@react-navigation/native";
import { useMutation, useQueryClient, useQuery } from "@tanstack/react-query";
import { Ionicons } from "@expo/vector-icons";
import { getAuthClient, checkAuthStatus } from "../lib/authClient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "@/hooks/useTheme";
import * as Haptics from "expo-haptics";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  interpolate,
  FadeIn,
  FadeInDown,
} from "react-native-reanimated";

const { width: SCREEN_WIDTH } = Dimensions.get("window");
const CARD_WIDTH = Math.floor((SCREEN_WIDTH - 80) / 3);

type StyleType = "Streetwear" | "Sporty" | "Minimal" | "Casual" | "Smart Casual" | "Formal";

interface WardrobeItem {
  id: string;
  name: string;
  category: string;
  source: string;
  imageUrl: string | null;
  color: string | null;
  materials: string[];
  tags: string[];
  isSelected: boolean;
}

interface OutfitPiece {
  name: string;
  category: string;
  isUserSelected: boolean;
  brand?: string;
  price?: string;
  imageUrl?: string;
  buyUrl?: string;
  color?: string;
  material?: string;
  style?: string;
}

interface StyleOutfit {
  style: string;
  pieces: OutfitPiece[];
  compatible: boolean;
  compatibilityReason: string;
  selectedItemsWithImages: any[];
}

interface SingleStyleResponse {
  pieces: OutfitPiece[];
  compatible: boolean;
  compatibilityReason: string;
  selectedItemsWithImages: any[];
}

const STYLE_OPTIONS: StyleType[] = ["Streetwear", "Sporty", "Minimal", "Casual", "Smart Casual", "Formal"];

const ALL_STYLE_ICONS: Record<string, keyof typeof Ionicons.glyphMap> = {
  "Streetwear": "walk",
  "Sporty": "fitness",
  "Minimal": "remove-outline",
  "Casual": "shirt",
  "Smart Casual": "shirt-outline",
  "Formal": "business",
};

const GENDER_OPTIONS: { id: "male" | "female"; name: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { id: "female", name: "Women's", icon: "woman" },
  { id: "male", name: "Men's", icon: "man" },
];

const triggerHaptic = (type: 'light' | 'medium' | 'success' | 'selection' = 'light') => {
  if (Platform.OS === 'web') return;
  switch (type) {
    case 'medium':
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      break;
    case 'success':
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      break;
    case 'selection':
      Haptics.selectionAsync();
      break;
    default:
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  }
};

const AnimatedTouchable = Animated.createAnimatedComponent(TouchableOpacity);

function PremiumChip({ 
  selected, 
  onPress, 
  children, 
  icon,
  flex = false,
}: { 
  selected: boolean; 
  onPress: () => void; 
  children: React.ReactNode;
  icon?: keyof typeof Ionicons.glyphMap;
  flex?: boolean;
}) {
  const { fullTheme, isDark } = useTheme();
  const scale = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const handlePressIn = () => {
    scale.value = withSpring(0.95, { damping: 15, stiffness: 400 });
  };

  const handlePressOut = () => {
    scale.value = withSpring(1, { damping: 15, stiffness: 400 });
  };

  const selectedGradient: readonly [string, string] = isDark 
    ? ['#A855F7', '#EC4899'] 
    : [fullTheme.colors.accent, fullTheme.colors.accentSecondary];

  const unselectedBg = isDark 
    ? 'rgba(255,255,255,0.06)' 
    : fullTheme.colors.backgroundTertiary;

  return (
    <AnimatedTouchable
      onPress={() => { triggerHaptic('selection'); onPress(); }}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      activeOpacity={0.9}
      style={[
        animatedStyle,
        flex && { flex: 1 },
      ]}
    >
      {selected ? (
        <LinearGradient
          colors={selectedGradient}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[
            styles.premiumChip,
            flex && { flex: 1 },
            isDark && styles.premiumChipGlow,
          ]}
        >
          {icon ? <Ionicons name={icon} size={18} color="#FFFFFF" /> : null}
          <Text style={styles.premiumChipTextSelected}>{children}</Text>
        </LinearGradient>
      ) : (
        <View style={[
          styles.premiumChip, 
          { 
            backgroundColor: unselectedBg,
            borderWidth: 1,
            borderColor: isDark ? 'rgba(255,255,255,0.08)' : fullTheme.colors.border,
          },
          flex && { flex: 1 },
        ]}>
          {icon ? <Ionicons name={icon} size={18} color={isDark ? fullTheme.colors.textSecondary : fullTheme.colors.accent} /> : null}
          <Text style={[styles.premiumChipText, { color: isDark ? fullTheme.colors.textSecondary : fullTheme.colors.accent }]}>
            {children}
          </Text>
        </View>
      )}
    </AnimatedTouchable>
  );
}

function PremiumItemCard({
  item,
  isSelected,
  onPress,
}: {
  item: WardrobeItem;
  isSelected: boolean;
  onPress: () => void;
}) {
  const { fullTheme, isDark } = useTheme();
  const scale = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const handlePressIn = () => {
    scale.value = withSpring(0.96, { damping: 15, stiffness: 400 });
  };

  const handlePressOut = () => {
    scale.value = withSpring(1, { damping: 15, stiffness: 400 });
  };

  const cardBg = isDark 
    ? isSelected ? 'rgba(168,85,247,0.15)' : 'rgba(255,255,255,0.04)'
    : isSelected ? fullTheme.colors.accentLight : fullTheme.colors.surfaceCard;

  const cardBorder = isDark
    ? isSelected ? 'rgba(168,85,247,0.5)' : 'rgba(255,255,255,0.06)'
    : isSelected ? fullTheme.colors.accent : fullTheme.colors.border;

  const cardShadow = isDark ? {} : isSelected ? fullTheme.shadows.accent : fullTheme.shadows.md;

  return (
    <AnimatedTouchable
      onPress={() => { triggerHaptic('selection'); onPress(); }}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      activeOpacity={0.9}
      style={[
        styles.premiumItemCard,
        animatedStyle,
        {
          backgroundColor: cardBg,
          borderColor: cardBorder,
        },
        cardShadow,
      ]}
    >
      {item.imageUrl ? (
        <Image source={{ uri: item.imageUrl }} style={styles.premiumItemImage} resizeMode="cover" />
      ) : (
        <View style={[styles.premiumItemPlaceholder, { backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : fullTheme.colors.backgroundSecondary }]}>
          <Ionicons name="shirt-outline" size={28} color={fullTheme.colors.textMuted} />
        </View>
      )}
      
      {isSelected ? (
        <View style={styles.selectedCheckContainer}>
          <LinearGradient
            colors={isDark ? ['#A855F7', '#EC4899'] : [fullTheme.colors.accent, fullTheme.colors.accentSecondary]}
            style={styles.selectedCheck}
          >
            <Ionicons name="checkmark" size={14} color="#FFFFFF" />
          </LinearGradient>
        </View>
      ) : null}

      <View style={styles.premiumItemInfo}>
        <Text style={[styles.premiumItemName, { color: fullTheme.colors.text }]} numberOfLines={1}>
          {item.name}
        </Text>
        <Text style={[styles.premiumItemCategory, { color: fullTheme.colors.textMuted }]}>
          {item.category}
        </Text>
      </View>
    </AnimatedTouchable>
  );
}

export default function GenerateScreen() {
  const navigation = useNavigation<any>();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const [isAuthChecking, setIsAuthChecking] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [selectedGender, setSelectedGender] = useState<"male" | "female">("female");
  const [selectedItems, setSelectedItems] = useState<string[]>([]);
  const [desiredLayerCount, setDesiredLayerCount] = useState<number | null>(null);
  const [generatedOutfits, setGeneratedOutfits] = useState<StyleOutfit[]>([]);
  const [showOutfitModal, setShowOutfitModal] = useState(false);
  const [expandedStyle, setExpandedStyle] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [refreshingStyles, setRefreshingStyles] = useState<Set<string>>(new Set());
  const client = getAuthClient();

  const { fullTheme, isDark } = useTheme();

  const colors = {
    background: fullTheme.colors.backgroundRoot,
    text: fullTheme.colors.text,
    textSecondary: fullTheme.colors.textSecondary,
    textMuted: fullTheme.colors.textMuted,
    accent: fullTheme.colors.accent,
    accentSecondary: fullTheme.colors.accentSecondary,
    accentLight: fullTheme.colors.accentLight,
    cardBg: fullTheme.colors.surfaceCard,
    cardBorder: isDark ? fullTheme.colors.border : 'transparent',
    success: fullTheme.colors.success,
    successLight: fullTheme.colors.successLight,
    warning: fullTheme.colors.warning,
    warningLight: fullTheme.colors.warningLight,
    error: fullTheme.colors.error,
    border: fullTheme.colors.border,
    surfaceOverlay: fullTheme.colors.surfaceOverlay,
    backgroundSecondary: fullTheme.colors.backgroundSecondary,
    backgroundTertiary: fullTheme.colors.backgroundTertiary,
  };

  const gradientColors: readonly [string, string] = isDark 
    ? ['#A855F7', '#EC4899'] 
    : [fullTheme.colors.accent, fullTheme.colors.accentSecondary];

  useEffect(() => {
    checkAuthStatus().then((auth) => {
      setIsAuthenticated(auth);
      setIsAuthChecking(false);
    });
  }, []);

  const { data: wardrobeItems = [], isLoading: isLoadingWardrobe, isError: isWardrobeError } = useQuery<WardrobeItem[]>({
    queryKey: ["/api/wardrobe"],
    queryFn: async () => {
      const response = await client.get("/api/wardrobe");
      return response.data;
    },
    enabled: isAuthenticated,
  });

  const toggleItemSelection = useCallback((itemId: string) => {
    setSelectedItems((prev) => {
      if (prev.includes(itemId)) {
        return prev.filter((id) => id !== itemId);
      }
      if (prev.length >= 20) {
        Alert.alert("Limit Reached", "You can select up to 20 items to build your outfit around.");
        return prev;
      }
      return [...prev, itemId];
    });
  }, []);

  const generateStyleOutfit = useCallback(async (style: StyleType): Promise<StyleOutfit | null> => {
    const itemsToSend = selectedItems.map((id) => {
      const item = wardrobeItems.find((w) => w.id === id);
      if (!item) return null;
      return {
        id: item.id,
        name: item.name,
        category: item.category,
        source: item.source,
        isSelected: true,
        color: item.color,
        materials: item.materials || [],
      };
    }).filter(Boolean);

    if (itemsToSend.length === 0) {
      throw new Error("Please select at least 1 item from your wardrobe");
    }

    const requestData = {
      selectedItems: itemsToSend,
      style,
      gender: selectedGender,
      ...(desiredLayerCount && { desiredLayerCount }),
    };

    try {
      const response = await client.post("/api/outfits/generate", requestData);
      const data: SingleStyleResponse = response.data;
      
      return {
        style,
        pieces: data.pieces || [],
        compatible: data.compatible ?? true,
        compatibilityReason: data.compatibilityReason || "",
        selectedItemsWithImages: data.selectedItemsWithImages || [],
      };
    } catch (error: any) {
      console.error(`Error generating ${style}:`, error.message);
      return null;
    }
  }, [selectedItems, wardrobeItems, selectedGender, desiredLayerCount, client]);

  const handleGenerate = useCallback(async () => {
    if (selectedItems.length === 0) {
      Alert.alert("Select Items", "Please select 1-20 items from your wardrobe to build your outfit around.");
      return;
    }

    triggerHaptic('medium');
    setIsGenerating(true);
    setGeneratedOutfits([]);
    setRefreshingStyles(new Set(STYLE_OPTIONS));
    setShowOutfitModal(true);
    setExpandedStyle(STYLE_OPTIONS[0]);

    const promises = STYLE_OPTIONS.map(async (style) => {
      try {
        const result = await generateStyleOutfit(style);
        setRefreshingStyles(prev => {
          const next = new Set(prev);
          next.delete(style);
          return next;
        });
        if (result) {
          setGeneratedOutfits(prev => [...prev, result]);
        }
        return result;
      } catch (error) {
        console.error(`Failed to generate ${style}:`, error);
        setRefreshingStyles(prev => {
          const next = new Set(prev);
          next.delete(style);
          return next;
        });
        return null;
      }
    });

    await Promise.all(promises);
    setGeneratedOutfits(prev => {
      const sorted = [...prev].sort((a, b) => 
        STYLE_OPTIONS.indexOf(a.style as StyleType) - STYLE_OPTIONS.indexOf(b.style as StyleType)
      );
      return sorted;
    });
    setIsGenerating(false);
    triggerHaptic('success');
  }, [selectedItems, generateStyleOutfit]);

  const handleRefreshStyle = useCallback(async (style: StyleType) => {
    setRefreshingStyles(prev => new Set(prev).add(style));
    
    const result = await generateStyleOutfit(style);
    
    setRefreshingStyles(prev => {
      const next = new Set(prev);
      next.delete(style);
      return next;
    });

    if (result) {
      setGeneratedOutfits(prev => {
        const filtered = prev.filter(o => o.style !== style);
        return [...filtered, result];
      });
    }
  }, [generateStyleOutfit]);

  const openBuyLink = (url: string) => {
    if (url && url.length > 0) {
      triggerHaptic('light');
      Linking.openURL(url);
    }
  };

  const getSelectedItemsData = () => {
    return selectedItems.map((id) => wardrobeItems.find((item) => item.id === id)).filter(Boolean) as WardrobeItem[];
  };

  const cardShadow = isDark ? {} : fullTheme.shadows.lg;

  if (isAuthChecking) {
    return (
      <View style={[styles.safe, { backgroundColor: colors.background }]}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.accent} />
        </View>
      </View>
    );
  }

  if (!isAuthenticated) {
    return (
      <View style={[styles.safe, { backgroundColor: colors.background }]}>
        <View style={styles.errorContainer}>
          <LinearGradient
            colors={gradientColors as [string, string]}
            style={styles.errorIconGradient}
          >
            <Ionicons name="sparkles" size={36} color="#FFFFFF" />
          </LinearGradient>
          <Text style={[styles.errorTitle, { color: colors.text }]}>Login Required</Text>
          <Text style={[styles.errorText, { color: colors.textSecondary }]}>Please log in to use the AI Stylist</Text>
          <TouchableOpacity 
            onPress={() => { triggerHaptic('light'); navigation.navigate("Login"); }}
          >
            <LinearGradient
              colors={gradientColors as [string, string]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.loginButtonGradient}
            >
              <Text style={styles.loginButtonText}>Go to Login</Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.safe, { backgroundColor: colors.background }]}>
      <View style={[styles.heroHeader, { paddingTop: insets.top + 16 }]}>
        <LinearGradient
          colors={gradientColors as [string, string]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.heroIcon}
        >
          <Ionicons name="sparkles" size={24} color="#FFFFFF" />
        </LinearGradient>
        <View style={styles.heroTextContainer}>
          <Text style={[styles.heroTitle, { color: colors.text }]}>AI Stylist</Text>
          <Text style={[styles.heroSubtitle, { color: colors.textSecondary }]}>
            {wardrobeItems.length} items available
          </Text>
        </View>
      </View>

      <ScrollView 
        showsVerticalScrollIndicator={false} 
        contentContainerStyle={[styles.scrollContent, { paddingBottom: 140 + insets.bottom }]}
      >
        <View style={styles.section}>
          <Text style={[styles.sectionLabel, { color: colors.textMuted }]}>STEP 1</Text>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Select Gender</Text>
          <View style={styles.chipRow}>
            {GENDER_OPTIONS.map((gender) => (
              <PremiumChip
                key={gender.id}
                selected={selectedGender === gender.id}
                onPress={() => setSelectedGender(gender.id)}
                icon={gender.icon}
                flex
              >
                {gender.name}
              </PremiumChip>
            ))}
          </View>
        </View>

        <View style={styles.section}>
          <Text style={[styles.sectionLabel, { color: colors.textMuted }]}>STEP 2</Text>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Layers</Text>
          <Text style={[styles.sectionSubtitle, { color: colors.textSecondary }]}>
            Choose how many layers you want in your outfit
          </Text>
          <View style={styles.chipRow}>
            <PremiumChip
              selected={desiredLayerCount === null}
              onPress={() => setDesiredLayerCount(null)}
              flex
            >
              Auto
            </PremiumChip>
            {[1, 2, 3].map((count) => (
              <PremiumChip
                key={count}
                selected={desiredLayerCount === count}
                onPress={() => setDesiredLayerCount(count)}
                flex
              >
                {count} Layer{count > 1 ? "s" : ""}
              </PremiumChip>
            ))}
          </View>
        </View>

        <View style={styles.section}>
          <View style={styles.sectionHeaderRow}>
            <View>
              <Text style={[styles.sectionLabel, { color: colors.textMuted }]}>STEP 3</Text>
              <Text style={[styles.sectionTitle, { color: colors.text }]}>Pick Items</Text>
            </View>
            <View style={[styles.countBadge, { backgroundColor: isDark ? 'rgba(168,85,247,0.2)' : colors.accentLight }]}>
              <Text style={[styles.countBadgeText, { color: colors.accent }]}>
                {selectedItems.length}/20
              </Text>
            </View>
          </View>
          <Text style={[styles.sectionSubtitle, { color: colors.textSecondary }]}>
            Select items from your wardrobe to build an outfit around
          </Text>

          {isLoadingWardrobe ? (
            <View style={[styles.loadingItems, { backgroundColor: isDark ? 'rgba(255,255,255,0.03)' : colors.backgroundSecondary }]}>
              <ActivityIndicator size="small" color={colors.accent} />
              <Text style={[styles.loadingText, { color: colors.textSecondary }]}>Loading your wardrobe...</Text>
            </View>
          ) : isWardrobeError ? (
            <View style={[styles.emptyState, { backgroundColor: isDark ? 'rgba(255,255,255,0.03)' : colors.cardBg }, !isDark && cardShadow]}>
              <View style={[styles.emptyIconContainer, { backgroundColor: colors.warningLight }]}>
                <Ionicons name="alert-circle-outline" size={32} color={colors.warning} />
              </View>
              <Text style={[styles.emptyTitle, { color: colors.text }]}>Could not load wardrobe</Text>
              <Text style={[styles.emptyText, { color: colors.textSecondary }]}>Please check your connection and try again</Text>
              <TouchableOpacity onPress={() => { triggerHaptic('light'); queryClient.invalidateQueries({ queryKey: ["/api/wardrobe"] }); }}>
                <LinearGradient colors={gradientColors as [string, string]} style={styles.emptyButton}>
                  <Text style={styles.emptyButtonText}>Retry</Text>
                </LinearGradient>
              </TouchableOpacity>
            </View>
          ) : wardrobeItems.length === 0 ? (
            <View style={[styles.emptyState, { backgroundColor: isDark ? 'rgba(255,255,255,0.03)' : colors.cardBg }, !isDark && cardShadow]}>
              <View style={[styles.emptyIconContainer, { backgroundColor: colors.accentLight }]}>
                <Ionicons name="shirt-outline" size={32} color={colors.accent} />
              </View>
              <Text style={[styles.emptyTitle, { color: colors.text }]}>Your wardrobe is empty</Text>
              <Text style={[styles.emptyText, { color: colors.textSecondary }]}>Add items to get personalized outfit suggestions</Text>
              <TouchableOpacity onPress={() => { triggerHaptic('light'); navigation.navigate("WardrobeTab"); }}>
                <LinearGradient colors={gradientColors as [string, string]} style={styles.emptyButton}>
                  <Text style={styles.emptyButtonText}>Add Items</Text>
                </LinearGradient>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.itemsGrid}>
              {wardrobeItems.map((item, index) => (
                <Animated.View 
                  key={item.id}
                  entering={FadeInDown.delay(index * 30).duration(300)}
                >
                  <PremiumItemCard
                    item={item}
                    isSelected={selectedItems.includes(item.id)}
                    onPress={() => toggleItemSelection(item.id)}
                  />
                </Animated.View>
              ))}
            </View>
          )}
        </View>

        {selectedItems.length > 0 ? (
          <View style={styles.selectedSection}>
            <Text style={[styles.selectedTitle, { color: colors.text }]}>Selected Items</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.selectedScroll}>
              {getSelectedItemsData().map((item) => (
                <View key={item.id} style={styles.selectedItem}>
                  {item.imageUrl ? (
                    <Image source={{ uri: item.imageUrl }} style={styles.selectedImage} />
                  ) : (
                    <View style={[styles.selectedPlaceholder, { backgroundColor: isDark ? 'rgba(255,255,255,0.1)' : colors.backgroundSecondary }]}>
                      <Ionicons name="shirt-outline" size={20} color={colors.textMuted} />
                    </View>
                  )}
                  <TouchableOpacity 
                    style={styles.removeBtn} 
                    onPress={() => toggleItemSelection(item.id)}
                  >
                    <LinearGradient
                      colors={['#EF4444', '#DC2626']}
                      style={styles.removeBtnGradient}
                    >
                      <Ionicons name="close" size={12} color="#FFFFFF" />
                    </LinearGradient>
                  </TouchableOpacity>
                </View>
              ))}
            </ScrollView>
          </View>
        ) : null}

        <View style={styles.generateSection}>
          <TouchableOpacity
            onPress={handleGenerate}
            disabled={isGenerating || selectedItems.length === 0 || isWardrobeError || wardrobeItems.length === 0}
            style={[(isGenerating || selectedItems.length === 0 || isWardrobeError || wardrobeItems.length === 0) && { opacity: 0.5 }]}
          >
            <LinearGradient
              colors={selectedItems.length > 0 && !isWardrobeError && wardrobeItems.length > 0 
                ? (gradientColors as [string, string]) 
                : (isDark ? ["#4b5563", "#374151"] : [colors.textMuted, colors.textSecondary])}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={[
                styles.generateButton,
                isDark && selectedItems.length > 0 && styles.generateButtonGlow,
              ]}
            >
              {isGenerating ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <>
                  <Ionicons name="sparkles" size={22} color="#FFFFFF" />
                  <Text style={styles.generateText}>Generate All Styles</Text>
                </>
              )}
            </LinearGradient>
          </TouchableOpacity>
          {isGenerating ? (
            <Text style={[styles.generatingText, { color: colors.textSecondary }]}>
              Generating 6 styles in parallel... Results appear as they complete.
            </Text>
          ) : null}
        </View>
      </ScrollView>

      <Modal
        visible={showOutfitModal}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowOutfitModal(false)}
      >
        <View style={[styles.modalOverlay, { backgroundColor: isDark ? 'rgba(0,0,0,0.9)' : 'rgba(0,0,0,0.5)' }]}>
          <View style={[
            styles.modalContent, 
            { backgroundColor: isDark ? '#0A0A0F' : colors.cardBg },
            !isDark && fullTheme.shadows.lg
          ]}>
            <View style={styles.modalHandle} />
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: colors.text }]}>Your Outfit Styles</Text>
              <TouchableOpacity 
                style={[styles.modalCloseBtn, { backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : colors.backgroundSecondary }]}
                onPress={() => { triggerHaptic('light'); setShowOutfitModal(false); }}
              >
                <Ionicons name="close" size={20} color={colors.text} />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalScroll} showsVerticalScrollIndicator={false}>
              {isGenerating && generatedOutfits.length === 0 ? (
                <View style={styles.modalLoadingContainer}>
                  <LinearGradient
                    colors={gradientColors as [string, string]}
                    style={styles.modalLoadingIcon}
                  >
                    <Ionicons name="sparkles" size={32} color="#FFFFFF" />
                  </LinearGradient>
                  <Text style={[styles.modalLoadingTitle, { color: colors.text }]}>Generating Outfit Styles</Text>
                  <Text style={[styles.modalLoadingSubtitle, { color: colors.textSecondary }]}>Finding the perfect pieces for you...</Text>
                  <View style={[styles.progressBadge, { backgroundColor: isDark ? 'rgba(168,85,247,0.15)' : colors.accentLight }]}>
                    <Text style={[styles.progressText, { color: colors.accent }]}>0 of 6 styles complete</Text>
                  </View>
                </View>
              ) : null}
              {generatedOutfits.length > 0 ? (
                <>
                  <View style={[styles.statusBadge, { backgroundColor: isDark ? 'rgba(168,85,247,0.15)' : colors.accentLight }]}>
                    <Text style={[styles.statusText, { color: colors.accent }]}>
                      {generatedOutfits.length} style{generatedOutfits.length !== 1 ? 's' : ''} generated
                      {isGenerating ? ` (${6 - generatedOutfits.length} more loading...)` : ''}
                    </Text>
                  </View>
                  
                  {generatedOutfits.map((outfit, styleIdx) => (
                    <View 
                      key={outfit.style} 
                      style={[
                        styles.accordionContainer, 
                        { backgroundColor: isDark ? 'rgba(255,255,255,0.03)' : colors.backgroundSecondary }
                      ]}
                    >
                      <TouchableOpacity
                        style={[
                          styles.accordionHeader,
                          { 
                            backgroundColor: expandedStyle === outfit.style 
                              ? (isDark ? 'rgba(168,85,247,0.12)' : colors.accentLight)
                              : (isDark ? 'rgba(255,255,255,0.05)' : colors.cardBg),
                            borderColor: expandedStyle === outfit.style 
                              ? (isDark ? 'rgba(168,85,247,0.3)' : colors.accent)
                              : (isDark ? 'rgba(255,255,255,0.08)' : colors.border),
                          },
                          !isDark && fullTheme.shadows.sm,
                        ]}
                        onPress={() => { triggerHaptic('light'); setExpandedStyle(expandedStyle === outfit.style ? null : outfit.style); }}
                      >
                        <View style={styles.accordionHeaderLeft}>
                          <View style={[
                            styles.accordionIcon,
                            { backgroundColor: expandedStyle === outfit.style ? colors.accent : (isDark ? 'rgba(255,255,255,0.08)' : colors.backgroundTertiary) }
                          ]}>
                            <Ionicons 
                              name={ALL_STYLE_ICONS[outfit.style] || "shirt"} 
                              size={18} 
                              color={expandedStyle === outfit.style ? '#FFFFFF' : colors.accent} 
                            />
                          </View>
                          <Text style={[
                            styles.accordionTitle,
                            { color: colors.text }
                          ]}>
                            {outfit.style}
                          </Text>
                        </View>
                        <View style={styles.accordionHeaderRight}>
                          {outfit.compatible ? (
                            <Ionicons name="checkmark-circle" size={18} color={colors.success} />
                          ) : (
                            <Ionicons name="alert-circle" size={18} color={colors.warning} />
                          )}
                          <Ionicons 
                            name={expandedStyle === outfit.style ? "chevron-up" : "chevron-down"} 
                            size={18} 
                            color={colors.textMuted} 
                          />
                        </View>
                      </TouchableOpacity>
                      
                      {expandedStyle === outfit.style ? (
                        <View style={[
                          styles.accordionContent,
                          { backgroundColor: isDark ? 'rgba(0,0,0,0.3)' : colors.backgroundSecondary }
                        ]}>
                          <View style={[
                            styles.compatBadge,
                            { backgroundColor: outfit.compatible ? colors.successLight : colors.warningLight }
                          ]}>
                            <Ionicons
                              name={outfit.compatible ? "checkmark-circle" : "alert-circle"}
                              size={18}
                              color={outfit.compatible ? colors.success : colors.warning}
                            />
                            <Text style={[
                              styles.compatText,
                              { color: outfit.compatible ? colors.success : colors.warning }
                            ]}>
                              {outfit.compatibilityReason}
                            </Text>
                          </View>

                          <Text style={[styles.piecesSectionTitle, { color: colors.text }]}>Your Items</Text>
                          {outfit.pieces.filter((p) => p.isUserSelected).map((piece, idx) => (
                            <View 
                              key={`user-${styleIdx}-${idx}`} 
                              style={[
                                styles.pieceCard,
                                { backgroundColor: isDark ? 'rgba(255,255,255,0.05)' : colors.cardBg },
                                !isDark && fullTheme.shadows.sm
                              ]}
                            >
                              {piece.imageUrl ? (
                                <Image source={{ uri: piece.imageUrl }} style={styles.pieceImg} />
                              ) : (
                                <View style={[styles.piecePlaceholder, { backgroundColor: isDark ? 'rgba(255,255,255,0.1)' : colors.backgroundSecondary }]}>
                                  <Ionicons name="shirt-outline" size={24} color={colors.textMuted} />
                                </View>
                              )}
                              <View style={styles.pieceInfo}>
                                <Text style={[styles.pieceName, { color: colors.text }]}>{piece.name}</Text>
                                <Text style={[styles.pieceCategory, { color: colors.textSecondary }]}>{piece.category}</Text>
                                {piece.color ? <Text style={[styles.pieceDetail, { color: colors.textMuted }]}>Color: {piece.color}</Text> : null}
                              </View>
                              <View style={[styles.yoursBadge, { backgroundColor: colors.accentLight }]}>
                                <Text style={[styles.yoursBadgeText, { color: colors.accent }]}>Yours</Text>
                              </View>
                            </View>
                          ))}

                          <Text style={[styles.piecesSectionTitle, { color: colors.text }]}>AI Suggestions</Text>
                          {outfit.pieces.filter((p) => !p.isUserSelected).map((piece, idx) => (
                            <TouchableOpacity
                              key={`ai-${styleIdx}-${idx}`}
                              style={[
                                styles.pieceCard,
                                { backgroundColor: isDark ? 'rgba(255,255,255,0.05)' : colors.cardBg },
                                !isDark && fullTheme.shadows.sm
                              ]}
                              onPress={() => piece.buyUrl ? openBuyLink(piece.buyUrl) : null}
                              disabled={!piece.buyUrl}
                            >
                              {piece.imageUrl ? (
                                <Image source={{ uri: piece.imageUrl }} style={styles.pieceImg} />
                              ) : (
                                <View style={[styles.piecePlaceholder, { backgroundColor: isDark ? 'rgba(255,255,255,0.1)' : colors.backgroundSecondary }]}>
                                  <Ionicons name="shirt-outline" size={24} color={colors.textMuted} />
                                </View>
                              )}
                              <View style={styles.pieceInfo}>
                                <Text style={[styles.pieceName, { color: colors.text }]} numberOfLines={2}>{piece.name}</Text>
                                {piece.brand ? <Text style={[styles.pieceBrand, { color: colors.accent }]}>{piece.brand}</Text> : null}
                                {piece.price ? <Text style={[styles.piecePrice, { color: colors.success }]}>{piece.price}</Text> : null}
                                {piece.category ? <Text style={[styles.pieceCategory, { color: colors.textSecondary }]}>{piece.category}</Text> : null}
                                {(piece.color || piece.material) ? (
                                  <View style={[styles.aiMeta, { borderTopColor: isDark ? 'rgba(255,255,255,0.1)' : colors.border }]}>
                                    <Text style={[styles.aiMetaLabel, { color: colors.accent }]}>AI suggested: </Text>
                                    <Text style={[styles.aiMetaValue, { color: colors.accentSecondary }]}>
                                      {[piece.color, piece.material].filter(Boolean).join(" • ")}
                                    </Text>
                                  </View>
                                ) : null}
                              </View>
                              {piece.buyUrl ? (
                                <LinearGradient
                                  colors={gradientColors as [string, string]}
                                  style={styles.shopBadge}
                                >
                                  <Ionicons name="cart-outline" size={14} color="#FFFFFF" />
                                  <Text style={styles.shopBadgeText}>Shop</Text>
                                </LinearGradient>
                              ) : null}
                            </TouchableOpacity>
                          ))}
                        </View>
                      ) : null}
                    </View>
                  ))}
                </>
              ) : null}
            </ScrollView>

            <TouchableOpacity 
              style={[styles.doneButton, { backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : colors.backgroundSecondary }]} 
              onPress={() => { triggerHaptic('light'); setShowOutfitModal(false); }}
            >
              <Text style={[styles.doneButtonText, { color: colors.text }]}>Done</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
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
    padding: 32,
  },
  errorIconGradient: {
    width: 88,
    height: 88,
    borderRadius: 28,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 28,
  },
  errorTitle: {
    fontSize: 26,
    fontWeight: "700",
    marginBottom: 12,
    letterSpacing: -0.5,
  },
  errorText: {
    fontSize: 16,
    marginBottom: 36,
    textAlign: "center",
    lineHeight: 24,
  },
  loginButtonGradient: {
    paddingHorizontal: 36,
    paddingVertical: 16,
    borderRadius: 100,
  },
  loginButtonText: {
    fontSize: 16,
    fontWeight: "700",
    color: "#FFFFFF",
  },
  heroHeader: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 24,
    paddingBottom: 20,
    gap: 16,
  },
  heroIcon: {
    width: 52,
    height: 52,
    borderRadius: 18,
    justifyContent: "center",
    alignItems: "center",
  },
  heroTextContainer: {
    flex: 1,
  },
  heroTitle: {
    fontSize: 28,
    fontWeight: "800",
    letterSpacing: -0.8,
  },
  heroSubtitle: {
    fontSize: 15,
    marginTop: 4,
  },
  scrollContent: {
    paddingTop: 8,
  },
  section: {
    marginBottom: 36,
    paddingHorizontal: 24,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1.5,
    marginBottom: 6,
    textTransform: "uppercase",
  },
  sectionTitle: {
    fontSize: 22,
    fontWeight: "700",
    marginBottom: 8,
    letterSpacing: -0.4,
  },
  sectionSubtitle: {
    fontSize: 15,
    marginBottom: 16,
    lineHeight: 22,
  },
  sectionHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 8,
  },
  countBadge: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 100,
  },
  countBadgeText: {
    fontSize: 14,
    fontWeight: "700",
  },
  chipRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
    rowGap: 12,
  },
  premiumChip: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    height: 48,
    paddingHorizontal: 16,
    borderRadius: 100,
  },
  premiumChipGlow: {
    shadowColor: '#A855F7',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 12,
    elevation: 4,
  },
  premiumChipText: {
    fontSize: 15,
    fontWeight: "600",
  },
  premiumChipTextSelected: {
    fontSize: 15,
    fontWeight: "700",
    color: "#FFFFFF",
  },
  loadingItems: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    padding: 48,
    gap: 16,
    borderRadius: 24,
  },
  loadingText: {
    fontSize: 15,
  },
  emptyState: {
    alignItems: "center",
    padding: 48,
    borderRadius: 28,
  },
  emptyIconContainer: {
    width: 72,
    height: 72,
    borderRadius: 24,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 20,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: "700",
    marginBottom: 10,
    letterSpacing: -0.3,
  },
  emptyText: {
    fontSize: 15,
    textAlign: "center",
    lineHeight: 22,
    marginBottom: 28,
  },
  emptyButton: {
    paddingHorizontal: 28,
    paddingVertical: 14,
    borderRadius: 100,
  },
  emptyButtonText: {
    fontSize: 15,
    fontWeight: "700",
    color: "#FFFFFF",
  },
  itemsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 14,
  },
  premiumItemCard: {
    width: CARD_WIDTH,
    borderRadius: 20,
    overflow: "hidden",
    borderWidth: 1.5,
  },
  premiumItemImage: {
    width: "100%",
    aspectRatio: 0.85,
  },
  premiumItemPlaceholder: {
    width: "100%",
    aspectRatio: 0.85,
    justifyContent: "center",
    alignItems: "center",
  },
  selectedCheckContainer: {
    position: "absolute",
    top: 10,
    right: 10,
  },
  selectedCheck: {
    width: 26,
    height: 26,
    borderRadius: 13,
    justifyContent: "center",
    alignItems: "center",
  },
  premiumItemInfo: {
    padding: 12,
  },
  premiumItemName: {
    fontSize: 13,
    fontWeight: "600",
    marginBottom: 3,
  },
  premiumItemCategory: {
    fontSize: 11,
    fontWeight: "500",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  selectedSection: {
    paddingHorizontal: 24,
    marginBottom: 32,
  },
  selectedTitle: {
    fontSize: 18,
    fontWeight: "700",
    marginBottom: 16,
    letterSpacing: -0.3,
  },
  selectedScroll: {
    gap: 14,
  },
  selectedItem: {
    position: "relative",
  },
  selectedImage: {
    width: 72,
    height: 72,
    borderRadius: 18,
  },
  selectedPlaceholder: {
    width: 72,
    height: 72,
    borderRadius: 18,
    justifyContent: "center",
    alignItems: "center",
  },
  removeBtn: {
    position: "absolute",
    top: -6,
    right: -6,
  },
  removeBtnGradient: {
    width: 24,
    height: 24,
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
  },
  generateSection: {
    paddingHorizontal: 24,
    marginTop: 8,
  },
  generateButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    height: 64,
    borderRadius: 100,
  },
  generateButtonGlow: {
    shadowColor: '#A855F7',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.5,
    shadowRadius: 20,
    elevation: 8,
  },
  generateText: {
    fontSize: 18,
    fontWeight: "700",
    color: "#FFFFFF",
    letterSpacing: 0.2,
  },
  generatingText: {
    fontSize: 14,
    textAlign: "center",
    marginTop: 16,
    lineHeight: 20,
  },
  modalOverlay: {
    flex: 1,
    justifyContent: "flex-end",
  },
  modalContent: {
    borderTopLeftRadius: 36,
    borderTopRightRadius: 36,
    maxHeight: "92%",
    paddingHorizontal: 24,
    paddingTop: 12,
    paddingBottom: 28,
  },
  modalHandle: {
    width: 40,
    height: 4,
    backgroundColor: "rgba(255,255,255,0.2)",
    borderRadius: 2,
    alignSelf: "center",
    marginBottom: 20,
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 24,
  },
  modalTitle: {
    fontSize: 24,
    fontWeight: "800",
    flex: 1,
    letterSpacing: -0.5,
  },
  modalCloseBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: "center",
    alignItems: "center",
  },
  modalScroll: {
    maxHeight: 520,
  },
  modalLoadingContainer: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 64,
  },
  modalLoadingIcon: {
    width: 80,
    height: 80,
    borderRadius: 28,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 28,
  },
  modalLoadingTitle: {
    fontSize: 22,
    fontWeight: "700",
    letterSpacing: -0.3,
  },
  modalLoadingSubtitle: {
    fontSize: 16,
    marginTop: 10,
  },
  progressBadge: {
    marginTop: 24,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 100,
  },
  progressText: {
    fontSize: 14,
    fontWeight: "600",
  },
  statusBadge: {
    alignSelf: "center",
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 100,
    marginBottom: 24,
  },
  statusText: {
    fontSize: 14,
    fontWeight: "600",
  },
  accordionContainer: {
    marginBottom: 16,
    borderRadius: 24,
    overflow: "hidden",
  },
  accordionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 18,
    borderWidth: 1.5,
    borderRadius: 24,
  },
  accordionHeaderLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  accordionIcon: {
    width: 40,
    height: 40,
    borderRadius: 14,
    justifyContent: "center",
    alignItems: "center",
  },
  accordionHeaderRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  accordionTitle: {
    fontSize: 17,
    fontWeight: "700",
  },
  accordionContent: {
    padding: 20,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
    marginTop: -12,
    paddingTop: 28,
  },
  compatBadge: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    padding: 16,
    borderRadius: 18,
    marginBottom: 24,
  },
  compatText: {
    flex: 1,
    fontSize: 14,
    lineHeight: 22,
    fontWeight: "500",
  },
  piecesSectionTitle: {
    fontSize: 16,
    fontWeight: "700",
    marginBottom: 16,
    marginTop: 12,
    letterSpacing: -0.2,
  },
  pieceCard: {
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
    borderRadius: 20,
    marginBottom: 12,
    gap: 14,
  },
  pieceImg: {
    width: 72,
    height: 72,
    borderRadius: 16,
  },
  piecePlaceholder: {
    width: 72,
    height: 72,
    borderRadius: 16,
    justifyContent: "center",
    alignItems: "center",
  },
  pieceInfo: {
    flex: 1,
  },
  pieceName: {
    fontSize: 15,
    fontWeight: "600",
    marginBottom: 4,
  },
  pieceBrand: {
    fontSize: 13,
    marginBottom: 3,
    fontWeight: "500",
  },
  piecePrice: {
    fontSize: 15,
    fontWeight: "700",
    marginBottom: 3,
  },
  pieceCategory: {
    fontSize: 12,
    fontWeight: "500",
  },
  pieceDetail: {
    fontSize: 12,
    marginTop: 4,
  },
  aiMeta: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
  },
  aiMetaLabel: {
    fontSize: 11,
    fontWeight: "600",
  },
  aiMetaValue: {
    fontSize: 11,
  },
  yoursBadge: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 100,
  },
  yoursBadgeText: {
    fontSize: 12,
    fontWeight: "700",
  },
  shopBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 100,
  },
  shopBadgeText: {
    fontSize: 13,
    fontWeight: "700",
    color: "#FFFFFF",
  },
  doneButton: {
    paddingVertical: 18,
    borderRadius: 100,
    alignItems: "center",
    marginTop: 20,
  },
  doneButtonText: {
    fontSize: 16,
    fontWeight: "700",
  },
});
