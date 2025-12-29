import { Tabs } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Ionicons } from "@expo/vector-icons";
import { View, StyleSheet, TouchableOpacity, Platform, Text, Animated } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { BlurView } from "expo-blur";
import { useRouter, usePathname } from "expo-router";
import { useEffect, useRef } from "react";
import { COLORS, RADIUS } from "../theme";

const queryClient = new QueryClient();

function NavItem({ 
  icon, 
  label, 
  active,
  onPress 
}: { 
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  active?: boolean;
  onPress?: () => void;
}) {
  const spinValue = useRef(new Animated.Value(0)).current;
  
  useEffect(() => {
    if (!active && label === "Wardrobe") {
      // Start animation for wardrobe icon
      spinValue.setValue(0);
      Animated.loop(
        Animated.timing(spinValue, {
          toValue: 1,
          duration: 2000,
          useNativeDriver: true,
        })
      ).start();
    } else {
      spinValue.setValue(0);
    }
  }, [active, spinValue]);

  const spin = spinValue.interpolate({
    inputRange: [0, 1],
    outputRange: ["0deg", "360deg"],
  });

  if (active) {
    return (
      <TouchableOpacity style={styles.navItem} onPress={onPress}>
        <LinearGradient
          colors={["#A855F7", "#EC4899"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.navIconActive}
        >
          <Ionicons name={icon} size={18} color="#FFFFFF" />
        </LinearGradient>
        <Text style={[styles.navLabel, { color: "#A78BFA" }]}>{label}</Text>
      </TouchableOpacity>
    );
  }
  
  const iconElement = (
    <Ionicons name={icon} size={18} color="#9CA3AF" />
  );
  
  const animatedIconElement = label === "Wardrobe" ? (
    <Animated.View style={{ transform: [{ rotate: spin }] }}>
      {iconElement}
    </Animated.View>
  ) : (
    iconElement
  );

  return (
    <TouchableOpacity style={styles.navItem} onPress={onPress}>
      <View style={styles.navIcon}>
        {animatedIconElement}
      </View>
      <Text style={styles.navLabel}>{label}</Text>
    </TouchableOpacity>
  );
}

function FloatingCameraButton() {
  const router = useRouter();
  
  return (
    <TouchableOpacity 
      onPress={() => router.push('/generate')}
      activeOpacity={0.9}
      style={styles.fabShadow}
    >
      <LinearGradient
        colors={["#A855F7", "#EC4899", "#F97316"]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.fabButton}
      >
        <Ionicons name="camera" size={24} color={COLORS.white} />
      </LinearGradient>
    </TouchableOpacity>
  );
}

function BottomNavigation() {
  const router = useRouter();
  const pathname = usePathname();

  const isActive = (route: string) => {
    if (route === "/" && pathname === "/") return true;
    if (route !== "/" && pathname.includes(route)) return true;
    return false;
  };

  return (
    <>
      <View style={styles.bottomNavWrapper}>
        <BlurView
          intensity={70}
          tint="dark"
          style={styles.bottomNav}
        >
          <View style={styles.blurBackground} />
          <NavItem 
            icon="home" 
            label="Home" 
            active={isActive("/")}
            onPress={() => router.push("/")}
          />
          <NavItem 
            icon="grid" 
            label="Wardrobe"
            active={isActive("/wardrobe")}
            onPress={() => router.push("/wardrobe")}
          />
          <NavItem 
            icon="sparkles" 
            label="Stylist"
            active={isActive("/generate")}
            onPress={() => router.push("/generate")}
          />
          <NavItem 
            icon="person" 
            label="Profile"
            active={isActive("/profile")}
            onPress={() => router.push("/profile")}
          />
        </BlurView>
      </View>
      <FloatingCameraButton />
    </>
  );
}

export default function RootLayout() {
  return (
    <QueryClientProvider client={queryClient}>
      <StatusBar style="light" />
      <View style={{ flex: 1, backgroundColor: COLORS.background }}>
        <Tabs
          screenOptions={{
            headerShown: false,
            tabBarStyle: {
              backgroundColor: "transparent",
              borderTopWidth: 0,
              position: "absolute",
              bottom: 0,
              left: 0,
              right: 0,
              paddingHorizontal: 24,
              paddingVertical: 12,
              paddingBottom: Platform.OS === 'ios' ? 28 : 16,
              height: Platform.OS === 'ios' ? 96 : 80,
            },
            tabBarActiveTintColor: COLORS.purple,
            tabBarInactiveTintColor: "#6B7280",
            tabBarLabelStyle: {
              fontSize: 11,
              fontWeight: "500",
              marginTop: 4,
            },
          }}
        >
          <Tabs.Screen
            name="index"
            options={{
              title: "Home",
              tabBarItemStyle: { display: "none" },
            }}
          />
          <Tabs.Screen
            name="wardrobe"
            options={{
              title: "Wardrobe",
              tabBarItemStyle: { display: "none" },
            }}
          />
          <Tabs.Screen
            name="generate"
            options={{
              title: "Stylist",
              tabBarItemStyle: { display: "none" },
            }}
          />
          <Tabs.Screen
            name="profile"
            options={{
              title: "Profile",
              tabBarItemStyle: { display: "none" },
            }}
          />
          <Tabs.Screen
            name="calendar"
            options={{
              href: null,
            }}
          />
          <Tabs.Screen
            name="login"
            options={{
              href: null,
            }}
          />
        </Tabs>
        <BottomNavigation />
      </View>
    </QueryClientProvider>
  );
}

const styles = StyleSheet.create({
  bottomNavWrapper: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    borderTopWidth: 1,
    borderTopColor: "rgba(255,255,255,0.1)",
    overflow: 'hidden',
  },
  bottomNav: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 24,
    paddingVertical: 16,
    paddingBottom: Platform.OS === 'ios' ? 28 : 16,
  },
  blurBackground: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.8)',
    pointerEvents: 'none',
  },
  navItem: {
    alignItems: "center",
    gap: 6,
  },
  navIcon: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: "rgba(255,255,255,0.05)",
    alignItems: "center",
    justifyContent: "center",
  },
  navIconActive: {
    width: 48,
    height: 48,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  navLabel: {
    fontSize: 12,
    color: "#9CA3AF",
    fontWeight: "500",
  },
  fabShadow: {
    position: "absolute",
    bottom: Platform.OS === 'ios' ? 140 : 132,
    right: 24,
    shadowColor: "#A855F7",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.4,
    shadowRadius: 20,
    elevation: 12,
  },
  fabButton: {
    width: 64,
    height: 64,
    borderRadius: 32,
    justifyContent: "center",
    alignItems: "center",
  },
});
