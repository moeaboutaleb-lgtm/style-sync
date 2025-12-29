import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Alert,
  Dimensions,
  TouchableOpacity,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useNavigation, CommonActions } from '@react-navigation/native';
import { signIn, signUp } from '../lib/authClient';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/hooks/useTheme';
import {
  AnimatedWaveBackground,
  MinimalistInput,
  EditorialButton,
} from '../components/premium';
import { THEMES, TYPOGRAPHY } from '@/constants/theme';

const { width, height } = Dimensions.get('window');

export default function LoginScreen() {
  const [isLoading, setIsLoading] = useState(false);
  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const navigation = useNavigation();
  const { isDark } = useTheme();
  const theme = isDark ? THEMES.midnight : THEMES.quietLuxury;

  const colors = {
    background: theme.colors.backgroundRoot,
    text: theme.colors.text,
    textSecondary: theme.colors.textSecondary,
    border: theme.colors.border,
    error: theme.colors.error,
    accent: theme.colors.accent,
  };

  const waveColors: [string, string] = isDark
    ? ['rgba(255,255,255,0.05)', 'rgba(255,255,255,0.12)']
    : ['rgba(0,0,0,0.02)', 'rgba(0,0,0,0.08)'];

  const handleAuth = async () => {
    if (!email.trim() || !password.trim()) {
      Alert.alert('Error', 'Please fill in all fields.');
      return;
    }
    if (password.length < 6) {
      Alert.alert('Error', 'Password must be at least 6 characters.');
      return;
    }

    setIsLoading(true);
    try {
      const result = isSignUp
        ? await signUp(email.trim(), password)
        : await signIn(email.trim(), password);

      if (result.success) {
        if (isSignUp) {
          Alert.alert('Account Created', 'Success!', [{ text: 'OK', onPress: () => setIsSignUp(false) }]);
        } else {
          await new Promise((resolve) => setTimeout(resolve, 200));
          navigation.dispatch(CommonActions.reset({ index: 0, routes: [{ name: 'Main' }] }));
        }
      } else {
        Alert.alert('Error', result.error || 'Please try again.');
      }
    } catch (error) {
      Alert.alert('Error', 'An unexpected error occurred.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Editorial Hero Section */}
          <View style={styles.heroSection}>
            <AnimatedWaveBackground colors={waveColors} duration={8000} />
            <LinearGradient
              colors={[colors.background, 'transparent']}
              start={{ x: 0, y: 1 }}
              end={{ x: 0, y: 0 }}
              style={[StyleSheet.absoluteFill, { opacity: 0.6 }]}
            />
            
            <View style={styles.heroContent}>
              <Text style={[styles.logoText, { color: colors.text }]}>StyleSync</Text>
              <View style={[styles.titleSeparator, { backgroundColor: colors.text }]} />
              <Text style={[styles.heroSubtitle, { color: colors.textSecondary }]}>
                THE FUTURE OF WARDROBE INTELLIGENCE
              </Text>
            </View>
          </View>

          {/* Form Section */}
          <View style={styles.formSection}>
            <Text style={[styles.sectionHeader, { color: colors.text }]}>
              {isSignUp ? 'MEMBER REGISTRATION' : 'MEMBER ACCESS'}
            </Text>

            <MinimalistInput
              label="Email Address"
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              colors={colors}
            />

            <MinimalistInput
              label="Password"
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              autoCapitalize="none"
              autoCorrect={false}
              colors={colors}
            />

            <EditorialButton
              title={isSignUp ? 'Create Account' : 'Sign In'}
              onPress={handleAuth}
              loading={isLoading}
              backgroundColor={colors.text}
              textColor={colors.background}
              style={{ marginTop: 12 }}
            />

            <TouchableOpacity
              onPress={() => {
                setIsSignUp(!isSignUp);
                setEmail('');
                setPassword('');
              }}
              style={styles.toggleButton}
            >
              <Text style={[styles.toggleText, { color: colors.textSecondary }]}>
                {isSignUp ? 'ALREADY A MEMBER? SIGN IN' : 'NEW TO STYLESYNC? JOIN NOW'}
              </Text>
            </TouchableOpacity>

            <View style={styles.footerInfo}>
              <Text style={[styles.footerTitle, { color: colors.text }]}>JUJU STUDIO</Text>
              <Text style={[styles.footerText, { color: colors.textSecondary }]}>
                PREMIUM AI-POWERED EDITORIAL EXPERIENCE
              </Text>
            </View>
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
  scrollContent: {
    flexGrow: 1,
  },
  heroSection: {
    height: height * 0.45,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
    position: 'relative',
  },
  heroContent: {
    alignItems: 'center',
    paddingHorizontal: 40,
    zIndex: 1,
  },
  logoText: {
    fontSize: 48,
    fontFamily: TYPOGRAPHY.serif,
    letterSpacing: -1,
  },
  titleSeparator: {
    height: 1,
    width: 60,
    marginVertical: 16,
    opacity: 0.8,
  },
  heroSubtitle: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 3,
    textAlign: 'center',
  },
  formSection: {
    paddingHorizontal: 32,
    paddingTop: 40,
    paddingBottom: 60,
  },
  sectionHeader: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 2,
    marginBottom: 40,
  },
  toggleButton: {
    marginTop: 24,
    alignItems: 'center',
    paddingVertical: 12,
  },
  toggleText: {
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 1.5,
  },
  footerInfo: {
    marginTop: 60,
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: 'rgba(0,0,0,0.05)',
    paddingTop: 40,
  },
  footerTitle: {
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 4,
    marginBottom: 8,
  },
  footerText: {
    fontSize: 9,
    fontWeight: '600',
    letterSpacing: 1,
  },
});
