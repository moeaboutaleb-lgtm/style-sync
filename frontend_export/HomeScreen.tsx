import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  Image,
  StatusBar,
  Dimensions,
  Platform,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import * as Haptics from "expo-haptics";
import { useQuery } from "@tanstack/react-query";
import { getAuthClient, checkAuthStatus } from "../lib/authClient";
import { useTheme } from "@/hooks/useTheme";
import { THEMES, TYPOGRAPHY } from "@/constants/theme";

const { width } = Dimensions.get("window");

export default function HomeScreen() {
  const navigation = useNavigation<any>();
  const client = getAuthClient();
  const { isDark } = useTheme();
  const theme = isDark ? THEMES.midnight : THEMES.quietLuxury;
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  useEffect(() => {
    checkAuthStatus().then(setIsAuthenticated);
  }, []);

  const handlePress = (route: string) => {
    if (Platform.OS !== 'web') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
    navigation.navigate(route);
  };

  const { data: user } = useQuery({
    queryKey: ["/api/auth/user"],
    queryFn: async () => {
      const response = await client.get("/api/auth/user");
      return response.data;
    },
    enabled: isAuthenticated,
  });

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.backgroundRoot }]}>
      <StatusBar barStyle={isDark ? "light-content" : "dark-content"} />
      
      <View style={[styles.header, { backgroundColor: theme.colors.backgroundRoot }]}>
        <Text style={[styles.logoText, { color: theme.colors.text }]}>STYLESYNC</Text>
        <TouchableOpacity onPress={() => handlePress("CalendarTab")}>
          <Ionicons name="calendar-clear-outline" size={22} color={theme.colors.text} />
        </TouchableOpacity>
      </View>

      <ScrollView 
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 100 }}
      >
        <View style={styles.heroContainer}>
          <Image 
            source={{ uri: "https://images.unsplash.com/photo-1490481651871-ab68de25d43d?q=80&w=1000&auto=format&fit=crop" }} 
            style={styles.heroImage} 
          />
          <View style={styles.heroOverlay}>
             <View style={styles.badge}>
               <Text style={[styles.badgeText, { color: theme.colors.accent }]}>TODAY'S EDIT</Text>
             </View>
             <Text style={[styles.heroTitle, { color: "#FFFFFF" }]}>
               Transition{"\n"}Essentials
             </Text>
             <TouchableOpacity 
               style={[styles.ctaButton, { backgroundColor: theme.colors.surfaceCard }]}
               onPress={() => handlePress("StylistTab")}
             >
               <Text style={[styles.ctaText, { color: theme.colors.text }]}>GENERATE LOOK</Text>
             </TouchableOpacity>
          </View>
        </View>

        <View style={styles.navContainer}>
          {[
            { label: "Wardrobe", route: "WardrobeTab" },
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

        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>Curated For You</Text>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingLeft: 24, gap: 16 }}>
            {[1, 2, 3].map((i) => (
              <View key={i} style={styles.collectionCard}>
                <View style={[styles.collectionImage, { backgroundColor: theme.colors.surfaceCard }]} />
                <Text style={[styles.collectionTitle, { color: theme.colors.text }]}>Winter 2024</Text>
                <Text style={[styles.collectionSub, { color: theme.colors.textSecondary }]}>8 Items</Text>
              </View>
            ))}
          </ScrollView>
        </View>

      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 24,
    paddingTop: 60,
    paddingBottom: 16,
    zIndex: 10,
  },
  logoText: {
    fontFamily: TYPOGRAPHY.serif,
    fontSize: 20,
    letterSpacing: 3,
    fontWeight: "700",
  },
  heroContainer: {
    height: 500,
    width: width,
    marginBottom: 32,
    position: 'relative',
  },
  heroImage: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  heroOverlay: {
    position: 'absolute',
    bottom: 0, left: 0, right: 0,
    padding: 24,
    paddingBottom: 48,
    backgroundColor: 'rgba(0,0,0,0.2)',
  },
  badge: {
    backgroundColor: '#FFFFFF',
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 4,
    marginBottom: 16,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 1,
  },
  heroTitle: {
    fontFamily: TYPOGRAPHY.serif,
    fontSize: 42,
    lineHeight: 46,
    marginBottom: 24,
  },
  ctaButton: {
    paddingVertical: 16,
    alignItems: 'center',
    width: '100%',
  },
  ctaText: {
    fontSize: 13,
    fontWeight: "600",
    letterSpacing: 2,
  },
  navContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    paddingHorizontal: 24,
    marginBottom: 48,
  },
  navChip: {
    borderWidth: 1,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 100,
  },
  navText: {
    fontSize: 12,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  section: { marginBottom: 40 },
  sectionHeader: {
    paddingHorizontal: 24,
    marginBottom: 16,
  },
  sectionTitle: {
    fontFamily: TYPOGRAPHY.serif,
    fontSize: 24,
  },
  collectionCard: { width: 160 },
  collectionImage: {
    height: 200,
    width: '100%',
    marginBottom: 12,
  },
  collectionTitle: {
    fontSize: 14,
    fontWeight: "500",
    letterSpacing: 0.5,
  },
  collectionSub: { fontSize: 12 },
});
