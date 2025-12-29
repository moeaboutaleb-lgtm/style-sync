import React, { useEffect } from "react";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { Ionicons } from "@expo/vector-icons";
import { BlurView } from "expo-blur";
import { Platform, StyleSheet, View, Pressable, useWindowDimensions } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withTiming,
  interpolate,
  Extrapolation,
} from "react-native-reanimated";
import HomeScreen from "@/screens/HomeScreen";
import WardrobeScreen from "@/screens/WardrobeScreen";
import GenerateScreen from "@/screens/GenerateScreen";
import CalendarScreen from "@/screens/CalendarScreen";
import ProfileScreen from "@/screens/ProfileScreen";
import { useTheme } from "@/hooks/useTheme";
import * as Haptics from "expo-haptics";

export type MainTabParamList = {
  HomeTab: undefined;
  WardrobeTab: undefined;
  StylistTab: undefined;
  CalendarTab: undefined;
  ProfileTab: undefined;
};

const Tab = createBottomTabNavigator<MainTabParamList>();

const TAB_COUNT = 5;
const TAB_BAR_HORIZONTAL_PADDING = 20;

interface AnimatedTabIconProps {
  focused: boolean;
  iconName: keyof typeof Ionicons.glyphMap;
  iconNameOutline: keyof typeof Ionicons.glyphMap;
  gradientColors: [string, string];
  inactiveColor: string;
  index: number;
}

function AnimatedTabIcon({ 
  focused, 
  iconName, 
  iconNameOutline, 
  gradientColors, 
  inactiveColor,
}: AnimatedTabIconProps) {
  const scale = useSharedValue(focused ? 1 : 0.85);
  const iconScale = useSharedValue(focused ? 1 : 1);
  const rotation = useSharedValue(0);
  const opacity = useSharedValue(focused ? 1 : 0);

  useEffect(() => {
    if (focused) {
      scale.value = withSpring(1, { damping: 12, stiffness: 180 });
      iconScale.value = withSpring(1.1, { damping: 8, stiffness: 300 });
      rotation.value = withSpring(0, { damping: 15, stiffness: 200 });
      opacity.value = withSpring(1, { damping: 15, stiffness: 200 });
      setTimeout(() => {
        iconScale.value = withSpring(1, { damping: 10, stiffness: 200 });
      }, 100);
    } else {
      scale.value = withSpring(0.85, { damping: 15, stiffness: 200 });
      iconScale.value = withSpring(1, { damping: 15, stiffness: 200 });
      opacity.value = withTiming(0, { duration: 150 });
    }
  }, [focused]);

  const containerStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const iconAnimatedStyle = useAnimatedStyle(() => ({
    transform: [
      { scale: iconScale.value },
      { rotate: `${rotation.value}deg` },
    ],
  }));

  const gradientOpacityStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
  }));

  const outlineOpacityStyle = useAnimatedStyle(() => ({
    opacity: interpolate(opacity.value, [0, 1], [1, 0], Extrapolation.CLAMP),
  }));

  return (
    <Animated.View style={[styles.iconContainer, containerStyle]}>
      <Animated.View style={[styles.gradientWrapper, gradientOpacityStyle]}>
        <LinearGradient
          colors={gradientColors}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.iconGradient}
        >
          <Animated.View style={iconAnimatedStyle}>
            <Ionicons name={iconName} size={22} color="#FFFFFF" />
          </Animated.View>
        </LinearGradient>
      </Animated.View>
      <Animated.View style={[styles.outlineWrapper, outlineOpacityStyle]}>
        <Animated.View style={iconAnimatedStyle}>
          <Ionicons name={iconNameOutline} size={24} color={inactiveColor} />
        </Animated.View>
      </Animated.View>
    </Animated.View>
  );
}

interface AnimatedLabelProps {
  label: string;
  focused: boolean;
  activeColor: string;
  inactiveColor: string;
}

function AnimatedLabel({ label, focused, activeColor, inactiveColor }: AnimatedLabelProps) {
  const opacity = useSharedValue(focused ? 1 : 0.7);
  const translateY = useSharedValue(focused ? 0 : 2);

  useEffect(() => {
    opacity.value = withSpring(focused ? 1 : 0.6, { damping: 15, stiffness: 200 });
    translateY.value = withSpring(focused ? 0 : 2, { damping: 15, stiffness: 200 });
  }, [focused]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: translateY.value }],
  }));

  return (
    <Animated.Text
      style={[
        styles.tabLabel,
        { color: focused ? activeColor : inactiveColor },
        animatedStyle,
      ]}
    >
      {label}
    </Animated.Text>
  );
}

function CustomTabBar({ state, descriptors, navigation }: any) {
  const { fullTheme, isDark } = useTheme();
  const { width: screenWidth } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  
  const tabWidth = (screenWidth - TAB_BAR_HORIZONTAL_PADDING * 2) / TAB_COUNT;
  const indicatorPosition = useSharedValue(state.index * tabWidth);

  useEffect(() => {
    indicatorPosition.value = withSpring(state.index * tabWidth, {
      damping: 15,
      stiffness: 150,
      mass: 0.8,
    });
  }, [state.index, tabWidth]);

  const indicatorStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: indicatorPosition.value }],
  }));

  const colors = {
    activeTint: isDark ? '#FFFFFF' : fullTheme.colors.text,
    inactiveTint: isDark ? 'rgba(255,255,255,0.5)' : fullTheme.colors.textMuted,
    gradientStart: isDark ? '#A855F7' : fullTheme.colors.accent,
    gradientEnd: isDark ? '#EC4899' : fullTheme.colors.accentSecondary,
    indicatorBg: isDark ? 'rgba(168,85,247,0.15)' : 'rgba(92,107,94,0.1)',
    tabBarBg: isDark 
      ? Platform.select({ ios: "transparent", android: "rgba(5,5,9,0.98)" })
      : Platform.select({ ios: "transparent", android: fullTheme.colors.backgroundPrimary }),
    blurBg: isDark ? "rgba(5,5,9,0.75)" : "rgba(255,255,255,0.85)",
  };

  const tabIcons: { [key: string]: { filled: keyof typeof Ionicons.glyphMap; outline: keyof typeof Ionicons.glyphMap } } = {
    HomeTab: { filled: "home", outline: "home-outline" },
    WardrobeTab: { filled: "shirt", outline: "shirt-outline" },
    StylistTab: { filled: "sparkles", outline: "sparkles-outline" },
    CalendarTab: { filled: "calendar", outline: "calendar-outline" },
    ProfileTab: { filled: "person", outline: "person-outline" },
  };

  const tabLabels: { [key: string]: string } = {
    HomeTab: "Home",
    WardrobeTab: "Wardrobe",
    StylistTab: "Stylist",
    CalendarTab: "Calendar",
    ProfileTab: "Profile",
  };

  const triggerHaptic = () => {
    if (Platform.OS !== 'web') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
  };

  return (
    <View style={[styles.tabBarWrapper, { height: 64 + Math.max(insets.bottom, Platform.OS === "ios" ? 24 : 8) }]}>
      {Platform.OS === "ios" ? (
        <BlurView
          intensity={90}
          tint={isDark ? "dark" : "light"}
          style={[StyleSheet.absoluteFill, styles.blurView, { backgroundColor: colors.blurBg }]}
        />
      ) : (
        <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.tabBarBg }]} />
      )}
      
      <View style={[styles.tabBarContent, { paddingBottom: Math.max(insets.bottom, Platform.OS === "ios" ? 24 : 8) }]}>
        <Animated.View style={[styles.indicator, { width: tabWidth }, indicatorStyle]}>
          <View style={[styles.indicatorPill, { width: tabWidth - 8, backgroundColor: colors.indicatorBg }]} />
        </Animated.View>

        {state.routes.map((route: any, index: number) => {
          const isFocused = state.index === index;
          const icons = tabIcons[route.name];
          const label = tabLabels[route.name];

          const onPress = () => {
            triggerHaptic();
            const event = navigation.emit({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            });

            if (!isFocused && !event.defaultPrevented) {
              navigation.navigate(route.name);
            }
          };

          return (
            <Pressable
              key={route.key}
              onPress={onPress}
              style={styles.tabButton}
            >
              <AnimatedTabIcon
                focused={isFocused}
                iconName={icons.filled}
                iconNameOutline={icons.outline}
                gradientColors={[colors.gradientStart, colors.gradientEnd]}
                inactiveColor={colors.inactiveTint}
                index={index}
              />
              <AnimatedLabel
                label={label}
                focused={isFocused}
                activeColor={colors.activeTint}
                inactiveColor={colors.inactiveTint}
              />
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export default function MainTabNavigator() {
  return (
    <Tab.Navigator
      initialRouteName="HomeTab"
      tabBar={(props) => <CustomTabBar {...props} />}
      screenOptions={{
        headerShown: false,
      }}
    >
      <Tab.Screen name="HomeTab" component={HomeScreen} />
      <Tab.Screen name="WardrobeTab" component={WardrobeScreen} />
      <Tab.Screen name="StylistTab" component={GenerateScreen} />
      <Tab.Screen name="CalendarTab" component={CalendarScreen} />
      <Tab.Screen name="ProfileTab" component={ProfileScreen} />
    </Tab.Navigator>
  );
}

const styles = StyleSheet.create({
  tabBarWrapper: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    borderTopWidth: 0,
  },
  blurView: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    overflow: 'hidden',
  },
  tabBarContent: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: TAB_BAR_HORIZONTAL_PADDING,
    paddingTop: 8,
  },
  indicator: {
    position: "absolute",
    top: 6,
    left: TAB_BAR_HORIZONTAL_PADDING,
    height: 56,
    justifyContent: "center",
    alignItems: "center",
  },
  indicatorPill: {
    height: 52,
    borderRadius: 18,
  },
  tabButton: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    height: 56,
    gap: 4,
  },
  iconContainer: {
    width: 44,
    height: 44,
    justifyContent: "center",
    alignItems: "center",
  },
  gradientWrapper: {
    position: "absolute",
    width: 44,
    height: 44,
    justifyContent: "center",
    alignItems: "center",
  },
  outlineWrapper: {
    position: "absolute",
    width: 44,
    height: 44,
    justifyContent: "center",
    alignItems: "center",
  },
  iconGradient: {
    width: 44,
    height: 44,
    borderRadius: 16,
    justifyContent: "center",
    alignItems: "center",
    shadowColor: '#A855F7',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 12,
    elevation: 6,
  },
  tabLabel: {
    fontSize: 10,
    fontWeight: "600",
    letterSpacing: 0.2,
    marginTop: 2,
  },
});
