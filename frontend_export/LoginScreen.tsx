import {
  View,
  Text,
  Pressable,
  StyleSheet,
  ActivityIndicator,
  Alert,
  Platform,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useState } from "react";
import { useNavigation, CommonActions } from "@react-navigation/native";
import { loginWithBrowser } from "../lib/authClient";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "@/hooks/useTheme";
import * as Haptics from "expo-haptics";

const triggerHaptic = (style: Haptics.ImpactFeedbackStyle = Haptics.ImpactFeedbackStyle.Light) => {
  if (Platform.OS !== 'web') {
    Haptics.impactAsync(style);
  }
};

const triggerNotification = (type: Haptics.NotificationFeedbackType) => {
  if (Platform.OS !== 'web') {
    Haptics.notificationAsync(type);
  }
};

export default function LoginScreen() {
  const [isLoading, setIsLoading] = useState(false);
  const navigation = useNavigation();
  const { fullTheme, isDark } = useTheme();

  const colors = {
    background: fullTheme.colors.backgroundRoot,
    text: fullTheme.colors.text,
    textSecondary: fullTheme.colors.textSecondary,
    textMuted: fullTheme.colors.textMuted,
    accent: fullTheme.colors.accent,
    accentSecondary: fullTheme.colors.accentSecondary,
    cardBg: fullTheme.colors.surfaceCard,
    cardBorder: isDark ? fullTheme.colors.border : "transparent",
  };

  const gradientColors: [string, string] = isDark
    ? ["#A855F7", "#EC4899"]
    : [fullTheme.colors.accent, fullTheme.colors.accentSecondary];

  const cardShadow = isDark ? {} : fullTheme.shadows.md;

  const handleLogin = async () => {
    triggerHaptic(Haptics.ImpactFeedbackStyle.Medium);
    setIsLoading(true);
    try {
      const result = await loginWithBrowser();

      if (result.success) {
        triggerNotification(Haptics.NotificationFeedbackType.Success);
        navigation.dispatch(
          CommonActions.reset({
            index: 0,
            routes: [{ name: "Main" }],
          })
        );
      } else {
        triggerNotification(Haptics.NotificationFeedbackType.Error);
        Alert.alert("Login Failed", result.error || "Please try again.");
      }
    } catch (error) {
      console.error("Login error:", error);
      triggerNotification(Haptics.NotificationFeedbackType.Error);
      Alert.alert("Error", "An unexpected error occurred. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const handlePressIn = () => {
    triggerHaptic(Haptics.ImpactFeedbackStyle.Light);
  };

  const featureItems = [
    {
      icon: "sparkles-outline" as const,
      text: "AI-Powered Outfit Suggestions",
      bgColor: isDark
        ? "rgba(168,85,247,0.2)"
        : fullTheme.colors.accentLight,
      iconColor: colors.accent,
    },
    {
      icon: "shirt-outline" as const,
      text: "Manage Your Wardrobe",
      bgColor: isDark
        ? "rgba(236,72,153,0.2)"
        : fullTheme.colors.accentSecondaryLight,
      iconColor: colors.accentSecondary,
    },
    {
      icon: "cart-outline" as const,
      text: "Shop Direct from Retailers",
      bgColor: isDark ? "rgba(59,130,246,0.2)" : fullTheme.colors.infoLight,
      iconColor: fullTheme.colors.info,
    },
    {
      icon: "calendar-outline" as const,
      text: "Save Daily Outfits",
      bgColor: isDark ? "rgba(99,102,241,0.2)" : fullTheme.colors.accentLight,
      iconColor: isDark ? "#6366F1" : colors.accent,
    },
  ];

  const backgroundContent = (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={styles.content}>
        <View
          style={[
            styles.logoContainer,
            {
              backgroundColor: isDark
                ? "rgba(168,85,247,0.15)"
                : fullTheme.colors.accentLight,
            },
          ]}
        >
          <Ionicons name="sparkles" size={56} color={colors.accent} />
        </View>

        <Text style={[styles.title, { color: colors.text }]}>StyleSync</Text>

        <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
          Your AI-Powered Outfit Creator
        </Text>

        <View
          style={[
            styles.featureList,
            {
              backgroundColor: colors.cardBg,
              borderColor: colors.cardBorder,
              borderWidth: isDark ? 1 : 0,
            },
            cardShadow,
          ]}
        >
          {featureItems.map((item, index) => (
            <View key={index} style={styles.featureItem}>
              <View
                style={[styles.featureIcon, { backgroundColor: item.bgColor }]}
              >
                <Ionicons name={item.icon} size={22} color={item.iconColor} />
              </View>
              <Text style={[styles.feature, { color: colors.text }]}>
                {item.text}
              </Text>
            </View>
          ))}
        </View>
      </View>

      <View style={styles.bottomSection}>
        <Pressable
          onPress={handleLogin}
          onPressIn={handlePressIn}
          disabled={isLoading}
          style={({ pressed }) => [{ opacity: pressed ? 0.9 : 1, transform: [{ scale: pressed ? 0.98 : 1 }] }]}
        >
          <LinearGradient
            colors={gradientColors}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={[
              styles.loginButton,
              isDark && {
                shadowColor: colors.accent,
                shadowOffset: { width: 0, height: 6 },
                shadowOpacity: 0.4,
                shadowRadius: 16,
                elevation: 8,
              },
            ]}
          >
            {isLoading ? (
              <ActivityIndicator
                color={fullTheme.colors.textInverse}
                size="small"
              />
            ) : (
              <>
                <Text
                  style={[
                    styles.loginButtonText,
                    { color: fullTheme.colors.textInverse },
                  ]}
                >
                  Log In with Replit
                </Text>
                <Ionicons
                  name="arrow-forward"
                  size={22}
                  color={fullTheme.colors.textInverse}
                />
              </>
            )}
          </LinearGradient>
        </Pressable>

        <Text style={[styles.footerText, { color: colors.textMuted }]}>
          Sign in with your Replit account to access your wardrobe
        </Text>
      </View>
    </View>
  );

  if (isDark) {
    return (
      <LinearGradient
        colors={["#050509", "#14121C", "#0A0A12"]}
        style={styles.gradientBackground}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
      >
        {backgroundContent}
      </LinearGradient>
    );
  }

  return backgroundContent;
}

const styles = StyleSheet.create({
  gradientBackground: {
    flex: 1,
  },
  container: {
    flex: 1,
    justifyContent: "space-between",
    paddingHorizontal: 32,
    paddingTop: 96,
    paddingBottom: 48,
  },
  content: {
    alignItems: "center",
    width: "100%",
  },
  logoContainer: {
    width: 110,
    height: 110,
    borderRadius: 32,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 32,
  },
  title: {
    fontSize: 36,
    fontWeight: "700",
    letterSpacing: -0.5,
    marginBottom: 12,
  },
  subtitle: {
    fontSize: 17,
    lineHeight: 26,
    marginBottom: 40,
    textAlign: "center",
  },
  featureList: {
    gap: 16,
    borderRadius: 24,
    padding: 24,
    width: "100%",
  },
  featureItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
  },
  featureIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    justifyContent: "center",
    alignItems: "center",
  },
  feature: {
    fontSize: 16,
    fontWeight: "500",
    flex: 1,
    lineHeight: 24,
  },
  bottomSection: {
    width: "100%",
  },
  loginButton: {
    height: 60,
    borderRadius: 28,
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
  loginButtonText: {
    fontSize: 18,
    fontWeight: "700",
    letterSpacing: 0.3,
  },
  footerText: {
    fontSize: 14,
    textAlign: "center",
    marginTop: 20,
    lineHeight: 20,
    letterSpacing: 0.1,
  },
});
