import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator, ScrollView, Alert } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useEffect, useState } from "react";
import { useRouter } from "expo-router";
import { checkAuthStatus, logout, getUser } from "../lib/authClient";
import { Ionicons } from "@expo/vector-icons";
import { COLORS, RADIUS, SPACING } from "../theme";
import { GlassCard, CircleButton, Header } from "../components/ui";

export default function ProfileScreen() {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [user, setUser] = useState<any>(null);

  useEffect(() => {
    checkAuth();
  }, []);

  const checkAuth = async () => {
    setIsLoading(true);
    const authenticated = await checkAuthStatus();
    setIsAuthenticated(authenticated);
    
    if (authenticated) {
      const userData = await getUser();
      setUser(userData);
    }
    
    setIsLoading(false);
  };

  const handleLogout = async () => {
    Alert.alert(
      "Log Out",
      "Are you sure you want to log out?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Log Out",
          style: "destructive",
          onPress: async () => {
            await logout();
            router.replace("/");
          },
        },
      ]
    );
  };

  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={COLORS.purple} />
        <Text style={styles.loadingText}>Loading...</Text>
      </View>
    );
  }

  if (!isAuthenticated) {
    return (
      <View style={styles.container}>
        <View style={styles.content}>
          <View style={styles.iconContainer}>
            <Ionicons name="person" size={48} color={COLORS.white} />
          </View>
          <Text style={styles.title}>Profile</Text>
          <Text style={styles.subtitle}>Log in to view your profile</Text>
          <TouchableOpacity style={styles.loginButton} onPress={() => router.push("/login")}>
            <Text style={styles.loginButtonText}>Go to Login</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
      <View style={styles.header}>
        <View>
          <Text style={styles.headerLabel}>MY ACCOUNT</Text>
          <Text style={styles.headerTitle}>Profile</Text>
        </View>
        <CircleButton icon="settings-outline" />
      </View>

      <View style={styles.avatarSection}>
        <View style={styles.avatarContainer}>
          <LinearGradient
            colors={[COLORS.purple, COLORS.pink]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.avatarGradient}
          >
            <Ionicons name="person" size={48} color={COLORS.white} />
          </LinearGradient>
        </View>
        <Text style={styles.userName}>{user?.firstName || user?.email?.split("@")[0] || "Stylist"}</Text>
        {user?.email && <Text style={styles.userEmail}>{user.email}</Text>}
        
        <View style={styles.statsRow}>
          <View style={styles.statItem}>
            <Text style={styles.statValue}>0</Text>
            <Text style={styles.statLabel}>Outfits</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statItem}>
            <Text style={styles.statValue}>0</Text>
            <Text style={styles.statLabel}>Favorites</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statItem}>
            <Text style={styles.statValue}>0</Text>
            <Text style={styles.statLabel}>Items</Text>
          </View>
        </View>
      </View>

      <View style={styles.menuSection}>
        <Text style={styles.menuSectionTitle}>Settings</Text>

        <TouchableOpacity style={styles.menuItem}>
          <View style={[styles.menuIconBg, { backgroundColor: COLORS.purpleLight }]}>
            <Ionicons name="person-outline" size={20} color={COLORS.purple} />
          </View>
          <View style={styles.menuItemContent}>
            <Text style={styles.menuItemTitle}>Edit Profile</Text>
            <Text style={styles.menuItemDesc}>Update your information</Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color={COLORS.grayDark} />
        </TouchableOpacity>

        <TouchableOpacity style={styles.menuItem}>
          <View style={[styles.menuIconBg, { backgroundColor: COLORS.blueLight }]}>
            <Ionicons name="notifications-outline" size={20} color={COLORS.blue} />
          </View>
          <View style={styles.menuItemContent}>
            <Text style={styles.menuItemTitle}>Notifications</Text>
            <Text style={styles.menuItemDesc}>Manage your preferences</Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color={COLORS.grayDark} />
        </TouchableOpacity>

        <TouchableOpacity style={styles.menuItem}>
          <View style={[styles.menuIconBg, { backgroundColor: COLORS.pinkLight }]}>
            <Ionicons name="color-palette-outline" size={20} color={COLORS.pink} />
          </View>
          <View style={styles.menuItemContent}>
            <Text style={styles.menuItemTitle}>Appearance</Text>
            <Text style={styles.menuItemDesc}>Theme & display settings</Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color={COLORS.grayDark} />
        </TouchableOpacity>

        <TouchableOpacity style={styles.menuItem}>
          <View style={[styles.menuIconBg, { backgroundColor: COLORS.amberLight }]}>
            <Ionicons name="help-circle-outline" size={20} color={COLORS.amber} />
          </View>
          <View style={styles.menuItemContent}>
            <Text style={styles.menuItemTitle}>Help & Support</Text>
            <Text style={styles.menuItemDesc}>Get help with the app</Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color={COLORS.grayDark} />
        </TouchableOpacity>
      </View>

      <View style={styles.menuSection}>
        <Text style={styles.menuSectionTitle}>Account</Text>

        <TouchableOpacity style={styles.menuItem} onPress={handleLogout}>
          <View style={[styles.menuIconBg, { backgroundColor: "rgba(239,68,68,0.2)" }]}>
            <Ionicons name="log-out-outline" size={20} color="#EF4444" />
          </View>
          <View style={styles.menuItemContent}>
            <Text style={[styles.menuItemTitle, { color: "#EF4444" }]}>Log Out</Text>
            <Text style={styles.menuItemDesc}>Sign out of your account</Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color={COLORS.grayDark} />
        </TouchableOpacity>
      </View>

      <View style={styles.footer}>
        <Text style={styles.footerText}>StyleSync v1.0.0</Text>
        <Text style={styles.footerSubtext}>Made with AI</Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  loadingContainer: {
    flex: 1,
    backgroundColor: COLORS.background,
    justifyContent: "center",
    alignItems: "center",
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: COLORS.gray,
  },
  scrollContent: {
    paddingTop: 8,
    paddingBottom: 100,
  },
  content: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  iconContainer: {
    width: 100,
    height: 100,
    borderRadius: 30,
    backgroundColor: COLORS.purple,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 24,
  },
  title: {
    fontSize: 24,
    fontWeight: "700",
    color: COLORS.white,
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 14,
    color: COLORS.gray,
    textAlign: "center",
    marginBottom: 24,
  },
  loginButton: {
    backgroundColor: COLORS.purple,
    paddingVertical: 14,
    paddingHorizontal: 32,
    borderRadius: RADIUS.xl,
  },
  loginButtonText: {
    color: COLORS.white,
    fontSize: 16,
    fontWeight: "600",
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: SPACING.xl,
    paddingTop: 50,
    paddingBottom: SPACING.lg,
  },
  headerLabel: {
    fontSize: 10,
    fontWeight: "600",
    color: COLORS.purple,
    letterSpacing: 1,
    marginBottom: 2,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: "700",
    color: COLORS.white,
  },
  avatarSection: {
    alignItems: "center",
    paddingVertical: 32,
    paddingHorizontal: SPACING.xl,
    marginHorizontal: SPACING.xl,
    marginBottom: 32,
    backgroundColor: COLORS.cardBg,
    borderRadius: RADIUS.xxl,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
  },
  avatarContainer: {
    marginBottom: 16,
  },
  avatarGradient: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: COLORS.purple,
    justifyContent: "center",
    alignItems: "center",
  },
  userName: {
    fontSize: 24,
    fontWeight: "700",
    color: COLORS.white,
    marginBottom: 4,
  },
  userEmail: {
    fontSize: 14,
    color: COLORS.gray,
    marginBottom: 20,
  },
  statsRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 8,
  },
  statItem: {
    alignItems: "center",
    paddingHorizontal: 20,
  },
  statValue: {
    fontSize: 20,
    fontWeight: "700",
    color: COLORS.white,
    marginBottom: 2,
  },
  statLabel: {
    fontSize: 12,
    color: COLORS.gray,
  },
  statDivider: {
    width: 1,
    height: 30,
    backgroundColor: COLORS.cardBorder,
  },
  menuSection: {
    paddingHorizontal: SPACING.xl,
    paddingTop: 32,
  },
  menuSectionTitle: {
    fontSize: 12,
    fontWeight: "600",
    color: COLORS.gray,
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginBottom: 12,
    paddingLeft: 4,
  },
  menuItem: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.cardBg,
    borderRadius: RADIUS.xl,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    padding: 16,
    marginBottom: 8,
    gap: 12,
  },
  menuIconBg: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.lg,
    justifyContent: "center",
    alignItems: "center",
  },
  menuItemContent: {
    flex: 1,
  },
  menuItemTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: COLORS.white,
    marginBottom: 2,
  },
  menuItemDesc: {
    fontSize: 13,
    color: COLORS.gray,
  },
  footer: {
    alignItems: "center",
    paddingVertical: 32,
  },
  footerText: {
    fontSize: 13,
    fontWeight: "500",
    color: COLORS.gray,
    marginBottom: 4,
  },
  footerSubtext: {
    fontSize: 11,
    color: COLORS.grayDark,
  },
});
