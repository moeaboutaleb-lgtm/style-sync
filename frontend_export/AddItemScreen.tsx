import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Alert,
  Image,
  Platform,
  Linking,
  ScrollView,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { KeyboardAwareScrollViewCompat } from "../components/KeyboardAwareScrollViewCompat";
import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import * as ImagePicker from "expo-image-picker";
import * as Haptics from "expo-haptics";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { getAuthClient } from "../lib/authClient";
import { useTheme } from "@/hooks/useTheme";

const CATEGORIES = [
  "Tops",
  "Bottoms",
  "Shoes",
  "Outerwear",
  "Accessories",
  "Dresses",
  "Activewear",
  "Formal",
];

const COLORS_LIST = [
  { name: "Black", hex: "#000000" },
  { name: "White", hex: "#FFFFFF" },
  { name: "Navy", hex: "#1E3A5F" },
  { name: "Gray", hex: "#6B7280" },
  { name: "Brown", hex: "#8B4513" },
  { name: "Beige", hex: "#D4B896" },
  { name: "Red", hex: "#DC2626" },
  { name: "Pink", hex: "#EC4899" },
  { name: "Purple", hex: "#A855F7" },
  { name: "Blue", hex: "#3B82F6" },
  { name: "Green", hex: "#10B981" },
  { name: "Yellow", hex: "#FBBF24" },
  { name: "Orange", hex: "#F97316" },
];

const triggerHaptic = (style: Haptics.ImpactFeedbackStyle = Haptics.ImpactFeedbackStyle.Light) => {
  if (Platform.OS !== "web") {
    Haptics.impactAsync(style);
  }
};

const triggerSelectionHaptic = () => {
  if (Platform.OS !== "web") {
    Haptics.selectionAsync();
  }
};

export default function AddItemScreen() {
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const client = getAuthClient();
  const { fullTheme, isDark } = useTheme();

  const colors = {
    background: fullTheme.colors.backgroundRoot,
    text: fullTheme.colors.text,
    textSecondary: fullTheme.colors.textSecondary,
    textMuted: fullTheme.colors.textMuted,
    accent: fullTheme.colors.accent,
    accentSecondary: fullTheme.colors.accentSecondary,
    cardBg: fullTheme.colors.surfaceCard,
    cardBorder: isDark ? fullTheme.colors.border : 'transparent',
    inputBg: isDark ? 'rgba(255,255,255,0.05)' : fullTheme.colors.surfaceCard,
    inputBorder: isDark ? 'rgba(255,255,255,0.1)' : fullTheme.colors.border,
    placeholder: fullTheme.colors.textMuted,
  };
  const gradientColors: [string, string] = isDark ? ['#A855F7', '#EC4899'] : [fullTheme.colors.accent, fullTheme.colors.accentSecondary];
  const cardShadow = isDark ? {} : fullTheme.shadows.md;

  const [cameraPermission, requestCameraPermission] = ImagePicker.useCameraPermissions();
  const [mediaPermission, requestMediaPermission] = ImagePicker.useMediaLibraryPermissions();

  const [imageUri, setImageUri] = useState<string | null>(null);
  const [imageBase64, setImageBase64] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [selectedColor, setSelectedColor] = useState<string | null>(null);
  const [brand, setBrand] = useState("");
  const [material, setMaterial] = useState("");
  const [notes, setNotes] = useState("");
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isRemovingBackground, setIsRemovingBackground] = useState(false);
  const [focusedInput, setFocusedInput] = useState<string | null>(null);

  const analyzeImage = async () => {
    triggerHaptic(Haptics.ImpactFeedbackStyle.Medium);
    if (!imageBase64) {
      Alert.alert("No Image", "Please add a photo first to analyze.");
      return;
    }

    setIsAnalyzing(true);
    try {
      const response = await client.post("/api/analyze-clothing", {
        image: imageBase64,
      });

      const analysis = response.data;

      if (analysis.name) setName(analysis.name);
      if (analysis.category && CATEGORIES.includes(analysis.category)) {
        setSelectedCategory(analysis.category);
      }
      if (analysis.color) {
        const matchedColor = COLORS_LIST.find(
          (c) => c.name.toLowerCase() === analysis.color.toLowerCase()
        );
        if (matchedColor) setSelectedColor(matchedColor.name);
      }
      if (analysis.brand) setBrand(analysis.brand);
      if (analysis.materials && analysis.materials.length > 0) {
        setMaterial(analysis.materials.join(", "));
      }

      triggerHaptic(Haptics.ImpactFeedbackStyle.Heavy);
      Alert.alert(
        "Analysis Complete",
        "AI has detected the clothing details and filled in the form for you. You can adjust any fields if needed."
      );
    } catch (error: any) {
      console.error("Error analyzing image:", error);
      Alert.alert(
        "Analysis Failed",
        error?.response?.data?.error || "Could not analyze the image. Please fill in the details manually."
      );
    } finally {
      setIsAnalyzing(false);
    }
  };

  const removeBackground = async () => {
    triggerHaptic(Haptics.ImpactFeedbackStyle.Medium);
    if (!imageBase64) {
      Alert.alert("No Image", "Please add a photo first to remove background.");
      return;
    }

    setIsRemovingBackground(true);
    try {
      const response = await client.post("/api/remove-background", {
        image: imageBase64,
      });

      const processedImage = response.data.image;
      
      setImageUri(processedImage);
      setImageBase64(processedImage);

      triggerHaptic(Haptics.ImpactFeedbackStyle.Heavy);
      Alert.alert(
        "Background Removed",
        "The background has been removed from your clothing photo."
      );
    } catch (error: any) {
      console.error("Error removing background:", error);
      Alert.alert(
        "Background Removal Failed",
        error?.response?.data?.error || "Could not remove the background. Please try again or use the original image."
      );
    } finally {
      setIsRemovingBackground(false);
    }
  };

  const addItemMutation = useMutation({
    mutationFn: async (itemData: {
      name: string;
      category: string;
      source: string;
      imageUrl?: string | null;
      color?: string | null;
      materials?: string[];
      tags?: string[];
    }) => {
      const response = await client.post("/api/wardrobe", itemData);
      return response.data;
    },
    onSuccess: () => {
      triggerHaptic(Haptics.ImpactFeedbackStyle.Heavy);
      queryClient.invalidateQueries({ queryKey: ["/api/wardrobe"] });
      navigation.goBack();
    },
    onError: (error: any) => {
      Alert.alert(
        "Error",
        error?.response?.data?.error || "Failed to add item. Please try again."
      );
    },
  });

  const openSettingsHandler = async () => {
    triggerHaptic();
    if (Platform.OS !== "web") {
      try {
        await Linking.openSettings();
      } catch (error) {
        Alert.alert(
          "Settings Unavailable",
          "Please open your device settings manually to grant permission."
        );
      }
    }
  };

  const pickImage = async (useCamera: boolean) => {
    triggerHaptic(Haptics.ImpactFeedbackStyle.Medium);
    try {
      let result;

      if (useCamera) {
        if (Platform.OS === "web") {
          Alert.alert(
            "Camera Not Available",
            "Run in Expo Go to use the camera feature."
          );
          return;
        }

        if (!cameraPermission?.granted) {
          const permissionResult = await requestCameraPermission();
          if (!permissionResult.granted) {
            if (!permissionResult.canAskAgain) {
              Alert.alert(
                "Camera Permission Required",
                "Camera permission is needed to take photos. Please enable it in Settings.",
                [
                  { text: "Cancel", style: "cancel" },
                  { text: "Open Settings", onPress: openSettingsHandler },
                ]
              );
            }
            return;
          }
        }

        result = await ImagePicker.launchCameraAsync({
          mediaTypes: ["images"],
          allowsEditing: true,
          aspect: [3, 4],
          quality: 0.8,
          base64: true,
        });
      } else {
        if (!mediaPermission?.granted) {
          const permissionResult = await requestMediaPermission();
          if (!permissionResult.granted) {
            if (!permissionResult.canAskAgain && Platform.OS !== "web") {
              Alert.alert(
                "Photo Library Permission Required",
                "Photo library access is needed to select images. Please enable it in Settings.",
                [
                  { text: "Cancel", style: "cancel" },
                  { text: "Open Settings", onPress: openSettingsHandler },
                ]
              );
            }
            return;
          }
        }

        result = await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ["images"],
          allowsEditing: true,
          aspect: [3, 4],
          quality: 0.8,
          base64: true,
        });
      }

      if (!result.canceled && result.assets[0]) {
        const asset = result.assets[0];
        setImageUri(asset.uri);
        if (asset.base64) {
          const mimeType = asset.uri.includes(".png") ? "image/png" : "image/jpeg";
          setImageBase64(`data:${mimeType};base64,${asset.base64}`);
        }
        triggerHaptic(Haptics.ImpactFeedbackStyle.Light);
      }
    } catch (error) {
      console.error("Error picking image:", error);
      Alert.alert("Error", "Failed to pick image. Please try again.");
    }
  };

  const handleCategorySelect = (cat: string) => {
    triggerSelectionHaptic();
    setSelectedCategory(cat);
  };

  const handleColorSelect = (colorName: string) => {
    triggerSelectionHaptic();
    setSelectedColor(selectedColor === colorName ? null : colorName);
  };

  const handleRemoveImage = () => {
    triggerHaptic();
    setImageUri(null);
    setImageBase64(null);
  };

  const handleBack = () => {
    triggerHaptic();
    navigation.goBack();
  };

  const handleSave = async () => {
    triggerHaptic(Haptics.ImpactFeedbackStyle.Medium);
    if (!name.trim()) {
      Alert.alert("Missing Name", "Please enter a name for this item.");
      return;
    }
    if (!selectedCategory) {
      Alert.alert("Missing Category", "Please select a category.");
      return;
    }

    const materials: string[] = [];
    if (material.trim()) {
      materials.push(...material.split(",").map((m) => m.trim()).filter(Boolean));
    }

    const tags: string[] = [];
    if (brand.trim()) tags.push(brand.trim());
    if (notes.trim()) tags.push(notes.trim());

    const itemData = {
      name: name.trim(),
      category: selectedCategory,
      source: "manual",
      imageUrl: imageBase64 || null,
      color: selectedColor || null,
      materials,
      tags,
    };

    addItemMutation.mutate(itemData);
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top, backgroundColor: colors.background }]}>
      <View style={[styles.header, { borderBottomColor: colors.inputBorder }]}>
        <TouchableOpacity
          style={[styles.backButton, { backgroundColor: isDark ? 'rgba(255,255,255,0.1)' : colors.cardBg }, !isDark && cardShadow]}
          onPress={handleBack}
        >
          <Ionicons name="chevron-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.text }]}>Add Item</Text>
        <View style={styles.headerRight} />
      </View>

      <KeyboardAwareScrollViewCompat
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        <View style={styles.imageSection}>
          {imageUri ? (
            <View style={[styles.imagePreviewContainer, !isDark && cardShadow]}>
              <Image source={{ uri: imageUri }} style={styles.imagePreview} />
              <TouchableOpacity
                style={styles.removeImageButton}
                onPress={handleRemoveImage}
              >
                <Ionicons name="close-circle" size={32} color="#fff" />
              </TouchableOpacity>
              <View style={styles.imageActionButtons}>
                <TouchableOpacity
                  style={[styles.analyzeButton, { backgroundColor: isDark ? 'rgba(168, 85, 247, 0.9)' : colors.accent }]}
                  onPress={analyzeImage}
                  disabled={isAnalyzing || isRemovingBackground}
                >
                  {isAnalyzing ? (
                    <ActivityIndicator size="small" color="#fff" />
                  ) : (
                    <>
                      <Ionicons name="sparkles" size={18} color="#fff" />
                      <Text style={styles.analyzeButtonText}>Analyze</Text>
                    </>
                  )}
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.removeBackgroundButton, { backgroundColor: isDark ? 'rgba(236, 72, 153, 0.9)' : colors.accentSecondary }]}
                  onPress={removeBackground}
                  disabled={isRemovingBackground || isAnalyzing}
                >
                  {isRemovingBackground ? (
                    <ActivityIndicator size="small" color="#fff" />
                  ) : (
                    <>
                      <Ionicons name="cut-outline" size={18} color="#fff" />
                      <Text style={styles.analyzeButtonText}>Remove BG</Text>
                    </>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          ) : (
            <View style={[
              styles.imagePlaceholder, 
              { 
                backgroundColor: colors.inputBg,
                borderColor: colors.inputBorder,
              },
              !isDark && cardShadow
            ]}>
              <Ionicons name="image-outline" size={56} color={colors.textMuted} />
              <Text style={[styles.imagePlaceholderText, { color: colors.textSecondary }]}>
                Add a photo of your item
              </Text>
              <View style={styles.imageButtons}>
                <LinearGradient
                  colors={gradientColors}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={styles.imageButtonGradient}
                >
                  <TouchableOpacity
                    style={styles.imageButtonInner}
                    onPress={() => pickImage(true)}
                  >
                    <Ionicons name="camera" size={22} color="#fff" />
                    <Text style={styles.imageButtonText}>Camera</Text>
                  </TouchableOpacity>
                </LinearGradient>
                <LinearGradient
                  colors={gradientColors}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={styles.imageButtonGradient}
                >
                  <TouchableOpacity
                    style={styles.imageButtonInner}
                    onPress={() => pickImage(false)}
                  >
                    <Ionicons name="images" size={22} color="#fff" />
                    <Text style={styles.imageButtonText}>Gallery</Text>
                  </TouchableOpacity>
                </LinearGradient>
              </View>
            </View>
          )}
        </View>

        <View style={styles.formSection}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Details</Text>

          <View style={styles.inputGroup}>
            <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>Name *</Text>
            <TextInput
              style={[
                styles.textInput,
                { 
                  backgroundColor: colors.inputBg,
                  borderColor: focusedInput === 'name' ? colors.accent : colors.inputBorder,
                  borderWidth: focusedInput === 'name' ? 2 : 1,
                  color: colors.text,
                },
                !isDark && cardShadow
              ]}
              placeholder="e.g., Blue Denim Jacket"
              placeholderTextColor={colors.placeholder}
              value={name}
              onChangeText={setName}
              onFocus={() => setFocusedInput('name')}
              onBlur={() => setFocusedInput(null)}
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>Category *</Text>
            <View style={styles.categoryGrid}>
              {CATEGORIES.map((cat) => (
                <TouchableOpacity
                  key={cat}
                  onPress={() => handleCategorySelect(cat)}
                  activeOpacity={0.7}
                >
                  {selectedCategory === cat ? (
                    <LinearGradient
                      colors={gradientColors}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 0 }}
                      style={styles.categoryChipActive}
                    >
                      <Text style={styles.categoryChipTextActive}>{cat}</Text>
                    </LinearGradient>
                  ) : (
                    <View style={[
                      styles.categoryChip,
                      { 
                        backgroundColor: colors.inputBg,
                        borderColor: colors.inputBorder,
                      }
                    ]}>
                      <Text style={[styles.categoryChipText, { color: colors.textSecondary }]}>{cat}</Text>
                    </View>
                  )}
                </TouchableOpacity>
              ))}
            </View>
          </View>

          <View style={styles.inputGroup}>
            <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>Color</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.colorScroll}
            >
              {COLORS_LIST.map((color) => (
                <TouchableOpacity
                  key={color.name}
                  style={[
                    styles.colorChip,
                    { 
                      backgroundColor: color.hex,
                      borderColor: isDark ? 'rgba(255,255,255,0.2)' : fullTheme.colors.border,
                    },
                    selectedColor === color.name && { 
                      borderColor: colors.accent, 
                      borderWidth: 3,
                      transform: [{ scale: 1.1 }],
                    },
                  ]}
                  onPress={() => handleColorSelect(color.name)}
                  activeOpacity={0.7}
                >
                  {selectedColor === color.name && (
                    <Ionicons
                      name="checkmark"
                      size={20}
                      color={color.hex === "#FFFFFF" ? "#000" : "#fff"}
                    />
                  )}
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>

          <View style={styles.inputGroup}>
            <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>Brand</Text>
            <TextInput
              style={[
                styles.textInput,
                { 
                  backgroundColor: colors.inputBg,
                  borderColor: focusedInput === 'brand' ? colors.accent : colors.inputBorder,
                  borderWidth: focusedInput === 'brand' ? 2 : 1,
                  color: colors.text,
                },
                !isDark && cardShadow
              ]}
              placeholder="e.g., Nike, Zara, H&M"
              placeholderTextColor={colors.placeholder}
              value={brand}
              onChangeText={setBrand}
              onFocus={() => setFocusedInput('brand')}
              onBlur={() => setFocusedInput(null)}
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>Material</Text>
            <TextInput
              style={[
                styles.textInput,
                { 
                  backgroundColor: colors.inputBg,
                  borderColor: focusedInput === 'material' ? colors.accent : colors.inputBorder,
                  borderWidth: focusedInput === 'material' ? 2 : 1,
                  color: colors.text,
                },
                !isDark && cardShadow
              ]}
              placeholder="e.g., Cotton, Polyester, Wool"
              placeholderTextColor={colors.placeholder}
              value={material}
              onChangeText={setMaterial}
              onFocus={() => setFocusedInput('material')}
              onBlur={() => setFocusedInput(null)}
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>Notes</Text>
            <TextInput
              style={[
                styles.textInput,
                styles.textArea,
                { 
                  backgroundColor: colors.inputBg,
                  borderColor: focusedInput === 'notes' ? colors.accent : colors.inputBorder,
                  borderWidth: focusedInput === 'notes' ? 2 : 1,
                  color: colors.text,
                },
                !isDark && cardShadow
              ]}
              placeholder="Any additional notes about this item..."
              placeholderTextColor={colors.placeholder}
              value={notes}
              onChangeText={setNotes}
              multiline
              numberOfLines={3}
              onFocus={() => setFocusedInput('notes')}
              onBlur={() => setFocusedInput(null)}
            />
          </View>

          <View style={styles.submitSection}>
            <LinearGradient
              colors={gradientColors}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={[
                styles.submitButtonGradient,
                (!name.trim() || !selectedCategory) && styles.submitButtonDisabled,
              ]}
            >
              <TouchableOpacity
                style={styles.submitButtonInner}
                onPress={handleSave}
                disabled={addItemMutation.isPending || !name.trim() || !selectedCategory}
                activeOpacity={0.8}
              >
                {addItemMutation.isPending ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <>
                    <Ionicons name="add-circle" size={22} color="#fff" />
                    <Text style={styles.submitButtonText}>Add to Wardrobe</Text>
                  </>
                )}
              </TouchableOpacity>
            </LinearGradient>
          </View>
        </View>
      </KeyboardAwareScrollViewCompat>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 24,
    paddingVertical: 16,
    borderBottomWidth: 1,
  },
  backButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: "center",
    alignItems: "center",
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: "700",
    letterSpacing: -0.2,
  },
  headerRight: {
    width: 44,
  },
  scrollContent: {
    paddingBottom: 60,
  },
  imageSection: {
    paddingHorizontal: 24,
    paddingTop: 32,
    marginBottom: 40,
  },
  imagePlaceholder: {
    height: 200,
    borderRadius: 28,
    borderWidth: 2,
    borderStyle: "dashed",
    justifyContent: "center",
    alignItems: "center",
  },
  imagePlaceholderText: {
    fontSize: 15,
    marginTop: 16,
    marginBottom: 24,
    fontWeight: "500",
  },
  imageButtons: {
    flexDirection: "row",
    gap: 16,
  },
  imageButtonGradient: {
    borderRadius: 28,
  },
  imageButtonInner: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 24,
    paddingVertical: 14,
    gap: 10,
  },
  imageButtonText: {
    color: "#fff",
    fontWeight: "600",
    fontSize: 17,
  },
  imagePreviewContainer: {
    height: 320,
    borderRadius: 28,
    overflow: "hidden",
    position: "relative",
  },
  imagePreview: {
    width: "100%",
    height: "100%",
  },
  removeImageButton: {
    position: "absolute",
    top: 16,
    right: 16,
    backgroundColor: "rgba(0,0,0,0.5)",
    borderRadius: 16,
  },
  imageActionButtons: {
    position: "absolute",
    bottom: 16,
    left: 16,
    right: 16,
    flexDirection: "row",
    gap: 12,
  },
  analyzeButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 14,
    borderRadius: 16,
    gap: 8,
  },
  removeBackgroundButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 14,
    borderRadius: 16,
    gap: 8,
  },
  analyzeButtonText: {
    color: "#fff",
    fontWeight: "600",
    fontSize: 15,
  },
  formSection: {
    paddingHorizontal: 24,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "700",
    marginBottom: 24,
    letterSpacing: -0.2,
  },
  inputGroup: {
    marginBottom: 32,
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: "600",
    marginBottom: 12,
    letterSpacing: 0.1,
  },
  textInput: {
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: 20,
    paddingVertical: 18,
    fontSize: 17,
    height: 60,
  },
  textArea: {
    minHeight: 100,
    height: "auto",
    textAlignVertical: "top",
    paddingTop: 18,
  },
  categoryGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
  },
  categoryChip: {
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 20,
    borderWidth: 1,
  },
  categoryChipActive: {
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 20,
  },
  categoryChipText: {
    fontSize: 14,
    fontWeight: "500",
  },
  categoryChipTextActive: {
    color: "#fff",
    fontSize: 14,
    fontWeight: "600",
  },
  colorScroll: {
    gap: 12,
    paddingVertical: 4,
  },
  colorChip: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 2,
    justifyContent: "center",
    alignItems: "center",
  },
  submitSection: {
    marginTop: 8,
    marginBottom: 20,
  },
  submitButtonGradient: {
    borderRadius: 28,
  },
  submitButtonDisabled: {
    opacity: 0.5,
  },
  submitButtonInner: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    height: 60,
    gap: 10,
  },
  submitButtonText: {
    color: "#fff",
    fontWeight: "600",
    fontSize: 17,
    letterSpacing: 0.3,
  },
});
