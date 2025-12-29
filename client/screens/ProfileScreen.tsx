import React, { useCallback, useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  ScrollView,
  Alert,
  Switch,
  Animated,
  Platform,
  AccessibilityInfo,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { useNavigation, CommonActions, useFocusEffect } from '@react-navigation/native';
import { checkAuthStatus, logout, getUser } from '../lib/authClient';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/hooks/useTheme';
import { BreathingGradient } from '../components/premium/BreathingGradient';

const AnimatedCard: React.FC<{
  children: React.ReactNode;
  delay: number;
  style?: any;
}> = React.memo(({ children, delay, style }) => {
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(20)).current;
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    // Check for reduced motion preference
    AccessibilityInfo.isReduceMotionEnabled().then((enabled) => {
      setReduceMotion(enabled);
    });
  }, []);

  useEffect(() => {
    if (reduceMotion) {
      // Skip animation if reduced motion is enabled
      fadeAnim.setValue(1);
      slideAnim.setValue(0);
      return;
    }

    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 600,
        delay,
        useNativeDriver: true,
      }),
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 600,
        delay,
        useNativeDriver: true,
      }),
    ]).start();
  }, [reduceMotion]);

  return (
    <Animated.View
      style={[
        {
          opacity: fadeAnim,
          transform: [{ translateY: slideAnim }],
        },
        style,
      ]}
    >
      {children}
    </Animated.View>
  );
});

const StatCounter: React.FC<{
  value: number;
  label: string;
  color: string;
  delay: number;
}> = React.memo(({ value, label, color, delay }) => {
  const countAnim = useRef(new Animated.Value(0)).current;
  const [displayValue, setDisplayValue] = useState(0);
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    // Check for reduced motion preference
    AccessibilityInfo.isReduceMotionEnabled().then((enabled) => {
      setReduceMotion(enabled);
    });
  }, []);

  useEffect(() => {
    if (reduceMotion) {
      // Skip animation if reduced motion is enabled
      setDisplayValue(value);
      return;
    }

    countAnim.addListener(({ value: animValue }) => {
      setDisplayValue(Math.floor(animValue));
    });

    Animated.timing(countAnim, {
      toValue: value,
      duration: 1000,
      delay,
      useNativeDriver: false,
    }).start();

    return () => {
      countAnim.removeAllListeners();
    };
  }, [value, reduceMotion]);

  return (
    <View style={styles.statItem}>
      <Text style={[styles.statValue, { color }]}>{displayValue}</Text>
      <Text style={[styles.statLabel, { color }]}>{label}</Text>
    </View>
  );
});

export default function ProfileScreen() {
  const navigation = useNavigation<any>();
  const [isLoading, setIsLoading] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [user, setUser] = useState<any>(null);
  const { themeName, setThemeName, fullTheme, isDark } = useTheme();

  const avatarScale = useRef(new Animated.Value(0)).current;

  useFocusEffect(
    useCallback(() => {
      checkAuth();
    }, [])
  );

  const checkAuth = async () => {
    setIsLoading(true);
    const authenticated = await checkAuthStatus();
    setIsAuthenticated(authenticated);

    if (authenticated) {
      const userData = await getUser();
      setUser(userData);
      
      // Animate avatar on load
      Animated.spring(avatarScale, {
        toValue: 1,
        tension: 50,
        friction: 7,
        useNativeDriver: true,
      }).start();
    }

    setIsLoading(false);
  };

  const handleLogout = async () => {
    Alert.alert('Log Out', 'Are you sure you want to log out?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Log Out',
        style: 'destructive',
        onPress: async () => {
          await logout();
          navigation.dispatch(
            CommonActions.reset({
              index: 0,
              routes: [{ name: 'Login' }],
            })
          );
        },
      },
    ]);
  };

  const handleMenuPress = (callback?: () => void) => {
    if (Platform.OS !== 'web') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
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
    border: fullTheme.colors.border,
    info: fullTheme.colors.info,
    infoLight: fullTheme.colors.infoLight,
    warning: fullTheme.colors.warning,
    warningLight: fullTheme.colors.warningLight,
    error: fullTheme.colors.error,
    errorLight: fullTheme.colors.errorLight,
  };

  const cardShadow = isDark
    ? {}
    : {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.08,
        shadowRadius: 12,
        elevation: 4,
      };

  if (isLoading) {
    return (
      <View
        style={[styles.loadingContainer, { backgroundColor: colors.background }]}
      >
        <ActivityIndicator size="large" color={colors.accent} />
        <Text style={[styles.loadingText, { color: colors.textSecondary }]}>
          Loading...
        </Text>
      </View>
    );
  }

  if (!isAuthenticated) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <View style={styles.content}>
          <View
            style={[styles.iconContainer, { backgroundColor: colors.accentLight }]}
          >
            <Ionicons name="person" size={48} color={colors.accent} />
          </View>
          <Text style={[styles.title, { color: colors.text }]}>Profile</Text>
          <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
            Log in to view your profile
          </Text>
          <TouchableOpacity
            style={[styles.loginButton]}
            onPress={() => navigation.navigate('Login')}
            accessibilityLabel="Go to login"
            accessibilityHint="Navigate to the login screen"
            accessibilityRole="button"
          >
            <LinearGradient
              colors={isDark ? ['#A855F7', '#EC4899'] : [colors.accent, colors.accentSecondary]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.loginButtonGradient}
            >
              <Text style={styles.loginButtonText}>Go to Login</Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  const menuItems = [
    {
      icon: 'person-outline',
      title: 'Edit Profile',
      description: 'Update your information',
      bgColor: colors.accentLight,
      iconColor: colors.accent,
      onPress: () => {},
    },
    {
      icon: 'notifications-outline',
      title: 'Notifications',
      description: 'Manage your preferences',
      bgColor: colors.infoLight,
      iconColor: colors.info,
      onPress: () => {},
    },
    {
      icon: 'help-circle-outline',
      title: 'Help & Support',
      description: 'Get help with the app',
      bgColor: colors.warningLight,
      iconColor: colors.warning,
      onPress: () => {},
    },
    {
      icon: 'analytics-outline',
      title: 'Wardrobe Analytics',
      description: 'View your style insights',
      bgColor: colors.accentLight,
      iconColor: colors.accent,
      onPress: () => navigation.navigate('Analytics'),
    },
  ];

  const renderContent = () => (
    <>
      {/* Hero Section with Breathing Gradient */}
      <View style={styles.heroSection}>
        <BreathingGradient
          colors={
            isDark
              ? ['#050509', '#14121C', '#1A0F2E']
              : [colors.backgroundGradientStart, colors.backgroundGradientEnd]
          }
        />
        
        <AnimatedCard delay={0} style={styles.heroContent}>
          {/* Avatar with Pulse Animation */}
          <Animated.View
            style={[
              styles.avatarContainer,
              {
                transform: [{ scale: avatarScale }],
              },
            ]}
          >
            <LinearGradient
              colors={isDark ? ['#A855F7', '#EC4899'] : [colors.accent, colors.accentSecondary]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.avatarGradient}
            >
              <View style={styles.avatarInner}>
                <Ionicons name="person" size={56} color="#FFFFFF" />
              </View>
            </LinearGradient>
          </Animated.View>

          <Text style={[styles.userName, { color: colors.text }]}>
            {user?.firstName || user?.email?.split('@')[0] || 'Stylist'}
          </Text>
          {user?.email ? (
            <Text style={[styles.userEmail, { color: colors.textSecondary }]}>
              {user.email}
            </Text>
          ) : null}

          {/* Stats with Count-up Animation */}
          <View style={styles.statsRow}>
            <StatCounter
              value={0}
              label="Outfits"
              color={colors.text}
              delay={200}
            />
            <View
              style={[
                styles.statDivider,
                { backgroundColor: isDark ? colors.border : 'rgba(0,0,0,0.1)' },
              ]}
            />
            <StatCounter
              value={0}
              label="Favorites"
              color={colors.text}
              delay={400}
            />
            <View
              style={[
                styles.statDivider,
                { backgroundColor: isDark ? colors.border : 'rgba(0,0,0,0.1)' },
              ]}
            />
            <StatCounter
              value={0}
              label="Items"
              color={colors.text}
              delay={600}
            />
          </View>
        </AnimatedCard>
      </View>

      {/* Settings Section */}
      <View style={styles.menuSection}>
        <Text style={[styles.menuSectionTitle, { color: colors.textSecondary }]}>
          Settings
        </Text>

        {menuItems.map((item, index) => (
          <AnimatedCard key={index} delay={100 * (index + 1)}>
            <TouchableOpacity
              style={[
                styles.menuItem,
                {
                  backgroundColor: colors.cardBg,
                  borderColor: isDark ? colors.border : 'transparent',
                  borderWidth: isDark ? 1 : 0,
                },
                cardShadow,
              ]}
              onPress={() => handleMenuPress(item.onPress)}
              activeOpacity={0.7}
              accessibilityLabel={item.title}
              accessibilityHint={item.description}
              accessibilityRole="button"
            >
              <View style={[styles.menuIconBg, { backgroundColor: item.bgColor }]}>
                <Ionicons name={item.icon as any} size={22} color={item.iconColor} />
              </View>
              <View style={styles.menuItemContent}>
                <Text style={[styles.menuItemTitle, { color: colors.text }]}>
                  {item.title}
                </Text>
                <Text style={[styles.menuItemDesc, { color: colors.textSecondary }]}>
                  {item.description}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color={colors.textMuted} />
            </TouchableOpacity>
          </AnimatedCard>
        ))}

        {/* Theme Toggle Card */}
        <AnimatedCard delay={500}>
          <View
            style={[
              styles.menuItem,
              {
                backgroundColor: colors.cardBg,
                borderColor: isDark ? colors.border : 'transparent',
                borderWidth: isDark ? 1 : 0,
              },
              cardShadow,
            ]}
          >
            <View
              style={[
                styles.menuIconBg,
                { backgroundColor: colors.accentSecondaryLight },
              ]}
            >
              <Ionicons
                name={isDark ? 'moon' : 'sunny'}
                size={22}
                color={colors.accentSecondary}
              />
            </View>
            <View style={styles.menuItemContent}>
              <Text style={[styles.menuItemTitle, { color: colors.text }]}>
                Theme
              </Text>
              <Text style={[styles.menuItemDesc, { color: colors.textSecondary }]}>
                {themeName === 'midnight' ? 'Midnight (Dark)' : 'Quiet Luxury (Light)'}
              </Text>
            </View>
            <Switch
              value={themeName === 'quietLuxury'}
              onValueChange={(value) => {
                if (Platform.OS !== 'web') {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                }
                setThemeName?.(value ? 'quietLuxury' : 'midnight');
              }}
              trackColor={{
                false: isDark ? 'rgba(255,255,255,0.2)' : '#E5E5E0',
                true: colors.accent,
              }}
              thumbColor="#FFFFFF"
              ios_backgroundColor={isDark ? 'rgba(255,255,255,0.2)' : '#E5E5E0'}
              accessibilityLabel="Theme toggle"
              accessibilityHint={`Switch between Midnight and Quiet Luxury themes. Currently ${themeName === 'midnight' ? 'Midnight' : 'Quiet Luxury'}`}
              accessibilityRole="switch"
            />
          </View>
        </AnimatedCard>
      </View>

      {/* Account Section */}
      <View style={styles.menuSection}>
        <Text style={[styles.menuSectionTitle, { color: colors.textSecondary }]}>
          Account
        </Text>

        <AnimatedCard delay={600}>
          <TouchableOpacity
            style={[
              styles.menuItem,
              {
                backgroundColor: colors.cardBg,
                borderColor: isDark ? colors.border : 'transparent',
                borderWidth: isDark ? 1 : 0,
              },
              cardShadow,
            ]}
            onPress={() => handleMenuPress(handleLogout)}
            activeOpacity={0.7}
            accessibilityLabel="Log out"
            accessibilityHint="Sign out of your account"
            accessibilityRole="button"
          >
            <View style={[styles.menuIconBg, { backgroundColor: colors.errorLight }]}>
              <Ionicons name="log-out-outline" size={22} color={colors.error} />
            </View>
            <View style={styles.menuItemContent}>
              <Text style={[styles.menuItemTitle, { color: colors.error }]}>
                Log Out
              </Text>
              <Text style={[styles.menuItemDesc, { color: colors.textSecondary }]}>
                Sign out of your account
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color={colors.textMuted} />
          </TouchableOpacity>
        </AnimatedCard>
      </View>

      {/* Footer */}
      <View style={styles.footer}>
        <Text style={[styles.footerText, { color: colors.textSecondary }]}>
          StyleSync v1.0.0
        </Text>
        <Text style={[styles.footerSubtext, { color: colors.textMuted }]}>
          Made with AI
        </Text>
      </View>
    </>
  );

  return (
    <View style={styles.container}>
      {isDark && (
        <LinearGradient
          colors={[colors.backgroundGradientStart, colors.backgroundGradientEnd]}
          style={StyleSheet.absoluteFill}
        />
      )}
      <ScrollView
        style={[
          styles.scrollView,
          !isDark && { backgroundColor: colors.background },
        ]}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {renderContent()}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
  },
  scrollContent: {
    paddingBottom: 100,
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  iconContainer: {
    width: 100,
    height: 100,
    borderRadius: 30,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 24,
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 15,
    textAlign: 'center',
    marginBottom: 32,
  },
  loginButton: {
    borderRadius: 24,
    overflow: 'hidden',
  },
  loginButtonGradient: {
    paddingVertical: 16,
    paddingHorizontal: 40,
  },
  loginButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  heroSection: {
    paddingTop: 60,
    paddingBottom: 40,
    paddingHorizontal: 24,
    position: 'relative',
    overflow: 'hidden',
  },
  heroContent: {
    alignItems: 'center',
  },
  avatarContainer: {
    marginBottom: 20,
  },
  avatarGradient: {
    width: 120,
    height: 120,
    borderRadius: 60,
    padding: 4,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarInner: {
    width: 112,
    height: 112,
    borderRadius: 56,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  userName: {
    fontSize: 32,
    fontWeight: '700',
    marginBottom: 6,
    letterSpacing: -0.5,
  },
  userEmail: {
    fontSize: 15,
    marginBottom: 24,
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
  },
  statItem: {
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  statValue: {
    fontSize: 28,
    fontWeight: '700',
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 13,
    opacity: 0.7,
  },
  statDivider: {
    width: 1,
    height: 40,
  },
  menuSection: {
    paddingHorizontal: 24,
    paddingTop: 32,
  },
  menuSectionTitle: {
    fontSize: 13,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 1.0,
    marginBottom: 12,
    paddingLeft: 4,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 20,
    padding: 18,
    marginBottom: 12,
    gap: 14,
  },
  menuIconBg: {
    width: 48,
    height: 48,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  menuItemContent: {
    flex: 1,
  },
  menuItemTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 2,
  },
  menuItemDesc: {
    fontSize: 13,
  },
  footer: {
    alignItems: 'center',
    paddingVertical: 40,
  },
  footerText: {
    fontSize: 13,
    fontWeight: '500',
    marginBottom: 4,
  },
  footerSubtext: {
    fontSize: 11,
  },
});
