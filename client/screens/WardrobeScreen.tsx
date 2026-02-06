import React, { useEffect, useState, useMemo } from "react";
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  Image,
  TouchableOpacity,
  SafeAreaView,
  Dimensions,
  Platform,
  Modal,
  Linking,
  Alert,
} from "react-native";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { getAuthClient, checkAuthStatus } from "../lib/authClient";
import { useNavigation } from "@react-navigation/native";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "@/hooks/useTheme";
import * as Haptics from "expo-haptics";

const { width: SCREEN_WIDTH } = Dimensions.get("window");
const ITEM_WIDTH = (SCREEN_WIDTH - 48 - 16) / 2; 

const CATEGORIES = ["All", "Tops", "Bottoms", "Shoes", "Outerwear", "Accessories"];

export default function WardrobeScreen() {
  const navigation = useNavigation<any>();
  const queryClient = useQueryClient();
  const { fullTheme, isDark } = useTheme();
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [activeCategory, setActiveCategory] = useState("All");
  const [selectedOutfit, setSelectedOutfit] = useState<any | null>(null);
  const [selectedItem, setSelectedItem] = useState<any | null>(null);
  
  const client = getAuthClient();

  const colors = {
    background: fullTheme.colors.backgroundRoot,
    text: fullTheme.colors.text,
    textSecondary: fullTheme.colors.textSecondary,
    textMuted: fullTheme.colors.textMuted,
    accent: fullTheme.colors.accent,
    cardBg: fullTheme.colors.surfaceCard,
    cardBorder: isDark ? fullTheme.colors.border : 'transparent',
  };

  const cardShadow = isDark ? {} : fullTheme.shadows.md;

  useEffect(() => {
    checkAuthStatus().then(setIsAuthenticated);
  }, []);

  const deleteItemMutation = useMutation({
    mutationFn: async (itemId: string) => {
      await client.delete(`/api/wardrobe/${itemId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/wardrobe"] });
      setSelectedItem(null);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    },
    onError: () => {
      Alert.alert("Error", "Failed to delete item.");
    }
  });

  const handleDeleteItem = () => {
    if (!selectedItem) return;
    Alert.alert(
      "Delete Item",
      "Are you sure you want to remove this item from your wardrobe?",
      [
        { text: "Cancel", style: "cancel" },
        { 
          text: "Delete", 
          style: "destructive", 
          onPress: () => deleteItemMutation.mutate(selectedItem.id) 
        }
      ]
    );
  };

  const { data: items = [] } = useQuery({
    queryKey: ["/api/wardrobe"],
    queryFn: async () => {
      // #region agent log
      fetch('http://127.0.0.1:7242/ingest/f184a689-4533-426d-9e44-f9d9f816a66b',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'WardrobeScreen.tsx:52',message:'Fetching wardrobe',data:{isAuthenticated},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'C'})}).catch(()=>{});
      // #endregion
      const result = (await client.get("/api/wardrobe")).data;
      // #region agent log
      fetch('http://127.0.0.1:7242/ingest/f184a689-4533-426d-9e44-f9d9f816a66b',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'WardrobeScreen.tsx:55',message:'Wardrobe received',data:{itemCount:result?.length||0,itemIds:result?.map((i:any)=>i.id)||[]},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'C'})}).catch(()=>{});
      // #endregion
      return result;
    },
    enabled: isAuthenticated,
  });

  const { data: outfits = [] } = useQuery({
    queryKey: ["/api/outfits"],
    queryFn: async () => {
      // #region agent log
      fetch('http://127.0.0.1:7242/ingest/f184a689-4533-426d-9e44-f9d9f816a66b',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'WardrobeScreen.tsx:58',message:'Fetching outfits',data:{isAuthenticated},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'C'})}).catch(()=>{});
      // #endregion
      const result = (await client.get("/api/outfits")).data;
      // #region agent log
      fetch('http://127.0.0.1:7242/ingest/f184a689-4533-426d-9e44-f9d9f816a66b',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'WardrobeScreen.tsx:61',message:'Outfits received',data:{outfitCount:result?.length||0,outfitIds:result?.map((o:any)=>o.id)||[]},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'C'})}).catch(()=>{});
      // #endregion
      return result;
    },
    enabled: isAuthenticated,
  });

  const outfitsWithItems = useMemo(() => {
    return outfits.map((outfit: any) => {
      const wardrobeItems = (outfit.selectedItemIds || [])
        .map((id: string) => {
          const item = items.find((i: any) => i.id === id);
          return item ? { ...item, isUserSelected: true } : null;
        })
        .filter(Boolean);
      
      const aiItems = (outfit.aiSuggestedPieces || []).map((piece: any) => ({
        ...piece,
        isUserSelected: false,
      }));
      
      return {
        ...outfit,
        displayItems: [...wardrobeItems, ...aiItems],
      };
    });
  }, [outfits, items]);

  const filteredItems = useMemo(() => {
    if (activeCategory === "All") return items;
    return items.filter((item: any) =>
      item.category?.toLowerCase().includes(activeCategory.toLowerCase())
    );
  }, [items, activeCategory]);

  const handleHaptic = () => {
    if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  const openBuyLink = (url: string) => {
    if (url) Linking.openURL(url);
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
      
      <View style={[styles.header, { paddingHorizontal: 24 }]}>
        <View>
          <Text style={[styles.headerTitle, { color: colors.text }]}>THE ARCHIVE</Text>
          <Text style={[styles.headerSubtitle, { color: colors.textSecondary }]}>
            {items.length} Items / {outfits.length} Looks
          </Text>
        </View>
        <TouchableOpacity style={[styles.addButton, { backgroundColor: colors.cardBg, borderColor: colors.cardBorder, borderWidth: 1 }]} onPress={() => navigation.navigate("AddItem")}>
          <Ionicons name="add" size={24} color={colors.text} />
        </TouchableOpacity>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        
        <View style={styles.section}>
          <View style={[styles.sectionHeader, { paddingHorizontal: 24 }]}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Saved Looks</Text>
            <TouchableOpacity onPress={() => navigation.navigate("Generate")}> 
              <Text style={[styles.sectionLink, { color: colors.accent }]}>+ Create</Text>
            </TouchableOpacity>
          </View>

          {outfitsWithItems.length > 0 ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 24, gap: 16 }}>
              {outfitsWithItems.map((outfit: any, idx: number) => (
                <TouchableOpacity 
                  key={outfit.id || idx} 
                  style={[styles.outfitCard, { backgroundColor: colors.cardBg, borderColor: colors.cardBorder, borderWidth: isDark ? 1 : 0 }, !isDark && cardShadow]}
                  activeOpacity={0.9}
                  onPress={() => {
                    handleHaptic();
                    setSelectedOutfit(outfit);
                  }}
                >
                  <View style={styles.outfitPreviewGrid}>
                    {(outfit.displayItems || []).slice(0, 4).map((item: any, i: number) => (
                      <View key={i} style={[styles.miniItem, { backgroundColor: isDark ? 'rgba(255,255,255,0.05)' : '#f5f5f5' }]}>
                        {item.imageUrl ? (
                          <Image source={{ uri: item.imageUrl }} style={styles.miniImage} resizeMode="cover" />
                        ) : (
                          <Ionicons name="shirt-outline" size={16} color={colors.textMuted} />
                        )}
                      </View>
                    ))}
                  </View>
                  
                  <View style={styles.outfitMeta}>
                    <Text style={[styles.outfitName, { color: colors.text }]} numberOfLines={1}>
                      {outfit.outfitName || "Untitled Look"}
                    </Text>
                    <Text style={[styles.outfitDate, { color: colors.textMuted }]}>
                      {outfit.style} / {outfit.displayItems?.length || 0} items
                    </Text>
                  </View>
                </TouchableOpacity>
              ))}
            </ScrollView>
          ) : (
            <View style={[styles.emptyState, { marginHorizontal: 24, backgroundColor: colors.cardBg, borderColor: colors.cardBorder, borderWidth: 1 }]}>
              <Ionicons name="images-outline" size={32} color={colors.textMuted} />
              <Text style={[styles.emptyText, { color: colors.textSecondary }]}>No saved outfits yet.</Text>
            </View>
          )}
        </View>

        <View style={styles.section}>
          <View style={[styles.sectionHeader, { paddingHorizontal: 24 }]}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Wardrobe</Text>
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 24, gap: 10, marginBottom: 20 }}>
            {CATEGORIES.map((cat) => {
              const isActive = activeCategory === cat;
              return (
                <TouchableOpacity
                  key={cat}
                  onPress={() => { handleHaptic(); setActiveCategory(cat); }}
                  style={[
                    styles.catChip,
                    isActive ? { backgroundColor: colors.text } : { borderWidth: 1, borderColor: colors.cardBorder }
                  ]}
                >
                  <Text style={[styles.catText, { color: isActive ? (isDark ? '#000' : '#fff') : colors.textSecondary }]}>
                    {cat}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          <View style={styles.gridContainer}>
            {filteredItems.length > 0 ? (
              <View style={styles.grid}>
                {filteredItems.map((item: any) => (
                  <TouchableOpacity 
                    key={item.id}
                    style={[styles.itemCard, { backgroundColor: colors.cardBg, borderColor: colors.cardBorder, borderWidth: isDark ? 1 : 0 }, !isDark && cardShadow]}
                    onPress={() => {
                      handleHaptic();
                      setSelectedItem(item);
                    }}
                  >
                    <View style={[styles.imageContainer, { backgroundColor: isDark ? 'rgba(255,255,255,0.05)' : '#f8f8f8' }]}>
                      {item.imageUrl ? (
                        <Image source={{ uri: item.imageUrl }} style={styles.itemImage} resizeMode="cover" />
                      ) : (
                        <Ionicons name="shirt-outline" size={32} color={colors.textMuted} />
                      )}
                    </View>
                    <View style={styles.itemMeta}>
                      <Text style={[styles.itemName, { color: colors.text }]} numberOfLines={1}>{item.name}</Text>
                      <Text style={[styles.itemSub, { color: colors.textMuted }]}>{item.brand || item.category}</Text>
                    </View>
                  </TouchableOpacity>
                ))}
              </View>
            ) : (
              <View style={styles.emptyWardrobe}>
                <Ionicons name="shirt-outline" size={48} color={colors.textMuted} />
                <Text style={[styles.emptyTitle, { color: colors.text }]}>Empty Category</Text>
                <Text style={[styles.emptyText, { color: colors.textSecondary }]}>Add items to populate this section.</Text>
              </View>
            )}
          </View>
        </View>

      </ScrollView>

      <Modal visible={!!selectedOutfit} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setSelectedOutfit(null)}>
        {selectedOutfit && (
          <View style={[styles.modalContainer, { backgroundColor: colors.background }]}>
            
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: colors.text }]}>THE EDIT</Text>
              <TouchableOpacity onPress={() => setSelectedOutfit(null)} style={styles.closeButton}>
                <Ionicons name="close" size={24} color={colors.text} />
              </TouchableOpacity>
            </View>

            <ScrollView contentContainerStyle={styles.modalScroll}>
              
              <View style={styles.detailHeader}>
                <Text style={[styles.detailName, { color: colors.text }]}>{selectedOutfit.outfitName || "Untitled Look"}</Text>
                <Text style={[styles.detailStyle, { color: colors.textSecondary }]}>{selectedOutfit.style} / {selectedOutfit.displayItems?.length || 0} Items</Text>
              </View>

              <ScrollView 
                horizontal 
                showsHorizontalScrollIndicator={false} 
                contentContainerStyle={styles.cardsRow}
                decelerationRate="fast"
                snapToInterval={SCREEN_WIDTH * 0.7 + 16}
              >
                {(selectedOutfit.displayItems || []).map((piece: any, idx: number) => (
                  <View key={idx} style={[styles.detailCard, { backgroundColor: colors.cardBg, width: SCREEN_WIDTH * 0.75 }]}>
                    <View style={styles.detailImageContainer}>
                      {piece.imageUrl ? (
                        <Image source={{ uri: piece.imageUrl }} style={styles.detailImage} resizeMode="contain" />
                      ) : (
                        <Ionicons name="shirt-outline" size={60} color={colors.textSecondary} />
                      )}
                      
                      {(piece.color || piece.material) && (
                        <View style={styles.aiBadgeContainer}>
                          <View style={[styles.aiBadge, { backgroundColor: isDark ? '#333' : '#fff' }]}>
                            <Ionicons name="sparkles-sharp" size={10} color={colors.accent} />
                            <Text style={[styles.aiBadgeText, { color: colors.text }]}>
                              {[piece.color, piece.material].filter(Boolean).join(" / ")}
                            </Text>
                          </View>
                        </View>
                      )}
                    </View>

                    <View style={[styles.detailMeta, { borderTopColor: isDark ? 'rgba(255,255,255,0.1)' : '#f0f0f0' }]}>
                      <Text style={[styles.pieceName, { color: colors.text }]}>{piece.name}</Text>
                      <View style={styles.pieceRow}>
                        <Text style={[styles.pieceSub, { color: colors.textSecondary }]}>
                          {piece.brand || (piece.isUserSelected ? "From Wardrobe" : "AI Suggestion")}
                        </Text>
                        {!piece.isUserSelected && piece.buyUrl && (
                          <TouchableOpacity onPress={() => openBuyLink(piece.buyUrl)}>
                            <Text style={[styles.shopLink, { color: colors.text }]}>SHOP ITEM</Text>
                          </TouchableOpacity>
                        )}
                      </View>
                    </View>
                  </View>
                ))}
              </ScrollView>

            </ScrollView>
          </View>
        )}
      </Modal>

      <Modal visible={!!selectedItem} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setSelectedItem(null)}>
        {selectedItem && (
          <View style={[styles.modalContainer, { backgroundColor: colors.background }]}>
            
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: colors.text }]}>ITEM DETAILS</Text>
              <TouchableOpacity onPress={() => setSelectedItem(null)} style={styles.closeButton}>
                <Ionicons name="close" size={24} color={colors.text} />
              </TouchableOpacity>
            </View>

            <ScrollView contentContainerStyle={styles.modalScroll}>
              
              <View style={styles.detailImageContainerLarge}>
                {selectedItem.imageUrl ? (
                  <Image source={{ uri: selectedItem.imageUrl }} style={styles.detailImageLarge} resizeMode="contain" />
                ) : (
                  <Ionicons name="shirt-outline" size={80} color={colors.textSecondary} />
                )}
              </View>

              <View style={styles.detailContent}>
                <View style={styles.detailHeaderRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.detailBrand, { color: colors.accent }]}>{selectedItem.brand || "NO BRAND"}</Text>
                    <Text style={[styles.detailItemName, { color: colors.text }]}>{selectedItem.name}</Text>
                  </View>
                  <View style={[styles.categoryChip, { borderColor: colors.cardBorder, borderWidth: 1 }]}>
                    <Text style={[styles.categoryChipText, { color: colors.text }]}>{selectedItem.category}</Text>
                  </View>
                </View>

                <View style={[styles.divider, { backgroundColor: colors.cardBorder }]} />

                <View style={styles.attributesGrid}>
                  <View style={styles.attributeCol}>
                    <Text style={[styles.attributeLabel, { color: colors.textSecondary }]}>COLOR</Text>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 }}>
                      {selectedItem.color && (
                        <View style={{ width: 16, height: 16, borderRadius: 8, backgroundColor: selectedItem.color.toLowerCase(), borderWidth: 1, borderColor: colors.cardBorder }} />
                      )}
                      <Text style={[styles.attributeValue, { color: colors.text }]}>{selectedItem.color || "N/A"}</Text>
                    </View>
                  </View>
                  <View style={styles.attributeCol}>
                    <Text style={[styles.attributeLabel, { color: colors.textSecondary }]}>MATERIAL</Text>
                    <Text style={[styles.attributeValue, { color: colors.text, marginTop: 4 }]}>
                      {selectedItem.materials && selectedItem.materials.length > 0 
                        ? selectedItem.materials.join(", ") 
                        : "N/A"}
                    </Text>
                  </View>
                </View>

                {selectedItem.tags && selectedItem.tags.length > 0 && (
                  <View style={styles.tagsSection}>
                    <Text style={[styles.attributeLabel, { color: colors.textSecondary, marginBottom: 8 }]}>TAGS</Text>
                    <View style={styles.tagsWrap}>
                      {selectedItem.tags.map((tag: string, idx: number) => (
                        <View key={idx} style={[styles.tagChip, { backgroundColor: colors.cardBg, borderColor: colors.cardBorder, borderWidth: 1 }]}>
                          <Text style={[styles.tagText, { color: colors.textSecondary }]}>#{tag}</Text>
                        </View>
                      ))}
                    </View>
                  </View>
                )}

                {selectedItem.notes && (
                  <View style={[styles.notesBox, { backgroundColor: colors.cardBg }]}>
                    <Text style={[styles.attributeLabel, { color: colors.textSecondary, marginBottom: 4 }]}>NOTES</Text>
                    <Text style={[styles.notesText, { color: colors.text }]}>{selectedItem.notes}</Text>
                  </View>
                )}

                <TouchableOpacity 
                  style={[styles.deleteButton, { borderColor: '#ef4444', borderWidth: 1 }]} 
                  onPress={handleDeleteItem}
                >
                  <Ionicons name="trash-outline" size={20} color="#ef4444" />
                  <Text style={[styles.deleteButtonText, { color: '#ef4444' }]}>Delete Item</Text>
                </TouchableOpacity>

              </View>

            </ScrollView>
          </View>
        )}
      </Modal>

    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scrollContent: { paddingBottom: 100 },
  
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 20,
    paddingBottom: 20,
  },
  headerTitle: {
    fontFamily: Platform.OS === 'ios' ? 'Didot' : 'serif',
    fontSize: 28,
    letterSpacing: 1,
    fontWeight: "700",
  },
  headerSubtitle: { fontSize: 12, marginTop: 4, letterSpacing: 0.5 },
  addButton: { width: 44, height: 44, borderRadius: 22, justifyContent: 'center', alignItems: 'center' },

  section: { marginBottom: 32 },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  sectionTitle: { fontSize: 18, fontWeight: "600", letterSpacing: 0.5 },
  sectionLink: { fontSize: 14, fontWeight: "600" },

  outfitCard: { width: 200, borderRadius: 16, padding: 12, overflow: 'hidden' },
  outfitPreviewGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  miniItem: { width: (200 - 24 - 8) / 2, height: 80, borderRadius: 8, overflow: 'hidden', justifyContent: 'center', alignItems: 'center' },
  miniImage: { width: '100%', height: '100%' },
  outfitMeta: { paddingTop: 4 },
  outfitName: { fontSize: 14, fontWeight: "600", marginBottom: 2 },
  outfitDate: { fontSize: 11 },

  emptyState: { padding: 24, borderRadius: 16, alignItems: 'center', justifyContent: 'center', gap: 8 },
  emptyText: { fontSize: 13 },
  emptyWardrobe: { padding: 40, alignItems: 'center', width: '100%' },
  emptyTitle: { fontSize: 16, fontWeight: "600", marginTop: 12, marginBottom: 4 },

  catChip: { paddingHorizontal: 20, paddingVertical: 10, borderRadius: 100 },
  catText: { fontSize: 13, fontWeight: "600", letterSpacing: 0.5 },

  gridContainer: { paddingHorizontal: 24 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 16 },
  itemCard: { width: ITEM_WIDTH, borderRadius: 12, overflow: 'hidden', marginBottom: 8 },
  imageContainer: { height: 180, width: '100%', justifyContent: 'center', alignItems: 'center' },
  itemImage: { width: '100%', height: '100%' },
  itemMeta: { padding: 10 },
  itemName: { fontSize: 13, fontWeight: "600", marginBottom: 2 },
  itemSub: { fontSize: 11 },

  modalContainer: { flex: 1, paddingTop: 20 },
  modalHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", padding: 24, borderBottomWidth: 1, borderBottomColor: "#eee" },
  modalTitle: { fontFamily: Platform.OS === 'ios' ? 'Didot' : 'serif', fontSize: 20, letterSpacing: 2 },
  closeButton: { padding: 4 },
  modalScroll: { paddingBottom: 100 },
  
  detailHeader: { paddingHorizontal: 24, marginBottom: 32, marginTop: 16 },
  detailName: { fontSize: 28, fontFamily: Platform.OS === 'ios' ? 'Didot' : 'serif', marginBottom: 8 },
  detailStyle: { fontSize: 14, letterSpacing: 1, textTransform: 'uppercase' },

  cardsRow: { paddingHorizontal: 24, gap: 16 },
  detailCard: { height: 450, borderRadius: 4, overflow: 'hidden' },
  detailImageContainer: { flex: 1, position: 'relative', justifyContent: 'center', alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.02)' },
  detailImage: { width: '80%', height: '80%' },
  
  aiBadgeContainer: { position: 'absolute', bottom: 12, left: 12 },
  aiBadge: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 4 },
  aiBadgeText: { fontSize: 10, fontWeight: '600', letterSpacing: 0.5, textTransform: 'uppercase' },

  detailMeta: { padding: 16, borderTopWidth: 1 },
  pieceName: { fontSize: 16, fontFamily: Platform.OS === 'ios' ? 'Didot' : 'serif', marginBottom: 4 },
  pieceRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  pieceSub: { fontSize: 10, letterSpacing: 1, textTransform: 'uppercase' },
  shopLink: { fontSize: 10, fontWeight: '700', textDecorationLine: 'underline' },
  
  // New Styles for Item Detail Modal
  detailImageContainerLarge: {
    width: '100%',
    height: 350,
    backgroundColor: 'rgba(0,0,0,0.02)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  detailImageLarge: {
    width: '100%',
    height: '100%',
  },
  detailContent: {
    padding: 24,
  },
  detailHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 20,
  },
  detailBrand: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1,
    marginBottom: 4,
    textTransform: 'uppercase',
  },
  detailItemName: {
    fontSize: 24,
    fontFamily: Platform.OS === 'ios' ? 'Didot' : 'serif',
    lineHeight: 30,
  },
  categoryChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 100,
  },
  categoryChipText: {
    fontSize: 10,
    fontWeight: '600',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  divider: {
    height: 1,
    width: '100%',
    marginBottom: 24,
  },
  attributesGrid: {
    flexDirection: 'row',
    marginBottom: 24,
  },
  attributeCol: {
    flex: 1,
  },
  attributeLabel: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  attributeValue: {
    fontSize: 16,
    fontWeight: '400',
  },
  tagsSection: {
    marginBottom: 24,
  },
  tagsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  tagChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
  },
  tagText: {
    fontSize: 12,
  },
  notesBox: {
    padding: 16,
    borderRadius: 8,
    marginBottom: 32,
  },
  notesText: {
    fontSize: 14,
    lineHeight: 20,
  },
  deleteButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
    borderRadius: 12,
    gap: 8,
    marginTop: 20,
  },
  deleteButtonText: {
    fontSize: 14,
    fontWeight: '600',
  },
});
