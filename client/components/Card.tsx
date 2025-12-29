import React from "react";
import { StyleSheet, Pressable, ViewStyle, View, Platform } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  WithSpringConfig,
} from "react-native-reanimated";
import * as Haptics from "expo-haptics";

import { ThemedText } from "@/components/ThemedText";
import { useTheme } from "@/hooks/useTheme";

const triggerHaptic = (style: Haptics.ImpactFeedbackStyle = Haptics.ImpactFeedbackStyle.Light) => {
  if (Platform.OS !== 'web') {
    Haptics.impactAsync(style);
  }
};

interface CardProps {
  elevation?: number;
  title?: string;
  description?: string;
  children?: React.ReactNode;
  onPress?: () => void;
  style?: ViewStyle;
  noPadding?: boolean;
  variant?: 'default' | 'image' | 'minimal';
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export function Card({
  elevation = 1,
  title,
  description,
  children,
  onPress,
  style,
  noPadding = false,
  variant = 'default',
}: CardProps) {
  const { fullTheme, isDark } = useTheme();
  const scale = useSharedValue(1);

  const springConfig: WithSpringConfig = fullTheme.motion.springLuxury || {
    damping: fullTheme.motion.spring.damping,
    mass: fullTheme.motion.spring.mass,
    stiffness: fullTheme.motion.spring.stiffness,
  };

  const getBackgroundColor = () => {
    if (variant === 'image') {
      return 'transparent';
    }
    if (isDark) {
      switch (elevation) {
        case 1: return fullTheme.colors.backgroundPrimary;
        case 2: return fullTheme.colors.backgroundSecondary;
        case 3: return fullTheme.colors.backgroundTertiary;
        default: return fullTheme.colors.backgroundRoot;
      }
    } else {
      return fullTheme.colors.surfaceCard;
    }
  };

  const getShadow = () => {
    if (isDark || variant === 'image') {
      return {};
    }
    switch (elevation) {
      case 1: return fullTheme.shadows.sm;
      case 2: return fullTheme.shadows.md;
      case 3: return fullTheme.shadows.lg;
      default: return fullTheme.shadows.none;
    }
  };

  const getBorder = () => {
    if (variant === 'image') {
      return {};
    }
    if (isDark) {
      return {
        borderWidth: 1,
        borderColor: fullTheme.colors.border,
      };
    }
    return {};
  };

  const getRadius = () => {
    if (variant === 'image') {
      return fullTheme.borderRadius.xl;
    }
    return fullTheme.borderRadius['2xl'];
  };

  const getPadding = () => {
    if (noPadding || variant === 'image') {
      return 0;
    }
    if (variant === 'minimal') {
      return fullTheme.spacing.lg;
    }
    return fullTheme.spacing.xl;
  };

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const handlePressIn = () => {
    if (onPress) {
      scale.value = withSpring(0.97, springConfig);
    }
  };

  const handlePressOut = () => {
    if (onPress) {
      scale.value = withSpring(1, springConfig);
    }
  };

  const handlePress = () => {
    if (onPress) {
      triggerHaptic(Haptics.ImpactFeedbackStyle.Light);
      onPress();
    }
  };

  const cardStyle = [
    {
      padding: getPadding(),
      borderRadius: getRadius(),
      backgroundColor: getBackgroundColor(),
      overflow: 'hidden' as const,
      ...getBorder(),
      ...getShadow(),
    },
    animatedStyle,
    style,
  ];

  if (onPress) {
    return (
      <AnimatedPressable
        onPress={handlePress}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        style={cardStyle}
      >
        {title ? (
          <ThemedText type="h4" style={{ marginBottom: fullTheme.spacing.xs }}>
            {title}
          </ThemedText>
        ) : null}
        {description ? (
          <ThemedText type="small" style={{ opacity: 0.7, marginBottom: fullTheme.spacing.sm }}>
            {description}
          </ThemedText>
        ) : null}
        {children}
      </AnimatedPressable>
    );
  }

  return (
    <Animated.View style={cardStyle}>
      {title ? (
        <ThemedText type="h4" style={{ marginBottom: fullTheme.spacing.xs }}>
          {title}
        </ThemedText>
      ) : null}
      {description ? (
        <ThemedText type="small" style={{ opacity: 0.7, marginBottom: fullTheme.spacing.sm }}>
          {description}
        </ThemedText>
      ) : null}
      {children}
    </Animated.View>
  );
}

export function ImageCard({
  children,
  onPress,
  style,
  aspectRatio = 1.25,
}: {
  children?: React.ReactNode;
  onPress?: () => void;
  style?: ViewStyle;
  aspectRatio?: number;
}) {
  const { fullTheme, isDark } = useTheme();
  const scale = useSharedValue(1);

  const springConfig: WithSpringConfig = fullTheme.motion.springLuxury || fullTheme.motion.spring;

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const handlePressIn = () => {
    if (onPress) {
      scale.value = withSpring(0.97, springConfig);
    }
  };

  const handlePressOut = () => {
    if (onPress) {
      scale.value = withSpring(1, springConfig);
    }
  };

  const handlePress = () => {
    if (onPress) {
      triggerHaptic(Haptics.ImpactFeedbackStyle.Light);
      onPress();
    }
  };

  const cardStyle = [
    {
      aspectRatio,
      borderRadius: fullTheme.borderRadius.xl,
      overflow: 'hidden' as const,
      backgroundColor: isDark ? fullTheme.colors.backgroundSecondary : fullTheme.colors.backgroundTertiary,
      ...(isDark ? {} : fullTheme.shadows.md),
    },
    animatedStyle,
    style,
  ];

  if (onPress) {
    return (
      <AnimatedPressable
        onPress={handlePress}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        style={cardStyle}
      >
        {children}
      </AnimatedPressable>
    );
  }

  return (
    <Animated.View style={cardStyle}>
      {children}
    </Animated.View>
  );
}
