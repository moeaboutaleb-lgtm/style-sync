export const SpacingScale = {
  none: 0,
  '2xs': 4,
  xs: 8,
  sm: 12,
  md: 16,
  lg: 24,
  xl: 32,
  '2xl': 40,
  '3xl': 48,
  '4xl': 64,
  '5xl': 80,
  '6xl': 96,
  '7xl': 120,
  '8xl': 160,
};

export const BorderRadiusScale = {
  none: 0,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  '2xl': 24,
  '3xl': 32,
  full: 9999,
};

export const TypographyScale = {
  hero: {
    fontSize: 40,
    fontWeight: '700' as const,
    lineHeight: 52,
    letterSpacing: -1,
  },
  h1: {
    fontSize: 32,
    fontWeight: '700' as const,
    lineHeight: 42,
    letterSpacing: -0.5,
  },
  h2: {
    fontSize: 24,
    fontWeight: '600' as const,
    lineHeight: 32,
    letterSpacing: -0.3,
  },
  h3: {
    fontSize: 20,
    fontWeight: '600' as const,
    lineHeight: 28,
    letterSpacing: -0.2,
  },
  h4: {
    fontSize: 17,
    fontWeight: '600' as const,
    lineHeight: 24,
    letterSpacing: 0,
  },
  body: {
    fontSize: 16,
    fontWeight: '400' as const,
    lineHeight: 26,
    letterSpacing: 0.2,
  },
  bodySmall: {
    fontSize: 14,
    fontWeight: '400' as const,
    lineHeight: 22,
    letterSpacing: 0.1,
  },
  caption: {
    fontSize: 13,
    fontWeight: '500' as const,
    lineHeight: 18,
    letterSpacing: 0.2,
  },
  label: {
    fontSize: 11,
    fontWeight: '600' as const,
    lineHeight: 14,
    letterSpacing: 1.2,
    textTransform: 'uppercase' as const,
  },
  button: {
    fontSize: 16,
    fontWeight: '600' as const,
    lineHeight: 22,
    letterSpacing: 0.5,
  },
};

export const MotionPresets = {
  quick: {
    duration: 180,
  },
  normal: {
    duration: 280,
  },
  slow: {
    duration: 420,
  },
  spring: {
    damping: 18,
    mass: 1.0,
    stiffness: 220,
  },
  springBouncy: {
    damping: 14,
    mass: 0.6,
    stiffness: 200,
  },
  springGentle: {
    damping: 24,
    mass: 1.2,
    stiffness: 140,
  },
  springLuxury: {
    damping: 22,
    mass: 0.9,
    stiffness: 180,
  },
};

export const InputHeight = 56;
export const ButtonHeight = 56;
export const TabBarHeight = 88;
