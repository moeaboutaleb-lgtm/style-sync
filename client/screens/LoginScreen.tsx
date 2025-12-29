import {
  View,
  Text,
  Pressable,
  StyleSheet,
  ActivityIndicator,
  Alert,
  Platform,
  TextInput,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useState } from "react";
import { useNavigation, CommonActions } from "@react-navigation/native";
import { signIn, signUp } from "../lib/authClient";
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
  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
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

  const handleAuth = async () => {
    // #region agent log
    fetch('http://127.0.0.1:7242/ingest/f184a689-4533-426d-9e44-f9d9f816a66b',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'LoginScreen.tsx:57',message:'handleAuth entry',data:{isSignUp,emailLength:email.length,passwordLength:password.length},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'A'})}).catch(()=>{});
    // #endregion
    // Validate inputs
    if (!email.trim()) {
      // #region agent log
      fetch('http://127.0.0.1:7242/ingest/f184a689-4533-426d-9e44-f9d9f816a66b',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'LoginScreen.tsx:61',message:'Validation failed - no email',data:{},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'A'})}).catch(()=>{});
      // #endregion
      Alert.alert("Error", "Please enter your email address.");
      return;
    }
    if (!password.trim()) {
      // #region agent log
      fetch('http://127.0.0.1:7242/ingest/f184a689-4533-426d-9e44-f9d9f816a66b',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'LoginScreen.tsx:65',message:'Validation failed - no password',data:{},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'A'})}).catch(()=>{});
      // #endregion
      Alert.alert("Error", "Please enter your password.");
      return;
    }
    if (password.length < 6) {
      // #region agent log
      fetch('http://127.0.0.1:7242/ingest/f184a689-4533-426d-9e44-f9d9f816a66b',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'LoginScreen.tsx:69',message:'Validation failed - password too short',data:{passwordLength:password.length},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'A'})}).catch(()=>{});
      // #endregion
      Alert.alert("Error", "Password must be at least 6 characters long.");
      return;
    }

    triggerHaptic(Haptics.ImpactFeedbackStyle.Medium);
    setIsLoading(true);
    // #region agent log
    fetch('http://127.0.0.1:7242/ingest/f184a689-4533-426d-9e44-f9d9f816a66b',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'LoginScreen.tsx:75',message:'Before auth API call',data:{isSignUp,email:email.trim().substring(0,20)},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'B'})}).catch(()=>{});
    // #endregion
    try {
      const result = isSignUp
        ? await signUp(email.trim(), password)
        : await signIn(email.trim(), password);

      // #region agent log
      fetch('http://127.0.0.1:7242/ingest/f184a689-4533-426d-9e44-f9d9f816a66b',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'LoginScreen.tsx:79',message:'Auth API result received',data:{success:result.success,hasError:!!result.error,errorMessage:result.error},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'B'})}).catch(()=>{});
      // #endregion

      if (result.success) {
        triggerNotification(Haptics.NotificationFeedbackType.Success);
        if (isSignUp) {
          // #region agent log
          fetch('http://127.0.0.1:7242/ingest/f184a689-4533-426d-9e44-f9d9f816a66b',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'LoginScreen.tsx:86',message:'Sign up success',data:{},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'B'})}).catch(()=>{});
          // #endregion
          Alert.alert(
            "Account Created",
            "Your account has been created successfully!",
            [
              {
                text: "OK",
                onPress: () => setIsSignUp(false),
              },
            ]
          );
        } else {
          // #region agent log
          fetch('http://127.0.0.1:7242/ingest/f184a689-4533-426d-9e44-f9d9f816a66b',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'LoginScreen.tsx:95',message:'Sign in success - waiting for session to persist',data:{},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'B'})}).catch(()=>{});
          // #endregion
          // Small delay to ensure session is persisted to SecureStore
          await new Promise(resolve => setTimeout(resolve, 200));
          // #region agent log
          fetch('http://127.0.0.1:7242/ingest/f184a689-4533-426d-9e44-f9d9f816a66b',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'LoginScreen.tsx:100',message:'Sign in success - navigating',data:{},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'B'})}).catch(()=>{});
          // #endregion
          navigation.dispatch(
            CommonActions.reset({
              index: 0,
              routes: [{ name: "Main" }],
            })
          );
        }
      } else {
        // #region agent log
        fetch('http://127.0.0.1:7242/ingest/f184a689-4533-426d-9e44-f9d9f816a66b',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'LoginScreen.tsx:105',message:'Auth failed',data:{error:result.error},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'B'})}).catch(()=>{});
        // #endregion
        triggerNotification(Haptics.NotificationFeedbackType.Error);
        Alert.alert(
          isSignUp ? "Sign Up Failed" : "Login Failed",
          result.error || "Please try again."
        );
      }
    } catch (error) {
      // #region agent log
      fetch('http://127.0.0.1:7242/ingest/f184a689-4533-426d-9e44-f9d9f816a66b',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'LoginScreen.tsx:113',message:'Auth exception',data:{errorMessage:error instanceof Error ? error.message : String(error)},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'C'})}).catch(()=>{});
      // #endregion
      console.error("Auth error:", error);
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

        <Text style={[styles.title, { color: colors.text }]}>JUJU</Text>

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
        <View
          style={[
            styles.formContainer,
            {
              backgroundColor: colors.cardBg,
              borderColor: colors.cardBorder,
              borderWidth: isDark ? 1 : 0,
            },
            cardShadow,
          ]}
        >
          <TextInput
            style={[
              styles.input,
              {
                backgroundColor: isDark
                  ? "rgba(255,255,255,0.05)"
                  : fullTheme.colors.backgroundRoot,
                color: colors.text,
                borderColor: isDark ? colors.cardBorder : "transparent",
              },
            ]}
            placeholder="Email"
            placeholderTextColor={colors.textMuted}
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="email-address"
            textContentType="emailAddress"
            editable={!isLoading}
          />
          <View style={styles.passwordContainer}>
            <TextInput
              style={[
                styles.input,
                styles.passwordInput,
                {
                  backgroundColor: isDark
                    ? "rgba(255,255,255,0.05)"
                    : fullTheme.colors.backgroundRoot,
                  color: colors.text,
                  borderColor: isDark ? colors.cardBorder : "transparent",
                },
              ]}
              placeholder="Password"
              placeholderTextColor={colors.textMuted}
              value={password}
              onChangeText={setPassword}
              secureTextEntry={!showPassword}
              autoCapitalize="none"
              autoCorrect={false}
              textContentType={isSignUp ? "newPassword" : "password"}
              editable={!isLoading}
            />
            <Pressable
              onPress={() => setShowPassword(!showPassword)}
              style={styles.eyeButton}
            >
              <Ionicons
                name={showPassword ? "eye-off-outline" : "eye-outline"}
                size={20}
                color={colors.textMuted}
              />
            </Pressable>
          </View>
        </View>

        <Pressable
          onPress={handleAuth}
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
                  {isSignUp ? "Create Account" : "Sign In"}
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

        <Pressable
          onPress={() => {
            setIsSignUp(!isSignUp);
            setPassword("");
          }}
          style={styles.toggleAuthButton}
        >
          <Text style={[styles.toggleAuthText, { color: colors.textSecondary }]}>
            {isSignUp
              ? "Already have an account? Sign In"
              : "Don't have an account? Sign Up"}
          </Text>
        </Pressable>

        <Text style={[styles.footerText, { color: colors.textMuted }]}>
          {isSignUp
            ? "Create an account to access your wardrobe and start creating outfits"
            : "Sign in to access your wardrobe and start creating outfits"}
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
  formContainer: {
    width: "100%",
    borderRadius: 24,
    padding: 20,
    gap: 16,
    marginBottom: 20,
  },
  input: {
    height: 56,
    borderRadius: 16,
    paddingHorizontal: 20,
    fontSize: 16,
    borderWidth: 1,
  },
  passwordContainer: {
    position: "relative",
  },
  passwordInput: {
    paddingRight: 50,
  },
  eyeButton: {
    position: "absolute",
    right: 16,
    top: 18,
    padding: 4,
  },
  toggleAuthButton: {
    marginTop: 16,
    paddingVertical: 8,
  },
  toggleAuthText: {
    fontSize: 15,
    textAlign: "center",
    fontWeight: "500",
  },
});
