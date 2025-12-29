import { SpacingScale, BorderRadiusScale, TypographyScale, MotionPresets, InputHeight, ButtonHeight, TabBarHeight } from './base';

export const QuietLuxuryTheme = {
  name: 'quietLuxury' as const,
  
  colors: {
    backgroundRoot: '#FAF8F5',
    backgroundGradientStart: '#FAF8F5',
    backgroundGradientEnd: '#F5F3F0',
    backgroundPrimary: '#FFFFFF',
    backgroundSecondary: '#F7F5F2',
    backgroundTertiary: '#F0EDE8',
    backgroundElevated: '#FFFFFF',
    
    surfaceCard: '#FFFFFF',
    surfaceCardHover: '#FDFCFA',
    surfaceModal: '#FFFFFF',
    surfaceOverlay: 'rgba(26,24,21,0.5)',
    
    text: '#1A1815',
    textSecondary: '#4A4845',
    textTertiary: '#6B6966',
    textMuted: '#9A9895',
    textInverse: '#FFFFFF',
    
    border: '#E8E5E0',
    borderLight: '#F0EDE8',
    borderStrong: '#D5D2CD',
    
    accent: '#5C6B5E',
    accentLight: 'rgba(92,107,94,0.10)',
    accentSecondary: '#8B7355',
    accentSecondaryLight: 'rgba(139,115,85,0.10)',
    
    success: '#4A7C59',
    successLight: 'rgba(74,124,89,0.10)',
    warning: '#A67C52',
    warningLight: 'rgba(166,124,82,0.10)',
    error: '#A85C4C',
    errorLight: 'rgba(168,92,76,0.10)',
    info: '#5B7FA3',
    infoLight: 'rgba(91,127,163,0.10)',
    
    tabIconDefault: '#9A9895',
    tabIconSelected: '#5C6B5E',
    link: '#5C6B5E',
    
    sand: '#C4A77D',
    sandLight: 'rgba(196,167,125,0.12)',
    taupe: '#8B7355',
    taupeLight: 'rgba(139,115,85,0.10)',
    sage: '#5C6B5E',
    sageLight: 'rgba(92,107,94,0.10)',
    cream: '#FAF8F5',
    stone: '#78716C',
    gold: '#B8A068',
    goldLight: 'rgba(184,160,104,0.12)',
  },
  
  gradients: {
    primary: ['#5C6B5E', '#4A5C4D'] as const,
    hero: ['#FAF8F5', '#F5F3F0', '#F0EDE8'] as const,
    warm: ['#C4A77D', '#8B7355'] as const,
    accent: ['#5C6B5E', '#4A7C59'] as const,
    subtle: ['rgba(92,107,94,0.06)', 'rgba(139,115,85,0.06)'] as const,
    background: ['#FAF8F5', '#F5F3F0'] as const,
  },
  
  shadows: {
    none: {
      shadowColor: 'transparent',
      shadowOffset: { width: 0, height: 0 },
      shadowOpacity: 0,
      shadowRadius: 0,
      elevation: 0,
    },
    sm: {
      shadowColor: '#1A1815',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.04,
      shadowRadius: 4,
      elevation: 1,
    },
    md: {
      shadowColor: '#1A1815',
      shadowOffset: { width: 0, height: 3 },
      shadowOpacity: 0.06,
      shadowRadius: 12,
      elevation: 2,
    },
    lg: {
      shadowColor: '#1A1815',
      shadowOffset: { width: 0, height: 6 },
      shadowOpacity: 0.08,
      shadowRadius: 24,
      elevation: 4,
    },
    xl: {
      shadowColor: '#1A1815',
      shadowOffset: { width: 0, height: 10 },
      shadowOpacity: 0.10,
      shadowRadius: 32,
      elevation: 6,
    },
    accent: {
      shadowColor: '#5C6B5E',
      shadowOffset: { width: 0, height: 6 },
      shadowOpacity: 0.12,
      shadowRadius: 16,
      elevation: 4,
    },
    glow: {
      shadowColor: '#5C6B5E',
      shadowOffset: { width: 0, height: 0 },
      shadowOpacity: 0.15,
      shadowRadius: 24,
      elevation: 0,
    },
  },
  
  spacing: {
    ...SpacingScale,
    lg: 28,
    xl: 36,
    '2xl': 48,
    '3xl': 56,
    '4xl': 72,
  },
  
  borderRadius: {
    ...BorderRadiusScale,
    sm: 10,
    md: 14,
    lg: 18,
    xl: 24,
    '2xl': 32,
  },
  
  typography: {
    ...TypographyScale,
    hero: {
      fontSize: 42,
      fontWeight: '700' as const,
      lineHeight: 54,
      letterSpacing: -1.2,
    },
    h1: {
      fontSize: 34,
      fontWeight: '700' as const,
      lineHeight: 44,
      letterSpacing: -0.6,
    },
    body: {
      fontSize: 17,
      fontWeight: '400' as const,
      lineHeight: 28,
      letterSpacing: 0.3,
    },
    bodySmall: {
      fontSize: 15,
      fontWeight: '400' as const,
      lineHeight: 24,
      letterSpacing: 0.2,
    },
    label: {
      fontSize: 11,
      fontWeight: '600' as const,
      lineHeight: 14,
      letterSpacing: 1.5,
      textTransform: 'uppercase' as const,
    },
  },
  
  motion: {
    ...MotionPresets,
    spring: {
      damping: 24,
      mass: 1.0,
      stiffness: 160,
    },
    springLuxury: {
      damping: 26,
      mass: 1.1,
      stiffness: 140,
    },
  },
  
  sizes: {
    inputHeight: 60,
    buttonHeight: 58,
    tabBarHeight: 92,
    logoMax: 72,
    cardImageRatio: 1.25,
    sectionGap: 56,
    screenPaddingH: 24,
  },
  
  effects: {
    blur: 0,
    glassTint: 'light' as const,
    useGlass: false,
    glassOpacity: 0,
  },
};

export type QuietLuxuryThemeType = typeof QuietLuxuryTheme;
