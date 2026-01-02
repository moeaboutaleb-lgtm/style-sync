import React, { useEffect, useState, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Image,
  ActivityIndicator,
  Alert,
  Modal,
  Linking,
  Dimensions,
  Platform,
} from "react-native";
import { useNavigation } from "@react-navigation/native";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Ionicons } from "@expo/vector-icons";
import { getAuthClient, checkAuthStatus } from "../lib/authClient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "@/hooks/useTheme";
import { THEMES, TYPOGRAPHY, SPACING } from "@/constants/theme";
import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import { PremiumAvatar } from "@/components/premium";

const { width } = Dimensions.get("window");
const CARD_WIDTH = (width - 48 - 24) / 3;

type StyleType = "Streetwear" | "Sporty" | "Minimal" | "Casual" | "Smart Casual" | "Formal";
const STYLE_OPTIONS: StyleType[] = ["Streetwear", "Sporty", "Minimal", "Casual", "Smart Casual", "Formal"];

const StudioChip = ({ label, selected, onPress, theme }: any) => (
  <TouchableOpacity
    onPress={() => {
      if (Platform.OS !== "web") Haptics.selectionAsync();
      onPress();
    }}
    style={[
      styles.chip,
      { 
        borderColor: theme.colors.border,
        backgroundColor: selected ? theme.colors.text : "transparent"
      }
    ]}
  >
    <Text style={[
      styles.chipText,
      { color: selected ? theme.colors.textInverse : theme.colors.textSecondary }
    ]}>
      {label}
    </Text>
  </TouchableOpacity>
);

const SelectionCard = ({ item, selected, onPress, theme }: any) => (
  <TouchableOpacity 
    onPress={() => {
      if (Platform.OS !== "web") Haptics.selectionAsync();
      onPress();
    }}
    style={[
      styles.itemCard,
      { 
        borderColor: selected ? theme.colors.text : theme.colors.border,
        backgroundColor: theme.colors.surfaceCard
      }
    ]}
  >
    {item.imageUrl ? (
      <Image source={{ uri: item.imageUrl }} style={styles.itemImage} resizeMode="cover" />
    ) : (
      <View style={styles.itemPlaceholder}>
        <Ionicons name="shirt-outline" size={20} color={theme.colors.textSecondary} />
      </View>
    )}
    {selected && (
      <View style={[styles.checkBadge, { backgroundColor: theme.colors.text }]}>
        <Ionicons name="checkmark" size={12} color={theme.colors.textInverse} />
      </View>
    )}
  </TouchableOpacity>
);

export default function GenerateScreen() {
  const insets = useSafeAreaInsets();
  const client = getAuthClient();
  const queryClient = useQueryClient();
  const { isDark } = useTheme();
  const theme = isDark ? THEMES.midnight : THEMES.quietLuxury;

  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [selectedGender, setSelectedGender] = useState<"male" | "female">("female");
  const [selectedItems, setSelectedItems] = useState<string[]>([]);
  const [desiredLayerCount, setDesiredLayerCount] = useState<number | null>(null);
  
  const [generatedOutfits, setGeneratedOutfits] = useState<any[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [refreshingStyles, setRefreshingStyles] = useState<Set<string>>(new Set());
  const [viewMode, setViewMode] = useState<'editorial' | 'avatar'>('editorial');
  
  const [showResultsModal, setShowResultsModal] = useState(false);
  const [selectedOutfitDetail, setSelectedOutfitDetail] = useState<any | null>(null);

  useEffect(() => { checkAuthStatus().then(setIsAuthenticated); }, []);
  
  const { data: wardrobeItems = [], isLoading: isLoadingWardrobe } = useQuery({
    queryKey: ["/api/wardrobe"],
    queryFn: async () => (await client.get("/api/wardrobe")).data,
    enabled: isAuthenticated,
  });

  const toggleItemSelection = useCallback((itemId: string) => {
    setSelectedItems((prev) => {
      if (prev.includes(itemId)) return prev.filter((id) => id !== itemId);
      if (prev.length >= 20) {
        Alert.alert("Studio Limit", "Maximum 20 items allowed for curation.");
        return prev;
      }
      return [...prev, itemId];
    });
  }, []);

  const saveOutfitMutation = useMutation({
    mutationFn: async (outfit: any) => {
      const userSelectedPieces = (outfit.pieces || []).filter((p: any) => p.isUserSelected);
      const aiSuggested = (outfit.pieces || []).filter((p: any) => !p.isUserSelected);
      
      const selectedItemIds = userSelectedPieces
        .map((p: any) => p.id)
        .filter((id: any) => id);
      
      const aiSuggestedPieces = aiSuggested.map((p: any) => ({
        name: p.name,
        category: p.category,
        color: p.color,
        material: p.material,
        brand: p.brand,
        imageUrl: p.imageUrl,
        buyUrl: p.buyUrl,
        style: p.style,
      }));
      
      return (await client.post("/api/outfits", {
        outfitName: `${outfit.style} Edit`,
        selectedItemIds,
        aiSuggestedPieces,
        style: outfit.style,
        date: new Date().toISOString()
      })).data;
    },
    onSuccess: () => {
      if (Platform.OS !== "web") Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      queryClient.invalidateQueries({ queryKey: ["/api/outfits"] });
      Alert.alert("Saved", "This look has been added to your archive.");
      setSelectedOutfitDetail(null);
    },
    onError: (error: any) => {
      const message = error?.response?.data?.error || "Could not save outfit.";
      Alert.alert("Error", message);
    }
  });

  const generateStyleOutfit = async (style: StyleType) => {
    const itemsToSend = selectedItems.map((id) => {
      const item = wardrobeItems.find((w: any) => w.id === id);
      return item ? { ...item, isSelected: true } : null;
    }).filter(Boolean);

    try {
      const response = await client.post("/api/outfits/generate", {
        selectedItems: itemsToSend,
        style,
        gender: selectedGender,
        desiredLayerCount
      });
      return { style, ...response.data };
    } catch (e) {
      console.log(e);
      return null;
    }
  };

  const handleRefreshStyle = async (style: StyleType) => {
    if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    
    setRefreshingStyles(prev => new Set(prev).add(style));
    
    const itemsToSend = selectedItems.map((id) => {
      const item = wardrobeItems.find((w: any) => w.id === id);
      return item ? { ...item, isSelected: true } : null;
    }).filter(Boolean);

    // Find the current outfit for this style
    const currentOutfit = generatedOutfits.find(o => o.style === style);

    try {
      const response = await client.post("/api/outfits/refresh", {
        selectedItems: itemsToSend,
        style,
        gender: selectedGender,
        desiredLayerCount,
        previousOutfit: currentOutfit ? {
          name: currentOutfit.outfitName || `${style} Edit`,
          pieces: currentOutfit.pieces || [],
          remainingOutfits: currentOutfit.remainingOutfits || [] // NEW: Include remaining outfits
        } : undefined
      });
      
      const refreshedOutfit = { style, ...response.data };
      
      // Update the specific style in generatedOutfits
      setGeneratedOutfits(prev => {
        const updated = prev.map(outfit => 
          outfit.style === style ? refreshedOutfit : outfit
        );
        // If style doesn't exist yet, add it
        if (!updated.find(o => o.style === style)) {
          updated.push(refreshedOutfit);
        }
        return updated;
      });
      
      // If this is the currently viewed outfit, update it
      if (selectedOutfitDetail?.style === style) {
        setSelectedOutfitDetail(refreshedOutfit);
      }
      
      if (Platform.OS !== "web") Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (e) {
      console.error("Error refreshing outfit:", e);
      Alert.alert("Refresh Failed", "Could not refresh this outfit. Please try again.");
    } finally {
      setRefreshingStyles(prev => {
        const next = new Set(prev);
        next.delete(style);
        return next;
      });
    }
  };

  const handleGenerate = async () => {
    if (selectedItems.length === 0) return Alert.alert("Select Items", "Please select at least 1 item.");
    
    if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setIsGenerating(true);
    setGeneratedOutfits([]);
    setSelectedOutfitDetail(null);
    setShowResultsModal(true);

    const promises = STYLE_OPTIONS.map(async (style) => {
      const result = await generateStyleOutfit(style);
      if (result) setGeneratedOutfits(prev => [...prev, result]);
    });

    await Promise.all(promises);
    setIsGenerating(false);
    if (Platform.OS !== "web") Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  };

  const openBuyLink = (url: string) => Linking.openURL(url);

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.backgroundRoot, paddingTop: insets.top }]}>
      
      <View style={styles.header}>
        <Text style={[styles.headerTitle, { color: theme.colors.text }]}>THE STUDIO</Text>
        <Text style={[styles.headerSubtitle, { color: theme.colors.textSecondary }]}>
          CURATE YOUR LOOK
        </Text>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        
        <View style={styles.section}>
          <Text style={[styles.label, { color: theme.colors.textSecondary }]}>01 / PREFERENCES</Text>
          <View style={styles.row}>
            <StudioChip label="WOMEN'S" selected={selectedGender === "female"} onPress={() => setSelectedGender("female")} theme={theme} />
            <StudioChip label="MEN'S" selected={selectedGender === "male"} onPress={() => setSelectedGender("male")} theme={theme} />
          </View>
          <View style={[styles.row, { marginTop: 12 }]}>
            <StudioChip label="AUTO LAYERS" selected={desiredLayerCount === null} onPress={() => setDesiredLayerCount(null)} theme={theme} />
            {[1, 2, 3].map(n => (
              <StudioChip key={n} label={`${n} LAYER`} selected={desiredLayerCount === n} onPress={() => setDesiredLayerCount(n)} theme={theme} />
            ))}
          </View>
        </View>

        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={[styles.label, { color: theme.colors.textSecondary }]}>02 / SELECT ITEMS</Text>
            <Text style={[styles.count, { color: theme.colors.text }]}>{selectedItems.length} / 20</Text>
          </View>
          
          {isLoadingWardrobe ? (
            <ActivityIndicator color={theme.colors.text} />
          ) : (
            <View style={styles.grid}>
              {wardrobeItems.map((item: any) => (
                <SelectionCard 
                  key={item.id} 
                  item={item} 
                  selected={selectedItems.includes(item.id)} 
                  onPress={() => toggleItemSelection(item.id)} 
                  theme={theme}
                />
              ))}
            </View>
          )}
        </View>
      </ScrollView>

      <View style={[styles.footer, { 
        backgroundColor: theme.colors.backgroundRoot, 
        borderTopColor: theme.colors.border,
        paddingBottom: insets.bottom + 80 
      }]}>
        <TouchableOpacity 
          style={[
            styles.generateButton, 
            { backgroundColor: selectedItems.length > 0 ? theme.colors.text : theme.colors.border }
          ]}
          onPress={handleGenerate}
          disabled={selectedItems.length === 0}
        >
          {isGenerating ? (
            <ActivityIndicator color={theme.colors.textInverse} />
          ) : (
             <Text style={[styles.generateText, { color: theme.colors.textInverse }]}>
              START CURATION
            </Text>
          )}
        </TouchableOpacity>
      </View>

      <Modal visible={showResultsModal} animationType="slide" presentationStyle="pageSheet">
        <View style={[styles.modalContainer, { backgroundColor: theme.colors.backgroundRoot }]}>
          
          {selectedOutfitDetail ? (
            <View style={styles.detailWrapper}>
               <View style={styles.detailHeader}>
                  <TouchableOpacity onPress={() => setSelectedOutfitDetail(null)} style={styles.roundBtn}>
                    <Ionicons name="arrow-back" size={24} color={theme.colors.text} />
                  </TouchableOpacity>
                  <Text style={[styles.detailTitle, { color: theme.colors.text }]}>
                    {selectedOutfitDetail.style.toUpperCase()}
                  </Text>
                  
                  {/* View Toggle */}
                  <View style={[styles.viewToggle, { backgroundColor: isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.03)' }]}>
                    <TouchableOpacity 
                      onPress={() => {
                        if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                        setViewMode('editorial');
                      }}
                      style={[styles.toggleBtn, viewMode === 'editorial' && { backgroundColor: theme.colors.text }]}
                    >
                      <Ionicons name="images-outline" size={14} color={viewMode === 'editorial' ? theme.colors.textInverse : theme.colors.text} />
                    </TouchableOpacity>
                    <TouchableOpacity 
                      onPress={() => {
                        if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                        setViewMode('avatar');
                      }}
                      style={[styles.toggleBtn, viewMode === 'avatar' && { backgroundColor: theme.colors.text }]}
                    >
                      <Ionicons name="person-outline" size={14} color={viewMode === 'avatar' ? theme.colors.textInverse : theme.colors.text} />
                    </TouchableOpacity>
                  </View>

                  <TouchableOpacity
                    style={styles.roundBtn}
                    onPress={() => handleRefreshStyle(selectedOutfitDetail.style)}
                    disabled={refreshingStyles.has(selectedOutfitDetail.style)}
                    activeOpacity={0.6}
                  >
                    {refreshingStyles.has(selectedOutfitDetail.style) ? (
                      <ActivityIndicator size="small" color={theme.colors.text} />
                    ) : (
                      <Ionicons name="sync-outline" size={20} color={theme.colors.text} />
                    )}
                  </TouchableOpacity>
                </View>

                <ScrollView contentContainerStyle={styles.detailScroll}>
                  <Text style={[styles.stylistNote, { color: theme.colors.textSecondary }]}>
                    "{selectedOutfitDetail.compatibilityReason}"
                  </Text>

                  {viewMode === 'editorial' ? (
                    <ScrollView 
                      horizontal 
                      showsHorizontalScrollIndicator={false} 
                      contentContainerStyle={styles.cardsRow}
                      decelerationRate="fast"
                      snapToInterval={width * 0.7 + 16}
                    >
                      {selectedOutfitDetail.pieces.map((piece: any, idx: number) => (
                        <View key={idx} style={[styles.detailCard, { backgroundColor: theme.colors.surfaceCard, width: width * 0.7 }]}>
                          <View style={styles.detailImageContainer}>
                            {piece.imageUrl ? (
                              <Image source={{ uri: piece.imageUrl }} style={styles.detailImage} resizeMode="contain" />
                            ) : (
                              <Ionicons name="shirt-outline" size={60} color={theme.colors.textSecondary} />
                            )}
                            
                            {(piece.color || piece.material) && (
                              <View style={styles.aiBadgeContainer}>
                                <LinearGradient
                                  colors={isDark ? ['#333', '#111'] : ['#f0f0f0', '#fff']}
                                  style={styles.aiBadge}
                                >
                                  <Ionicons name="sparkles-sharp" size={10} color={theme.colors.accentSecondary} />
                                  <Text style={[styles.aiBadgeText, { color: theme.colors.text }]}>
                                    {[piece.color, piece.material].filter(Boolean).join(" • ")}
                                  </Text>
                                </LinearGradient>
                              </View>
                            )}
                          </View>

                          <View style={styles.detailMeta}>
                            <Text style={[styles.detailName, { color: theme.colors.text }]}>{piece.name}</Text>
                            <View style={styles.detailRow}>
                              <Text style={[styles.detailBrand, { color: theme.colors.textSecondary }]}>
                                {piece.brand || (piece.isUserSelected ? "FROM WARDROBE" : "AI SUGGESTION")}
                              </Text>
                              {!piece.isUserSelected && piece.buyUrl && (
                                <TouchableOpacity onPress={() => openBuyLink(piece.buyUrl)}>
                                  <Text style={[styles.shopLink, { color: theme.colors.text }]}>SHOP ITEM</Text>
                                </TouchableOpacity>
                              )}
                            </View>
                          </View>
                        </View>
                      ))}
                    </ScrollView>
                  ) : (
                    <View style={styles.avatarViewContainer}>
                      <PremiumAvatar 
                        gender={selectedGender}
                        pieces={selectedOutfitDetail.pieces}
                      />
                      <View style={styles.avatarHint}>
                        <Ionicons name="information-circle-outline" size={14} color={theme.colors.textSecondary} />
                        <Text style={[styles.avatarHintText, { color: theme.colors.textSecondary }]}>
                          SILHOUETTE VISUALIZATION BASED ON AI SPECS
                        </Text>
                      </View>
                    </View>
                  )}
                </ScrollView>

                <View style={[styles.detailFooter, { paddingBottom: 40 }]}>
                  <TouchableOpacity 
                    style={[styles.saveButton, { backgroundColor: theme.colors.text }]}
                    onPress={() => saveOutfitMutation.mutate(selectedOutfitDetail)}
                    disabled={saveOutfitMutation.isPending}
                  >
                    {saveOutfitMutation.isPending ? (
                       <ActivityIndicator color={theme.colors.textInverse} />
                    ) : (
                       <Text style={[styles.saveButtonText, { color: theme.colors.textInverse }]}>SAVE OUTFIT</Text>
                    )}
                  </TouchableOpacity>
                </View>
            </View>
          ) : (
            <>
              <View style={styles.modalHeader}>
                <Text style={[styles.modalTitle, { color: theme.colors.text }]}>THE EDIT</Text>
                <TouchableOpacity onPress={() => setShowResultsModal(false)}>
                  <Ionicons name="close" size={24} color={theme.colors.text} />
                </TouchableOpacity>
              </View>

              {isGenerating && generatedOutfits.length === 0 ? (
                <View style={styles.loadingContainer}>
                  <ActivityIndicator size="large" color={theme.colors.text} />
                  <Text style={[styles.loadingText, { color: theme.colors.textSecondary }]}>
                    Analyzing silhouettes...
                  </Text>
                </View>
              ) : (
                <ScrollView contentContainerStyle={styles.resultsScroll}>
                  {generatedOutfits.map((outfit, index) => {
                    const isRefreshing = refreshingStyles.has(outfit.style);
                    return (
                      <View 
                        key={index} 
                        style={[styles.resultCard, { borderColor: theme.colors.border, backgroundColor: theme.colors.surfaceCard }]}
                      >
                        <View style={styles.resultCardHeader}>
                          <Text style={[styles.resultStyle, { color: theme.colors.text }]}>{outfit.style.toUpperCase()}</Text>
                          <View style={styles.resultCardHeaderRight}>
                            <TouchableOpacity
                              style={[styles.refreshButton, { borderColor: theme.colors.border }]}
                              onPress={(e) => {
                                e.stopPropagation();
                                handleRefreshStyle(outfit.style);
                              }}
                              disabled={isRefreshing}
                              activeOpacity={0.6}
                            >
                              {isRefreshing ? (
                                <ActivityIndicator size="small" color={theme.colors.textSecondary} />
                              ) : (
                                <Ionicons name="sync-outline" size={16} color={theme.colors.textSecondary} />
                              )}
                            </TouchableOpacity>
                            <TouchableOpacity 
                              onPress={() => setSelectedOutfitDetail(outfit)}
                              activeOpacity={0.7}
                            >
                              <Ionicons name="chevron-forward" size={16} color={theme.colors.textSecondary} />
                            </TouchableOpacity>
                          </View>
                        </View>
                        
                        <TouchableOpacity 
                          style={styles.resultCardContent}
                          onPress={() => setSelectedOutfitDetail(outfit)}
                          activeOpacity={0.7}
                        >
                      
                      <View style={styles.miniPreviewRow}>
                        {outfit.pieces.slice(0, 4).map((p: any, i: number) => (
                          <View key={i} style={[styles.miniPreviewImg, { backgroundColor: theme.colors.border }]}>
                             {p.imageUrl && <Image source={{ uri: p.imageUrl }} style={{ width: '100%', height: '100%' }} />}
                          </View>
                        ))}
                        {outfit.pieces.length > 4 && (
                          <View style={[styles.miniPreviewImg, { backgroundColor: theme.colors.border, justifyContent: 'center', alignItems: 'center' }]}>
                            <Text style={{ fontSize: 10, color: theme.colors.text }}>+{outfit.pieces.length - 4}</Text>
                          </View>
                        )}
                      </View>

                          <Text style={[styles.compatibilityText, { color: outfit.compatible ? theme.colors.success : theme.colors.error }]}>
                            {outfit.compatible ? "High Compatibility" : "Review Needed"}
                          </Text>
                        </TouchableOpacity>
                      </View>
                    );
                  })}
                  {isGenerating && (
                    <View style={styles.inlineLoading}>
                      <ActivityIndicator size="small" color={theme.colors.text} />
                      <Text style={[styles.inlineLoadingText, { color: theme.colors.textSecondary }]}>
                        Loading more styles...
                      </Text>
                    </View>
                  )}
                  <View style={{ height: 50 }} />
                </ScrollView>
              )}
            </>
          )}
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { padding: SPACING.l, paddingBottom: SPACING.m },
  headerTitle: { fontFamily: TYPOGRAPHY.serif, fontSize: 32, letterSpacing: 2 },
  headerSubtitle: { fontSize: 10, letterSpacing: 2, marginTop: 4 },
  
  scrollContent: { padding: SPACING.l },
  section: { marginBottom: SPACING.xl },
  sectionHeader: { flexDirection: "row", justifyContent: "space-between", marginBottom: SPACING.m },
  label: { fontSize: 11, letterSpacing: 1.5, fontWeight: "600", marginBottom: 12 },
  count: { fontSize: 12, fontFamily: TYPOGRAPHY.serif },
  
  row: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { borderWidth: 1, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 2 },
  chipText: { fontSize: 11, letterSpacing: 1, fontWeight: "600" },

  grid: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  itemCard: { width: CARD_WIDTH, height: 100, borderWidth: 1, justifyContent: "center", alignItems: "center" },
  itemImage: { width: "100%", height: "100%" },
  itemPlaceholder: { flex: 1, justifyContent: "center", alignItems: "center" },
  checkBadge: { position: "absolute", top: 4, right: 4, width: 16, height: 16, borderRadius: 8, justifyContent: "center", alignItems: "center" },

  footer: { padding: SPACING.l, borderTopWidth: 1, position: "absolute", bottom: 0, width: "100%" },
  generateButton: { height: 56, justifyContent: "center", alignItems: "center", borderRadius: 2 },
  generateText: { fontSize: 14, letterSpacing: 2, fontWeight: "700" },

  modalContainer: { flex: 1, paddingTop: 20 },
  
  modalHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", padding: SPACING.l, borderBottomWidth: 1, borderBottomColor: "#eee" },
  modalTitle: { fontFamily: TYPOGRAPHY.serif, fontSize: 20, letterSpacing: 2 },
  
  loadingContainer: { flex: 1, justifyContent: "center", alignItems: "center" },
  loadingText: { marginTop: 16, letterSpacing: 1 },

  resultsScroll: { padding: SPACING.l },
  resultCard: { borderWidth: 1, padding: SPACING.m, marginBottom: SPACING.m, borderRadius: 4 },
  resultCardContent: { flex: 1 },
  resultCardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  resultCardHeaderRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  resultStyle: { fontSize: 16, fontFamily: TYPOGRAPHY.serif, letterSpacing: 1 },
  miniPreviewRow: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  miniPreviewImg: { width: 40, height: 40, borderRadius: 2, overflow: 'hidden' },
  compatibilityText: { fontSize: 10, fontWeight: '700', textTransform: 'uppercase' },
  refreshButton: { 
    width: 32, 
    height: 32, 
    borderRadius: 16, 
    borderWidth: 1, 
    justifyContent: 'center', 
    alignItems: 'center',
    backgroundColor: 'transparent'
  },
  
  inlineLoading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 20 },
  inlineLoadingText: { fontSize: 12, letterSpacing: 1 },

  detailWrapper: { flex: 1 },
  detailHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: SPACING.l, paddingVertical: SPACING.m },
  roundBtn: { width: 40, height: 40, borderRadius: 20, justifyContent: 'center', alignItems: 'center' },
  detailTitle: { fontSize: 18, fontFamily: TYPOGRAPHY.serif, letterSpacing: 1 },
  detailScroll: { paddingBottom: 100 },
  stylistNote: { paddingHorizontal: SPACING.l, marginBottom: SPACING.xl, fontSize: 14, lineHeight: 22, fontStyle: 'italic', textAlign: 'center' },
  
  cardsRow: { paddingHorizontal: SPACING.l, gap: 16 },
  detailCard: { height: 450, borderRadius: 4, overflow: 'hidden' },
  detailImageContainer: { flex: 1, position: 'relative', justifyContent: 'center', alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.02)' },
  detailImage: { width: '80%', height: '80%' },
  
  aiBadgeContainer: { position: 'absolute', bottom: 12, left: 12 },
  aiBadge: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 4 },
  aiBadgeText: { fontSize: 10, fontWeight: '600', letterSpacing: 0.5, textTransform: 'uppercase' },

  detailMeta: { padding: SPACING.m, borderTopWidth: 1, borderTopColor: 'rgba(0,0,0,0.05)' },
  detailName: { fontSize: 16, fontFamily: TYPOGRAPHY.serif, marginBottom: 4 },
  detailRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  detailBrand: { fontSize: 10, letterSpacing: 1 },
  shopLink: { fontSize: 10, fontWeight: '700', textDecorationLine: 'underline' },

  detailFooter: { position: 'absolute', bottom: 0, width: '100%', paddingHorizontal: SPACING.l, paddingTop: SPACING.m },
  saveButton: { height: 56, justifyContent: 'center', alignItems: 'center', borderRadius: 2 },
  saveButtonText: { fontSize: 14, fontWeight: '700', letterSpacing: 2 },
  
  // View Toggle Styles
  viewToggle: {
    flexDirection: 'row',
    borderRadius: 20,
    padding: 2,
    gap: 2,
  },
  toggleBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  
  // Avatar View Styles
  avatarViewContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarHint: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: SPACING.m,
    opacity: 0.6,
  },
  avatarHintText: {
    fontSize: 9,
    letterSpacing: 1,
    fontWeight: '600',
  },
});
