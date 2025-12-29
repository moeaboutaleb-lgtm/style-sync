import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator, ScrollView, Alert, Switch } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import * as Haptics from "expo-haptics";
import { useCallback, useState } from "react";
import { useNavigation, CommonActions, useFocusEffect } from "@react-navigation/native";
import { checkAuthStatus, logout, getUser } from "../lib/authClient";
import { Ionicons } from "@expo/vector-icons";
import { RADIUS } from "../theme";
import { CircleButton } from "../components/ui";
import { useTheme } from "@/hooks/useTheme";

export default function ProfileScreen() {
  const navigation = useNavigation<any>();
  const [isLoading, setIsLoading] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [user, setUser] = useState<any>(null);
  const { themeName, setThemeName, fullTheme, isDark, theme } = useTheme();

  useFocusEffect(
    useCallback(() => {
      // #region agent log
      fetch('http://127.0.0.1:7242/ingest/f184a689-4533-426d-9e44-f9d9f816a66b',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'ProfileScreen.tsx:19',message:'useFocusEffect triggered',data:{},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'A'})}).catch(()=>{});
      // #endregion
      checkAuth();
    }, [])
  );

  const checkAuth = async () => {
    // #region agent log
    fetch('http://127.0.0.1:7242/ingest/f184a689-4533-426d-9e44-f9d9f816a66b',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'ProfileScreen.tsx:25',message:'checkAuth called',data:{},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'A'})}).catch(()=>{});
    // #endregion
    console.log('[ProfileScreen] checkAuth called');
    setIsLoading(true);
    const authenticated = await checkAuthStatus();
    // #region agent log
    fetch('http://127.0.0.1:7242/ingest/f184a689-4533-426d-9e44-f9d9f816a66b',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'ProfileScreen.tsx:28',message:'checkAuthStatus result',data:{authenticated},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'B'})}).catch(()=>{});
    // #endregion
    console.log('[ProfileScreen] checkAuthStatus result:', authenticated);
    setIsAuthenticated(authenticated);
    
    if (authenticated) {
      // #region agent log
      fetch('http://127.0.0.1:7242/ingest/f184a689-4533-426d-9e44-f9d9f816a66b',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'ProfileScreen.tsx:31',message:'Getting user data',data:{},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'B'})}).catch(()=>{});
      // #endregion
      const userData = await getUser();
      // #region agent log
      fetch('http://127.0.0.1:7242/ingest/f184a689-4533-426d-9e44-f9d9f816a66b',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'ProfileScreen.tsx:33',message:'User data received',data:{hasUserData:!!userData,userId:userData?.id},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'B'})}).catch(()=>{});
      // #endregion
      console.log('[ProfileScreen] User data:', userData);
      setUser(userData);
    } else {
      // #region agent log
      fetch('http://127.0.0.1:7242/ingest/f184a689-4533-426d-9e44-f9d9f816a66b',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'ProfileScreen.tsx:36',message:'Not authenticated, skipping user data fetch',data:{},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'B'})}).catch(()=>{});
      // #endregion
      console.log('[ProfileScreen] Not authenticated');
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
            navigation.dispatch(
              CommonActions.reset({
                index: 0,
                routes: [{ name: "Login" }],
              })
            );
          },
        },
      ]
    );
  };

  const handleMenuPress = (callback?: () => void) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    callback?.();
  };

  const colors = {
    background: fullTheme.colors.backgroundRoot,
    backgroundGradientStart: fullTheme.colors.backgroundGradientStart,
    backgroundGradientEnd: fullTheme.colors.backgroundGradientEnd,
    text: fullTheme.colors.text,
    textSecondary: fullTheme.colors.textSecondary,
    textMuted: fullTheme.colors.textMuted,
    accent: fullTheme.colors.accent,
    accentLight: fullTheme.colors.accentLight,
    accentSecondary: fullTheme.colors.accentSecondary,
    accentSecondaryLight: fullTheme.colors.accentSecondaryLight,
    cardBg: fullTheme.colors.surfaceCard,
    cardBorder: isDark ? fullTheme.colors.border : 'transparent',
    info: fullTheme.colors.info,
    infoLight: fullTheme.colors.infoLight,
    warning: fullTheme.colors.warning,
    warningLight: fullTheme.colors.warningLight,
    error: fullTheme.colors.error,
    errorLight: fullTheme.colors.errorLight,
  };

  const cardShadow = isDark ? {} : fullTheme.shadows.md;

  if (isLoading) {
    return (
      <View style={[styles.loadingContainer, { backgroundColor: colors.background }]}>
        <ActivityIndicator size="large" color={colors.accent} />
        <Text style={[styles.loadingText, { color: colors.textSecondary }]}>Loading...</Text>
      </View>
    );
  }

  if (!isAuthenticated) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <View style={styles.content}>
          <View style={[styles.iconContainer, { backgroundColor: colors.accent }]}>
            <Ionicons name="person" size={48} color="#FFFFFF" />
          </View>
          <Text style={[styles.title, { color: colors.text }]}>Profile</Text>
          <Text style={[styles.subtitle, { color: colors.textSecondary }]}>Log in to view your profile</Text>
          <TouchableOpacity style={[styles.loginButton, { backgroundColor: colors.accent }]} onPress={() => navigation.navigate("Login")}>
            <Text style={styles.loginButtonText}>Go to Login</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  const renderContent = () => (
    <>
      <View style={[styles.header, { paddingHorizontal: fullTheme.spacing.xl }]}>
        <View>
          <Text style={[styles.headerLabel, { color: colors.accent }]}>MY ACCOUNT</Text>
          <Text style={[styles.headerTitle, { color: colors.text }]}>Profile</Text>
        </View>
        <CircleButton icon="settings-outline" />
      </View>

      <View style={[
        styles.avatarSection, 
        { 
          backgroundColor: colors.cardBg, 
          borderColor: colors.cardBorder,
          borderWidth: isDark ? 1 : 0,
          marginHorizontal: fullTheme.spacing.xl,
          ...cardShadow 
        }
      ]}>
        <View style={styles.avatarContainer}>
          <LinearGradient
            colors={isDark ? ['#A855F7', '#EC4899'] : [colors.accent, colors.accentSecondary]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.avatarGradient}
          >
            <Ionicons name="person" size={52} color="#FFFFFF" />
          </LinearGradient>
        </View>
        <Text style={[styles.userName, { color: colors.text }]}>{user?.firstName || user?.email?.split("@")[0] || "Stylist"}</Text>
        {user?.email ? <Text style={[styles.userEmail, { color: colors.textSecondary }]}>{user.email}</Text> : null}
        
        <View style={styles.statsRow}>
          <View style={styles.statItem}>
            <Text style={[styles.statValue, { color: colors.text }]}>0</Text>
            <Text style={[styles.statLabel, { color: colors.textSecondary }]}>Outfits</Text>
          </View>
          <View style={[styles.statDivider, { backgroundColor: colors.cardBorder || fullTheme.colors.border }]} />
          <View style={styles.statItem}>
            <Text style={[styles.statValue, { color: colors.text }]}>0</Text>
            <Text style={[styles.statLabel, { color: colors.textSecondary }]}>Favorites</Text>
          </View>
          <View style={[styles.statDivider, { backgroundColor: colors.cardBorder || fullTheme.colors.border }]} />
          <View style={styles.statItem}>
            <Text style={[styles.statValue, { color: colors.text }]}>0</Text>
            <Text style={[styles.statLabel, { color: colors.textSecondary }]}>Items</Text>
          </View>
        </View>
      </View>

      <View style={[styles.menuSection, { paddingHorizontal: fullTheme.spacing.xl }]}>
        <Text style={[styles.menuSectionTitle, { color: colors.textSecondary }]}>Settings</Text>

        <TouchableOpacity 
          style={[
            styles.menuItem, 
            { 
              backgroundColor: colors.cardBg, 
              borderColor: colors.cardBorder,
              borderWidth: isDark ? 1 : 0,
              ...cardShadow 
            }
          ]}
          onPress={() => handleMenuPress()}
          activeOpacity={0.7}
        >
          <View style={[styles.menuIconBg, { backgroundColor: colors.accentLight }]}>
            <Ionicons name="person-outline" size={22} color={colors.accent} />
          </View>
          <View style={styles.menuItemContent}>
            <Text style={[styles.menuItemTitle, { color: colors.text }]}>Edit Profile</Text>
            <Text style={[styles.menuItemDesc, { color: colors.textSecondary }]}>Update your information</Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color={colors.textMuted} />
        </TouchableOpacity>

        <TouchableOpacity 
          style={[
            styles.menuItem, 
            { 
              backgroundColor: colors.cardBg, 
              borderColor: colors.cardBorder,
              borderWidth: isDark ? 1 : 0,
              ...cardShadow 
            }
          ]}
          onPress={() => handleMenuPress()}
          activeOpacity={0.7}
        >
          <View style={[styles.menuIconBg, { backgroundColor: colors.infoLight }]}>
            <Ionicons name="notifications-outline" size={22} color={colors.info} />
          </View>
          <View style={styles.menuItemContent}>
            <Text style={[styles.menuItemTitle, { color: colors.text }]}>Notifications</Text>
            <Text style={[styles.menuItemDesc, { color: colors.textSecondary }]}>Manage your preferences</Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color={colors.textMuted} />
        </TouchableOpacity>

        <View style={[
          styles.menuItem, 
          { 
            backgroundColor: colors.cardBg, 
            borderColor: colors.cardBorder,
            borderWidth: isDark ? 1 : 0,
            ...cardShadow 
          }
        ]}>
          <View style={[styles.menuIconBg, { backgroundColor: colors.accentSecondaryLight }]}>
            <Ionicons name={isDark ? "moon" : "sunny"} size={22} color={colors.accentSecondary} />
          </View>
          <View style={styles.menuItemContent}>
            <Text style={[styles.menuItemTitle, { color: colors.text }]}>Theme</Text>
            <Text style={[styles.menuItemDesc, { color: colors.textSecondary }]}>
              {themeName === 'midnight' ? 'Midnight (Dark)' : 'Quiet Luxury (Light)'}
            </Text>
          </View>
          <Switch
            value={themeName === 'quietLuxury'}
            onValueChange={(value) => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              setThemeName?.(value ? 'quietLuxury' : 'midnight');
            }}
            trackColor={{ 
              false: isDark ? 'rgba(255,255,255,0.2)' : '#E5E5E0', 
              true: colors.accent 
            }}
            thumbColor="#FFFFFF"
            ios_backgroundColor={isDark ? 'rgba(255,255,255,0.2)' : '#E5E5E0'}
          />
        </View>

        <TouchableOpacity 
          style={[
            styles.menuItem, 
            { 
              backgroundColor: colors.cardBg, 
              borderColor: colors.cardBorder,
              borderWidth: isDark ? 1 : 0,
              ...cardShadow 
            }
          ]}
          onPress={() => handleMenuPress()}
          activeOpacity={0.7}
        >
          <View style={[styles.menuIconBg, { backgroundColor: colors.warningLight }]}>
            <Ionicons name="help-circle-outline" size={22} color={colors.warning} />
          </View>
          <View style={styles.menuItemContent}>
            <Text style={[styles.menuItemTitle, { color: colors.text }]}>Help & Support</Text>
            <Text style={[styles.menuItemDesc, { color: colors.textSecondary }]}>Get help with the app</Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color={colors.textMuted} />
        </TouchableOpacity>

        <TouchableOpacity 
          style={[
            styles.menuItem, 
            { 
              backgroundColor: colors.cardBg, 
              borderColor: colors.cardBorder,
              borderWidth: isDark ? 1 : 0,
              ...cardShadow 
            }
          ]} 
          onPress={() => handleMenuPress(() => navigation.navigate("Analytics"))}
          activeOpacity={0.7}
        >
          <View style={[styles.menuIconBg, { backgroundColor: colors.accentLight }]}>
            <Ionicons name="analytics-outline" size={22} color={colors.accent} />
          </View>
          <View style={styles.menuItemContent}>
            <Text style={[styles.menuItemTitle, { color: colors.text }]}>Wardrobe Analytics</Text>
            <Text style={[styles.menuItemDesc, { color: colors.textSecondary }]}>View your style insights</Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color={colors.textMuted} />
        </TouchableOpacity>
      </View>

      <View style={[styles.menuSection, { paddingHorizontal: fullTheme.spacing.xl }]}>
        <Text style={[styles.menuSectionTitle, { color: colors.textSecondary }]}>Account</Text>

        <TouchableOpacity 
          style={[
            styles.menuItem, 
            { 
              backgroundColor: colors.cardBg, 
              borderColor: colors.cardBorder,
              borderWidth: isDark ? 1 : 0,
              ...cardShadow 
            }
          ]} 
          onPress={() => handleMenuPress(handleLogout)}
          activeOpacity={0.7}
        >
          <View style={[styles.menuIconBg, { backgroundColor: colors.errorLight }]}>
            <Ionicons name="log-out-outline" size={22} color={colors.error} />
          </View>
          <View style={styles.menuItemContent}>
            <Text style={[styles.menuItemTitle, { color: colors.error }]}>Log Out</Text>
            <Text style={[styles.menuItemDesc, { color: colors.textSecondary }]}>Sign out of your account</Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color={colors.textMuted} />
        </TouchableOpacity>
      </View>

      <View style={styles.footer}>
        <Text style={[styles.footerText, { color: colors.textSecondary }]}>StyleSync v1.0.0</Text>
        <Text style={[styles.footerSubtext, { color: colors.textMuted }]}>Made with AI</Text>
      </View>
    </>
  );

  return isDark ? (
    <LinearGradient
      colors={[colors.backgroundGradientStart, colors.backgroundGradientEnd]}
      style={styles.container}
    >
      <ScrollView 
        style={styles.container} 
        contentContainerStyle={styles.scrollContent} 
        showsVerticalScrollIndicator={false}
      >
        {renderContent()}
      </ScrollView>
    </LinearGradient>
  ) : (
    <ScrollView 
      style={[styles.container, { backgroundColor: colors.background }]} 
      contentContainerStyle={styles.scrollContent} 
      showsVerticalScrollIndicator={false}
    >
      {renderContent()}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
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
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 24,
  },
  title: {
    fontSize: 24,
    fontWeight: "700",
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 14,
    textAlign: "center",
    marginBottom: 24,
  },
  loginButton: {
    paddingVertical: 14,
    paddingHorizontal: 32,
    borderRadius: RADIUS.xl,
  },
  loginButtonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "600",
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingTop: 60,
    paddingBottom: 24,
  },
  headerLabel: {
    fontSize: 11,
    fontWeight: "600",
    letterSpacing: 1.2,
    marginBottom: 2,
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: "700",
  },
  avatarSection: {
    alignItems: "center",
    paddingVertical: 36,
    paddingHorizontal: 32,
    marginBottom: 40,
    borderRadius: 32,
  },
  avatarContainer: {
    marginBottom: 16,
  },
  avatarGradient: {
    width: 110,
    height: 110,
    borderRadius: 55,
    justifyContent: "center",
    alignItems: "center",
  },
  userName: {
    fontSize: 28,
    fontWeight: "700",
    marginBottom: 4,
  },
  userEmail: {
    fontSize: 15,
    marginBottom: 20,
  },
  statsRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 8,
  },
  statItem: {
    alignItems: "center",
    paddingHorizontal: 28,
  },
  statValue: {
    fontSize: 24,
    fontWeight: "700",
    marginBottom: 2,
  },
  statLabel: {
    fontSize: 13,
  },
  statDivider: {
    width: 1,
    height: 36,
  },
  menuSection: {
    paddingTop: 40,
  },
  menuSectionTitle: {
    fontSize: 13,
    fontWeight: "600",
    textTransform: "uppercase",
    letterSpacing: 1.0,
    marginBottom: 12,
    paddingLeft: 4,
  },
  menuItem: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 24,
    padding: 20,
    marginBottom: 12,
    gap: 12,
  },
  menuIconBg: {
    width: 48,
    height: 48,
    borderRadius: 20,
    justifyContent: "center",
    alignItems: "center",
  },
  menuItemContent: {
    flex: 1,
  },
  menuItemTitle: {
    fontSize: 17,
    fontWeight: "600",
    marginBottom: 2,
  },
  menuItemDesc: {
    fontSize: 14,
  },
  footer: {
    alignItems: "center",
    paddingVertical: 32,
  },
  footerText: {
    fontSize: 13,
    fontWeight: "500",
    marginBottom: 4,
  },
  footerSubtext: {
    fontSize: 11,
  },
});
