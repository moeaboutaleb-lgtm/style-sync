import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Alert,
  Animated,
  Dimensions,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useNavigation, CommonActions } from '@react-navigation/native';
import { signIn, signUp } from '../lib/authClient';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/hooks/useTheme';
import {
  AnimatedWaveBackground,
  FloatingInput,
  PremiumButton,
} from '../components/premium';

const { height } = Dimensions.get('window');

export default function LoginScreen() {
  const [isLoading, setIsLoading] = useState(false);
  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const navigation = useNavigation();
  const { fullTheme, isDark } = useTheme();

  const colors = {
    background: fullTheme.colors.backgroundRoot,
    backgroundGradientStart: fullTheme.colors.backgroundGradientStart,
    backgroundGradientEnd: fullTheme.colors.backgroundGradientEnd,
    text: fullTheme.colors.text,
    textSecondary: fullTheme.colors.textSecondary,
    textMuted: fullTheme.colors.textMuted,
    accent: fullTheme.colors.accent,
    accentSecondary: fullTheme.colors.accentSecondary,
    accentLight: fullTheme.colors.accentLight,
    cardBg: fullTheme.colors.surfaceCard,
    border: fullTheme.colors.border,
    error: fullTheme.colors.error,
  };

  const waveColors: [string, string] = isDark
    ? ['#A855F7', '#EC4899']
    : ['#5C6B5E', '#8B7355'];

  const gradientColors: [string, string] = isDark
    ? ['#A855F7', '#EC4899']
    : [colors.accent, colors.accentSecondary];

  const handleAuth = async () => {
    if (!email.trim()) {
      Alert.alert('Error', 'Please enter your email address.');
      return;
    }
    if (!password.trim()) {
      Alert.alert('Error', 'Please enter your password.');
      return;
    }
    if (password.length < 6) {
      Alert.alert('Error', 'Password must be at least 6 characters long.');
      return;
    }

    setIsLoading(true);
    try {
      const result = isSignUp
        ? await signUp(email.trim(), password)
        : await signIn(email.trim(), password);

      if (result.success) {
        if (isSignUp) {
          Alert.alert(
            'Account Created',
            'Your account has been created successfully!',
            [
              {
                text: 'OK',
                onPress: () => setIsSignUp(false),
              },
            ]
          );
        } else {
          await new Promise((resolve) => setTimeout(resolve, 200));
          navigation.dispatch(
            CommonActions.reset({
              index: 0,
              routes: [{ name: 'Main' }],
            })
          );
        }
      } else {
        Alert.alert(
          isSignUp ? 'Sign Up Failed' : 'Login Failed',
          result.error || 'Please try again.'
        );
      }
    } catch (error) {
      console.error('Auth error:', error);
      Alert.alert('Error', 'An unexpected error occurred. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const featureItems = [
    {
      icon: 'sparkles-outline' as const,
      text: 'AI-Powered Outfit Suggestions',
      color: colors.accent,
    },
    {
      icon: 'shirt-outline' as const,
      text: 'Smart Wardrobe Management',
      color: colors.accentSecondary,
    },
    {
      icon: 'calendar-outline' as const,
      text: 'Daily Style Calendar',
      color: fullTheme.colors.info,
    },
  ];

  return (
    <View style={styles.container}>
      {/* Animated Background */}
      <LinearGradient
        colors={[colors.backgroundGradientStart, colors.backgroundGradientEnd]}
        style={StyleSheet.absoluteFill}
      />
      <AnimatedWaveBackground colors={waveColors} duration={7000} />

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.keyboardView}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Logo & Branding */}
          <View style={styles.header}>
            <View
              style={[
                styles.logoContainer,
                { backgroundColor: colors.accentLight },
              ]}
            >
              <Ionicons name="sparkles" size={48} color={colors.accent} />
            </View>
            <Text style={[styles.title, { color: colors.text }]}>
              StyleSync
            </Text>
            <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
              Your AI-Powered Style Assistant
            </Text>
          </View>

          {/* Auth Form Card */}
          <View
            style={[
              styles.formCard,
              {
                backgroundColor: isDark
                  ? 'rgba(255,255,255,0.06)'
                  : 'rgba(255,255,255,0.9)',
                borderColor: isDark ? colors.border : 'transparent',
              },
            ]}
          >
            <Text
              style={[
                styles.formTitle,
                { color: colors.text, marginBottom: 24 },
              ]}
            >
              {isSignUp ? 'Create Account' : 'Welcome Back'}
            </Text>

            <FloatingInput
              label="Email"
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              textContentType="emailAddress"
              colors={colors}
              accessibilityLabel="Email address input"
              accessibilityHint="Enter your email address"
            />

            <FloatingInput
              label="Password"
              value={password}
              onChangeText={setPassword}
              isPassword
              showPassword={showPassword}
              onTogglePassword={() => setShowPassword(!showPassword)}
              autoCapitalize="none"
              autoCorrect={false}
              textContentType={isSignUp ? 'newPassword' : 'password'}
              colors={colors}
              accessibilityLabel="Password input"
              accessibilityHint="Enter your password"
            />

            <PremiumButton
              title={isSignUp ? 'Create Account' : 'Sign In'}
              onPress={handleAuth}
              loading={isLoading}
              gradientColors={gradientColors}
              style={{ marginTop: 8 }}
              accessibilityLabel={isSignUp ? 'Create account button' : 'Sign in button'}
              accessibilityHint={isSignUp ? 'Tap to create a new account' : 'Tap to sign in to your account'}
            />

            <View style={styles.toggleContainer}>
              <Text style={[styles.toggleText, { color: colors.textSecondary }]}>
                {isSignUp
                  ? 'Already have an account?'
                  : "Don't have an account?"}
              </Text>
              <Text
                style={[styles.toggleLink, { color: colors.accent }]}
                onPress={() => {
                  setIsSignUp(!isSignUp);
                  setPassword('');
                }}
              >
                {isSignUp ? 'Sign In' : 'Sign Up'}
              </Text>
            </View>
          </View>

          {/* Features */}
          <View style={styles.features}>
            {featureItems.map((item, index) => (
              <View key={index} style={styles.featureItem}>
                <View
                  style={[
                    styles.featureIconContainer,
                    {
                      backgroundColor: isDark
                        ? 'rgba(255,255,255,0.05)'
                        : 'rgba(0,0,0,0.03)',
                    },
                  ]}
                >
                  <Ionicons name={item.icon} size={20} color={item.color} />
                </View>
                <Text style={[styles.featureText, { color: colors.textSecondary }]}>
                  {item.text}
                </Text>
              </View>
            ))}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  keyboardView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 24,
    paddingTop: height > 700 ? 80 : 40,
    paddingBottom: 40,
  },
  header: {
    alignItems: 'center',
    marginBottom: 40,
  },
  logoContainer: {
    width: 96,
    height: 96,
    borderRadius: 28,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 24,
  },
  title: {
    fontSize: 40,
    fontWeight: '700',
    letterSpacing: -1,
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    textAlign: 'center',
    letterSpacing: 0.2,
  },
  formCard: {
    borderRadius: 32,
    padding: 28,
    marginBottom: 32,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.1,
    shadowRadius: 24,
    elevation: 8,
  },
  formTitle: {
    fontSize: 24,
    fontWeight: '700',
    letterSpacing: -0.5,
  },
  toggleContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 20,
    gap: 6,
  },
  toggleText: {
    fontSize: 14,
  },
  toggleLink: {
    fontSize: 14,
    fontWeight: '600',
  },
  features: {
    gap: 16,
  },
  featureItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  featureIconContainer: {
    width: 40,
    height: 40,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  featureText: {
    fontSize: 14,
    flex: 1,
  },
});
