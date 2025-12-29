import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useState } from "react";
import { useRouter } from "expo-router";
import { loginWithBrowser } from "../lib/authClient";
import { Ionicons } from "@expo/vector-icons";

const COLORS = {
  background: "#000000",
  cardBg: "rgba(255,255,255,0.05)",
  cardBorder: "rgba(255,255,255,0.1)",
  white: "#FFFFFF",
  gray: "#9CA3AF",
  purple: "#A855F7",
  pink: "#EC4899",
  blue: "#3B82F6",
};

export default function LoginScreen() {
  const [isLoading, setIsLoading] = useState(false);
  const router = useRouter();

  const handleLogin = async () => {
    setIsLoading(true);
    try {
      const result = await loginWithBrowser();
      
      if (result.success) {
        router.replace("/");
      } else {
        Alert.alert("Login Failed", result.error || "Please try again.");
      }
    } catch (error) {
      console.error("Login error:", error);
      Alert.alert("Error", "An unexpected error occurred. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.content}>
        <View style={styles.logoContainer}>
          <Ionicons name="sparkles" size={48} color={COLORS.purple} />
        </View>
        <Text style={styles.title}>StyleSync</Text>
        <Text style={styles.subtitle}>Your AI-Powered Outfit Creator</Text>

        <View style={styles.featureList}>
          <View style={styles.featureItem}>
            <View style={[styles.featureIcon, { backgroundColor: "rgba(168,85,247,0.2)" }]}>
              <Ionicons name="sparkles-outline" size={20} color={COLORS.purple} />
            </View>
            <Text style={styles.feature}>AI-Powered Outfit Suggestions</Text>
          </View>
          <View style={styles.featureItem}>
            <View style={[styles.featureIcon, { backgroundColor: "rgba(236,72,153,0.2)" }]}>
              <Ionicons name="shirt-outline" size={20} color={COLORS.pink} />
            </View>
            <Text style={styles.feature}>Manage Your Wardrobe</Text>
          </View>
          <View style={styles.featureItem}>
            <View style={[styles.featureIcon, { backgroundColor: "rgba(59,130,246,0.2)" }]}>
              <Ionicons name="cart-outline" size={20} color={COLORS.blue} />
            </View>
            <Text style={styles.feature}>Shop Direct from Retailers</Text>
          </View>
          <View style={styles.featureItem}>
            <View style={[styles.featureIcon, { backgroundColor: "rgba(99,102,241,0.2)" }]}>
              <Ionicons name="calendar-outline" size={20} color="#6366F1" />
            </View>
            <Text style={styles.feature}>Save Daily Outfits</Text>
          </View>
        </View>
      </View>

      <View style={styles.bottomSection}>
        <TouchableOpacity
          onPress={handleLogin}
          disabled={isLoading}
        >
          <LinearGradient
            colors={[COLORS.purple, COLORS.pink]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.loginButton}
          >
            {isLoading ? (
              <ActivityIndicator color={COLORS.white} size="small" />
            ) : (
              <>
                <Text style={styles.loginButtonText}>Log In with Replit</Text>
                <Ionicons name="arrow-forward" size={20} color={COLORS.white} />
              </>
            )}
          </LinearGradient>
        </TouchableOpacity>

        <Text style={styles.footerText}>
          Sign in with your Replit account to access your wardrobe
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
    justifyContent: "space-between",
    padding: 24,
    paddingTop: 80,
    paddingBottom: 40,
  },
  content: {
    alignItems: "center",
    width: "100%",
  },
  logoContainer: {
    width: 100,
    height: 100,
    borderRadius: 30,
    backgroundColor: "rgba(168,85,247,0.2)",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 24,
  },
  title: {
    fontSize: 42,
    fontWeight: "700",
    color: COLORS.white,
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    color: COLORS.gray,
    marginBottom: 40,
    textAlign: "center",
  },
  featureList: {
    gap: 12,
    backgroundColor: COLORS.cardBg,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    padding: 20,
    width: "100%",
  },
  featureItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  featureIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    justifyContent: "center",
    alignItems: "center",
  },
  feature: {
    fontSize: 15,
    color: COLORS.white,
    flex: 1,
  },
  bottomSection: {
    width: "100%",
  },
  loginButton: {
    paddingVertical: 16,
    borderRadius: 16,
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    shadowColor: COLORS.purple,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 5,
  },
  loginButtonText: {
    color: COLORS.white,
    fontSize: 18,
    fontWeight: "700",
  },
  footerText: {
    fontSize: 13,
    color: COLORS.gray,
    textAlign: "center",
    marginTop: 16,
  },
});
