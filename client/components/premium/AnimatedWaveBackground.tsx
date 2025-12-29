import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, Animated, Easing, Dimensions, AccessibilityInfo } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';

const { width } = Dimensions.get('window');

interface AnimatedWaveBackgroundProps {
  colors: [string, string];
  duration?: number;
}

export const AnimatedWaveBackground: React.FC<AnimatedWaveBackgroundProps> = ({
  colors,
  duration = 6000,
}) => {
  const waveAnim = useRef(new Animated.Value(0)).current;
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    // Check for reduced motion preference
    AccessibilityInfo.isReduceMotionEnabled().then((enabled) => {
      setReduceMotion(enabled);
    });

    const subscription = AccessibilityInfo.addEventListener(
      'reduceMotionChanged',
      setReduceMotion
    );

    return () => {
      subscription?.remove();
    };
  }, []);

  useEffect(() => {
    if (reduceMotion) {
      // Set to a static position if reduced motion is enabled
      waveAnim.setValue(0.5);
      return;
    }

    // Continuous wave motion
    Animated.loop(
      Animated.sequence([
        Animated.timing(waveAnim, {
          toValue: 1,
          duration,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(waveAnim, {
          toValue: 0,
          duration,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    ).start();
  }, [duration, reduceMotion]);

  // Move the light wave horizontally across the screen
  const translateX = waveAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [-width * 0.8, width * 0.8],
  });

  // Subtle opacity breathing
  const opacity = waveAnim.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: [0.3, 0.7, 0.3],
  });

  return (
    <Animated.View
      style={[
        StyleSheet.absoluteFill,
        {
          transform: [{ translateX }, { skewX: '-20deg' }],
          opacity,
          width: '200%',
          left: '-50%',
        },
      ]}
    >
      <LinearGradient
        colors={['transparent', colors[0], colors[1], 'transparent']}
        start={{ x: 0, y: 0.5 }}
        end={{ x: 1, y: 0.5 }}
        style={{ flex: 1 }}
      />
    </Animated.View>
  );
};

