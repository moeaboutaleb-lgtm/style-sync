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
} from 'react-native';
import { useNavigation, CommonActions, useFocusEffect } from '@react-navigation/native';
import { checkAuthStatus, logout, getUser } from '../lib/authClient';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/hooks/useTheme';
import { THEMES, TYPOGRAPHY } from '@/constants/theme';

const StatItem: React.FC<{
  value: number;
  label: string;
  colors: { text: string; textSecondary: string };
}> = ({ value, label, colors }) => (
  <View style={styles.statItem}>
    <Text style={[styles.statValue, { color: colors.text }]}>{value}</Text>
    <Text style={[styles.statLabel, { color: colors.textSecondary }]}>{label.toUpperCase()}</Text>
  </View>
);

const MenuItem: React.FC<{
  icon: string;
  title: string;
  onPress: () => void;
  colors: { text: string; textSecondary: string; border: string };
  isLast?: boolean;
}> = ({ icon, title, onPress, colors, isLast }) => (
  <TouchableOpacity
    style={[
      styles.menuItem,
      { borderBottomColor: colors.border, borderBottomWidth: isLast ? 0 : 1 }
    ]}
    onPress={onPress}
    activeOpacity={0.7}
  >
    <View style={styles.menuItemLeft}>
      <Ionicons name={icon as any} size={20} color={colors.text} style={{ marginRight: 16 }} />
      <Text style={[styles.menuItemText, { color: colors.text }]}>{title.toUpperCase()}</Text>
    </View>
    <Ionicons name="chevron-forward" size={16} color={colors.textSecondary} />
  </TouchableOpacity>
);

export default function ProfileScreen() {
  const navigation = useNavigation<any>();
  const [isLoading, setIsLoading] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [user, setUser] = useState<any>(null);
  const { themeName, setThemeName, isDark } = useTheme();
  const theme = isDark ? THEMES.midnight : THEMES.quietLuxury;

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
    }
    setIsLoading(false);
  };

  const handleLogout = async () => {
    Alert.alert('Log Out', 'Proceed with account logout?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Log Out',
        style: 'destructive',
        onPress: async () => {
          await logout();
          navigation.dispatch(CommonActions.reset({ index: 0, routes: [{ name: 'Login' }] }));
        },
      },
    ]);
  };

  const colors = {
    background: theme.colors.backgroundRoot,
    text: theme.colors.text,
    textSecondary: theme.colors.textSecondary,
    border: theme.colors.border,
    accent: theme.colors.accent,
  };

  if (isLoading) {
    return (
      <View style={[styles.loadingContainer, { backgroundColor: colors.background }]}>
        <ActivityIndicator size="small" color={colors.text} />
      </View>
    );
  }

  if (!isAuthenticated) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background, justifyContent: 'center', alignItems: 'center' }]}>
        <Text style={[styles.userName, { color: colors.text, marginBottom: 16 }]}>PROFILE</Text>
        <TouchableOpacity 
          style={[styles.editorialButton, { backgroundColor: colors.text }]}
          onPress={() => navigation.navigate('Login')}
        >
          <Text style={{ color: colors.background, fontWeight: '700', letterSpacing: 2 }}>LOGIN</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        
        {/* Editorial Header */}
        <View style={styles.header}>
          <View>
            <Text style={[styles.headerTitle, { color: colors.text }]}>THE IDENTITY</Text>
            <Text style={[styles.headerSubtitle, { color: colors.textSecondary }]}>
              {user?.email || 'MEMBER ACCOUNT'}
            </Text>
          </View>
          <TouchableOpacity onPress={handleLogout}>
            <Ionicons name="log-out-outline" size={24} color={colors.text} />
          </TouchableOpacity>
        </View>

        {/* User Profile Info */}
        <View style={styles.profileInfo}>
          <Text style={[styles.userNameLarge, { color: colors.text }]}>
            {user?.firstName || user?.email?.split('@')[0] || 'Member'}
          </Text>
          <View style={[styles.nameSeparator, { backgroundColor: colors.text }]} />
          
          <View style={styles.statsRow}>
            <StatItem value={0} label="Outfits" colors={colors} />
            <View style={[styles.statDivider, { backgroundColor: colors.border }]} />
            <StatItem value={0} label="Saved" colors={colors} />
            <View style={[styles.statDivider, { backgroundColor: colors.border }]} />
            <StatItem value={0} label="Wardrobe" colors={colors} />
          </View>
        </View>

        {/* Settings Section */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>PREFERENCES</Text>
          <View style={[styles.menuList, { borderColor: colors.border }]}>
            <MenuItem icon="person-outline" title="Edit Identity" onPress={() => {}} colors={colors} />
            <MenuItem icon="notifications-outline" title="Notifications" onPress={() => {}} colors={colors} />
            
            <View style={[styles.menuItem, { borderBottomColor: colors.border, borderBottomWidth: 1 }]}>
              <View style={styles.menuItemLeft}>
                <Ionicons name={isDark ? 'moon' : 'sunny'} size={20} color={colors.text} style={{ marginRight: 16 }} />
                <Text style={[styles.menuItemText, { color: colors.text }]}>
                  {isDark ? 'MIDNIGHT MODE' : 'QUIET LUXURY'}
                </Text>
              </View>
              <Switch
                value={themeName === 'quietLuxury'}
                onValueChange={(value) => setThemeName?.(value ? 'quietLuxury' : 'midnight')}
                trackColor={{ false: colors.border, true: colors.text }}
                thumbColor="#FFFFFF"
              />
            </View>
            
            <MenuItem icon="help-circle-outline" title="Concierge & Support" onPress={() => {}} colors={colors} isLast />
          </View>
        </View>

        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>ANALYTICS</Text>
          <View style={[styles.menuList, { borderColor: colors.border }]}>
            <MenuItem icon="analytics-outline" title="Wardrobe Insights" onPress={() => navigation.navigate('Analytics')} colors={colors} isLast />
          </View>
        </View>

        <View style={styles.footer}>
          <Text style={[styles.footerTitle, { color: colors.text }]}>JUJU STUDIO</Text>
          <Text style={[styles.footerText, { color: colors.textSecondary }]}>v1.0.0 / EDITION 2025</Text>
        </View>

      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scrollContent: {
    paddingBottom: 100,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 60,
    paddingBottom: 40,
    paddingHorizontal: 24,
  },
  headerTitle: {
    fontFamily: TYPOGRAPHY.serif,
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  headerSubtitle: {
    fontSize: 10,
    fontWeight: '600',
    letterSpacing: 1.5,
    marginTop: 4,
  },
  profileInfo: {
    alignItems: 'center',
    paddingHorizontal: 24,
    marginBottom: 60,
  },
  userNameLarge: {
    fontSize: 42,
    fontFamily: TYPOGRAPHY.serif,
    letterSpacing: -1,
  },
  nameSeparator: {
    height: 1,
    width: 40,
    marginVertical: 24,
    opacity: 0.3,
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
  },
  statItem: {
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  statValue: {
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 9,
    fontWeight: '600',
    letterSpacing: 1,
  },
  statDivider: {
    width: 1,
    height: 24,
    opacity: 0.5,
  },
  section: {
    paddingHorizontal: 24,
    marginBottom: 40,
  },
  sectionTitle: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 2,
    marginBottom: 16,
    paddingLeft: 4,
  },
  menuList: {
    borderWidth: 1,
    borderRadius: 4,
    overflow: 'hidden',
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 18,
    paddingHorizontal: 20,
  },
  menuItemLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  menuItemText: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1,
  },
  editorialButton: {
    paddingHorizontal: 32,
    paddingVertical: 14,
    borderRadius: 4,
  },
  footer: {
    marginTop: 20,
    alignItems: 'center',
    paddingBottom: 40,
  },
  footerTitle: {
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 4,
    marginBottom: 6,
  },
  footerText: {
    fontSize: 9,
    fontWeight: '600',
    letterSpacing: 1,
  },
});
