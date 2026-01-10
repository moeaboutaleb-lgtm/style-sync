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
  ScrollView,
  Platform,
  Linking,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { KeyboardAwareScrollViewCompat } from "../components/KeyboardAwareScrollViewCompat";
import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import * as ImagePicker from "expo-image-picker";
import * as Haptics from "expo-haptics";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { getAuthClient } from "../lib/authClient";
import { useTheme } from "@/hooks/useTheme";
import { THEMES, TYPOGRAPHY, SPACING } from "@/constants/theme";

const CATEGORIES = ["Tops", "Bottoms", "Shoes", "Outerwear", "Accessories", "Dresses", "Activewear", "Formal"];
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

export default function AddItemScreen() {
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const client = getAuthClient();
  const { isDark } = useTheme();
  const theme = isDark ? THEMES.midnight : THEMES.quietLuxury;

  const [cameraPermission, requestCameraPermission] = ImagePicker.useCameraPermissions();
  const [mediaPermission, requestMediaPermission] = ImagePicker.useMediaLibraryPermissions();

  const [imageUri, setImageUri] = useState<string | null>(null);
  const [imageBase64, setImageBase64] = useState<string | null>(null);
  
  const [name, setName] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [colorInput, setColorInput] = useState("");
  const [brand, setBrand] = useState("");
  const [notes, setNotes] = useState("");

  const [materials, setMaterials] = useState<string[]>([]);
  const [currentMaterial, setCurrentMaterial] = useState("");
  const [aiTags, setAiTags] = useState<string[]>([]);

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isRemovingBackground, setIsRemovingBackground] = useState(false);

  const openSettingsHandler = async () => {
    try { await Linking.openSettings(); } catch (e) { Alert.alert("Error", "Could not open settings"); }
  };

  const pickImage = async (useCamera: boolean) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    try {
      if (useCamera) {
        if ((Platform.OS as string) === "web") {
          Alert.alert("Not Available", "Camera is not available on web. Please use Expo Go on your device.");
          return;
        }
        if (!cameraPermission?.granted) {
          const result = await requestCameraPermission();
          if (!result.granted) {
            if (!result.canAskAgain && (Platform.OS as string) !== "web") {
              Alert.alert("Permission Required", "Camera access is needed.", [
                { text: "Cancel", style: "cancel" },
                { text: "Settings", onPress: openSettingsHandler }
              ]);
            }
            return;
          }
        }
        const result = await ImagePicker.launchCameraAsync({
          mediaTypes: ["images"],
          allowsEditing: true,
          aspect: [3, 4],
          quality: 0.8,
          base64: true,
        });
        if (!result.canceled && result.assets[0]) processImageResult(result.assets[0]);
      } else {
        if (!mediaPermission?.granted) {
          const result = await requestMediaPermission();
          if (!result.granted) {
            if (!result.canAskAgain && (Platform.OS as string) !== "web") {
              Alert.alert("Permission Required", "Library access is needed.", [
                { text: "Cancel", style: "cancel" },
                { text: "Settings", onPress: openSettingsHandler }
              ]);
            }
            return;
          }
        }
        const result = await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ["images"],
          allowsEditing: true,
          aspect: [3, 4],
          quality: 0.8,
          base64: true,
        });
        if (!result.canceled && result.assets[0]) processImageResult(result.assets[0]);
      }
    } catch (error) {
      console.error(error);
      Alert.alert("Error", "Failed to load image");
    }
  };

  const processImageResult = (asset: ImagePicker.ImagePickerAsset) => {
    setImageUri(asset.uri);
    if (asset.base64) {
      const mimeType = asset.uri.includes(".png") ? "image/png" : "image/jpeg";
      setImageBase64(`data:${mimeType};base64,${asset.base64}`);
    }
  };

  const addMaterial = () => {
    if (currentMaterial.trim().length > 0) {
      if (!materials.includes(currentMaterial.trim())) {
        setMaterials([...materials, currentMaterial.trim()]);
      }
      setCurrentMaterial("");
    }
  };

  const removeMaterial = (index: number) => {
    setMaterials(materials.filter((_, i) => i !== index));
  };

  const analyzeImage = async () => {
    if (!imageBase64) return Alert.alert("No Image", "Take a photo first.");
    setIsAnalyzing(true);
    try {
      const response = await client.post("/api/analyze-clothing", { image: imageBase64 });
      const analysis = response.data;
      
      if (analysis.name) setName(analysis.name);
      if (analysis.category && CATEGORIES.includes(analysis.category)) setSelectedCategory(analysis.category);
      if (analysis.brand) setBrand(analysis.brand);
      if (analysis.color) setColorInput(analysis.color);

      if (analysis.materials && Array.isArray(analysis.materials)) {
        setMaterials(analysis.materials);
      } else if (typeof analysis.materials === 'string') {
        setMaterials(analysis.materials.split(',').map((m: string) => m.trim()).filter(Boolean));
      }

      // Extract AI-generated tags
      if (analysis.tags && Array.isArray(analysis.tags)) {
        setAiTags(analysis.tags);
      }

      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (error) {
      Alert.alert("Analysis Failed", "Could not analyze the image.");
    } finally {
      setIsAnalyzing(false);
    }
  };

  const removeBackground = async () => {
    if (!imageBase64) return Alert.alert("No Image", "Take a photo first.");
    setIsRemovingBackground(true);
    try {
      const response = await client.post("/api/remove-background", { image: imageBase64 });
      const processedImage = response.data.image;
      setImageUri(processedImage);
      setImageBase64(processedImage);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (error) {
      Alert.alert("Failed", "Could not remove background.");
    } finally {
      setIsRemovingBackground(false);
    }
  };

  const addItemMutation = useMutation({
    mutationFn: async (data: any) => (await client.post("/api/wardrobe", data)).data,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/wardrobe"] });
      navigation.goBack();
    },
    onError: () => Alert.alert("Error", "Failed to save item."),
  });

  const handleSave = () => {
    if (!name || !selectedCategory) return Alert.alert("Required", "Please add a name and category.");
    
    const finalMaterials = [...materials];
    if (currentMaterial.trim()) finalMaterials.push(currentMaterial.trim());

    const tags = [...(aiTags || []), brand, notes].filter(Boolean);

    addItemMutation.mutate({
      name,
      category: selectedCategory,
      source: "manual",
      imageUrl: imageBase64,
      color: colorInput || null,
      materials: finalMaterials,
      tags
    });
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top, backgroundColor: theme.colors.backgroundRoot }]}>
      
      <View style={[styles.header, { borderBottomColor: theme.colors.border }]}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={{ padding: 8 }}>
          <Ionicons name="close-outline" size={24} color={theme.colors.text} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: theme.colors.text }]}>NEW ITEM</Text>
        <TouchableOpacity onPress={handleSave} disabled={addItemMutation.isPending}>
          {addItemMutation.isPending ? (
            <ActivityIndicator color={theme.colors.text} />
          ) : (
            <Text style={[styles.saveText, { color: theme.colors.text }]}>SAVE</Text>
          )}
        </TouchableOpacity>
      </View>

      <KeyboardAwareScrollViewCompat contentContainerStyle={styles.content}>
        
        <View style={[styles.imageContainer, { borderColor: theme.colors.border, backgroundColor: theme.colors.surfaceCard }]}>
          {imageUri ? (
            <>
              <Image source={{ uri: imageUri }} style={styles.image} resizeMode="contain" />
              <TouchableOpacity style={styles.removeImgBtn} onPress={() => { setImageUri(null); setImageBase64(null); }}>
                <Ionicons name="close-circle" size={28} color="rgba(0,0,0,0.6)" />
              </TouchableOpacity>
              
              <View style={styles.imageActions}>
                <TouchableOpacity 
                  style={[styles.actionBtn, { backgroundColor: theme.colors.text }]} 
                  onPress={analyzeImage}
                  disabled={isAnalyzing}
                >
                  {isAnalyzing ? <ActivityIndicator size="small" color={theme.colors.textInverse} /> : (
                    <>
                      <Ionicons name="sparkles" size={14} color={theme.colors.textInverse} />
                      <Text style={[styles.actionBtnText, { color: theme.colors.textInverse }]}>ANALYZE</Text>
                    </>
                  )}
                </TouchableOpacity>
                
                <TouchableOpacity 
                  style={[styles.actionBtn, { backgroundColor: theme.colors.surfaceCard, borderWidth: 1, borderColor: theme.colors.border }]} 
                  onPress={removeBackground}
                  disabled={isRemovingBackground}
                >
                  {isRemovingBackground ? <ActivityIndicator size="small" color={theme.colors.text} /> : (
                    <>
                      <Ionicons name="cut-outline" size={14} color={theme.colors.text} />
                      <Text style={[styles.actionBtnText, { color: theme.colors.text }]}>REMOVE BG</Text>
                    </>
                  )}
                </TouchableOpacity>
              </View>
            </>
          ) : (
            <View style={styles.placeholderContainer}>
              <Text style={[styles.placeholderText, { color: theme.colors.textSecondary }]}>ADD PHOTO</Text>
              <View style={styles.placeholderButtons}>
                <TouchableOpacity style={[styles.phBtn, { borderColor: theme.colors.border }]} onPress={() => pickImage(true)}>
                  <Ionicons name="camera-outline" size={24} color={theme.colors.text} />
                  <Text style={[styles.phBtnText, { color: theme.colors.text }]}>CAMERA</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.phBtn, { borderColor: theme.colors.border }]} onPress={() => pickImage(false)}>
                  <Ionicons name="images-outline" size={24} color={theme.colors.text} />
                  <Text style={[styles.phBtnText, { color: theme.colors.text }]}>LIBRARY</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
        </View>

        <View style={styles.form}>
          
          <View style={[styles.inputGroup, { borderBottomColor: theme.colors.border }]}>
            <Text style={[styles.label, { color: theme.colors.textSecondary }]}>NAME</Text>
            <TextInput 
              style={[styles.input, { color: theme.colors.text }]} 
              value={name} 
              onChangeText={setName} 
              placeholder="e.g. Black Silk Shirt" 
              placeholderTextColor={theme.colors.textSecondary} 
            />
          </View>

          <View style={styles.section}>
            <Text style={[styles.label, { color: theme.colors.textSecondary, marginBottom: 12 }]}>CATEGORY</Text>
            <View style={styles.chipGrid}>
              {CATEGORIES.map(cat => (
                <TouchableOpacity 
                  key={cat} 
                  onPress={() => setSelectedCategory(cat)} 
                  style={[
                    styles.chip, 
                    { 
                      backgroundColor: selectedCategory === cat ? theme.colors.text : "transparent", 
                      borderColor: theme.colors.border 
                    }
                  ]}
                >
                  <Text style={[
                    styles.chipText, 
                    { color: selectedCategory === cat ? theme.colors.textInverse : theme.colors.text }
                  ]}>
                    {cat}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          <View style={styles.section}>
            <Text style={[styles.label, { color: theme.colors.textSecondary, marginBottom: 8 }]}>COLOR</Text>
            <TextInput 
              style={[styles.inputBox, { color: theme.colors.text, borderColor: theme.colors.border, backgroundColor: theme.colors.surfaceCard }]} 
              value={colorInput} 
              onChangeText={setColorInput} 
              placeholder="e.g. Midnight Blue" 
              placeholderTextColor={theme.colors.textSecondary} 
            />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12, paddingVertical: 8 }}>
              {COLORS_LIST.map(c => (
                <TouchableOpacity 
                  key={c.name} 
                  onPress={() => setColorInput(c.name)}
                  style={[
                    styles.colorCircle, 
                    { backgroundColor: c.hex, borderColor: theme.colors.border },
                    colorInput.toLowerCase() === c.name.toLowerCase() && { borderWidth: 3, borderColor: theme.colors.accent }
                  ]}
                />
              ))}
            </ScrollView>
          </View>

          <View style={[styles.section]}>
            <Text style={[styles.label, { color: theme.colors.textSecondary, marginBottom: 8 }]}>MATERIALS</Text>
            
            <View style={styles.tagInputContainer}>
              <TextInput 
                style={[styles.tagInput, { color: theme.colors.text, borderColor: theme.colors.border, backgroundColor: theme.colors.surfaceCard }]} 
                value={currentMaterial} 
                onChangeText={setCurrentMaterial} 
                onSubmitEditing={addMaterial}
                placeholder="Type & add (e.g. Silk)" 
                placeholderTextColor={theme.colors.textSecondary} 
              />
              <TouchableOpacity onPress={addMaterial} style={[styles.addTagBtn, { backgroundColor: theme.colors.text }]}>
                <Ionicons name="add" size={20} color={theme.colors.textInverse} />
              </TouchableOpacity>
            </View>

            <View style={styles.tagsRow}>
              {materials.map((m, idx) => (
                <TouchableOpacity key={idx} onPress={() => removeMaterial(idx)} style={[styles.tagChip, { backgroundColor: theme.colors.surfaceCard, borderColor: theme.colors.border }]}>
                  <Text style={[styles.tagText, { color: theme.colors.text }]}>{m}</Text>
                  <Ionicons name="close" size={14} color={theme.colors.textSecondary} style={{ marginLeft: 4 }} />
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {/* AI-Generated Style Tags */}
          {aiTags.length > 0 && (
            <View style={[styles.section]}>
              <Text style={[styles.label, { color: theme.colors.textSecondary, marginBottom: 8 }]}>
                STYLE ATTRIBUTES (AI-DETECTED)
              </Text>
              <View style={styles.tagsRow}>
                {aiTags.map((tag, idx) => (
                  <View 
                    key={idx} 
                    style={[
                      styles.tagChip, 
                      { 
                        backgroundColor: theme.colors.primary + '20', 
                        borderColor: theme.colors.primary 
                      }
                    ]}
                  >
                    <Text style={[styles.tagText, { color: theme.colors.primary }]}>
                      {tag}
                    </Text>
                  </View>
                ))}
              </View>
            </View>
          )}

          <View style={[styles.inputGroup, { borderBottomColor: theme.colors.border }]}>
            <Text style={[styles.label, { color: theme.colors.textSecondary }]}>BRAND (OPTIONAL)</Text>
            <TextInput 
              style={[styles.input, { color: theme.colors.text }]} 
              value={brand} 
              onChangeText={setBrand} 
              placeholder="e.g. Saint Laurent" 
              placeholderTextColor={theme.colors.textSecondary} 
            />
          </View>

          <View style={[styles.inputGroup, { borderBottomColor: theme.colors.border, borderBottomWidth: 0 }]}>
            <Text style={[styles.label, { color: theme.colors.textSecondary }]}>NOTES</Text>
            <TextInput 
              style={[styles.input, { color: theme.colors.text, height: 80 }]} 
              value={notes} 
              onChangeText={setNotes} 
              placeholder="Add personal notes..." 
              placeholderTextColor={theme.colors.textSecondary}
              multiline 
            />
          </View>

        </View>
      </KeyboardAwareScrollViewCompat>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: SPACING.l, paddingVertical: SPACING.m, borderBottomWidth: 1 },
  headerTitle: { fontFamily: TYPOGRAPHY.serif, fontSize: 16, letterSpacing: 1 },
  saveText: { fontSize: 12, fontWeight: "600", letterSpacing: 1 },
  content: { padding: SPACING.l, paddingBottom: 100 },
  
  imageContainer: { 
    height: 380, 
    width: "100%", 
    borderWidth: 1, 
    borderRadius: 2, 
    marginBottom: SPACING.xl, 
    overflow: "hidden", 
    justifyContent: "center", 
    alignItems: "center" 
  },
  image: { width: "100%", height: "100%" },
  removeImgBtn: { position: "absolute", top: 10, right: 10, zIndex: 10 },
  placeholderContainer: { alignItems: "center", width: "100%" },
  placeholderText: { fontSize: 10, letterSpacing: 2, marginBottom: 20 },
  placeholderButtons: { flexDirection: "row", gap: 16 },
  phBtn: { borderWidth: 1, paddingHorizontal: 20, paddingVertical: 12, alignItems: "center", borderRadius: 2, minWidth: 100 },
  phBtnText: { fontSize: 10, letterSpacing: 1, marginTop: 8, fontWeight: "600" },
  
  imageActions: {
    position: "absolute",
    bottom: 16,
    flexDirection: "row",
    gap: 12,
  },
  actionBtn: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    gap: 6,
  },
  actionBtnText: { fontSize: 10, fontWeight: "700", letterSpacing: 1 },

  form: { gap: SPACING.xl },
  inputGroup: { borderBottomWidth: 1, paddingBottom: 8 },
  section: { marginBottom: 8 },
  label: { fontSize: 10, letterSpacing: 1, marginBottom: 8 },
  input: { fontSize: 16, fontFamily: TYPOGRAPHY.serif },
  inputBox: { borderWidth: 1, paddingHorizontal: 12, paddingVertical: 12, fontSize: 14, borderRadius: 2, marginBottom: 8 },
  
  chipGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { borderWidth: 1, paddingHorizontal: 16, paddingVertical: 8, borderRadius: 2 },
  chipText: { fontSize: 10, letterSpacing: 1 },

  colorCircle: { width: 36, height: 36, borderRadius: 18, borderWidth: 1, justifyContent: "center", alignItems: "center" },
  
  tagInputContainer: { flexDirection: 'row', gap: 8, marginBottom: 8 },
  tagInput: { flex: 1, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, borderRadius: 2 },
  addTagBtn: { width: 44, justifyContent: 'center', alignItems: 'center', borderRadius: 2 },
  tagsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tagChip: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 100 },
  tagText: { fontSize: 12 },
});
