import { AccessibilityInfo } from 'react-native';

let isReducedMotionEnabled = false;

// Initialize reduced motion preference
export const initAccessibility = async () => {
  try {
    isReducedMotionEnabled = await AccessibilityInfo.isReduceMotionEnabled();
    
    // Listen for changes
    const subscription = AccessibilityInfo.addEventListener(
      'reduceMotionChanged',
      (enabled) => {
        isReducedMotionEnabled = enabled;
      }
    );

    return subscription;
  } catch (error) {
    console.warn('Failed to initialize accessibility:', error);
    return null;
  }
};

// Check if animations should be reduced
export const shouldReduceMotion = () => isReducedMotionEnabled;

// Get animation duration based on reduced motion preference
export const getAnimationDuration = (normalDuration: number) => {
  return shouldReduceMotion() ? 0 : normalDuration;
};

// Get animation config with reduced motion support
export const getAnimationConfig = (config: {
  duration?: number;
  delay?: number;
  useNativeDriver?: boolean;
}) => {
  return {
    ...config,
    duration: getAnimationDuration(config.duration || 300),
    delay: shouldReduceMotion() ? 0 : config.delay || 0,
  };
};





