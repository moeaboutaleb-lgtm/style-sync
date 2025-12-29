import { SpacingScale, BorderRadiusScale, TypographyScale, MotionPresets, InputHeight, ButtonHeight, TabBarHeight } from './base';

export const MidnightTheme = {
  name: 'midnight' as const,
  
  colors: {
    backgroundRoot: '#050509',
    backgroundGradientStart: '#050509',
    backgroundGradientEnd: '#14121C',
    backgroundPrimary: 'rgba(255,255,255,0.04)',
    backgroundSecondary: 'rgba(255,255,255,0.06)',
    backgroundTertiary: 'rgba(255,255,255,0.08)',
    backgroundElevated: 'rgba(255,255,255,0.07)',
    
    surfaceCard: 'rgba(255,255,255,0.04)',
    surfaceCardHover: 'rgba(255,255,255,0.07)',
    surfaceModal: 'rgba(18,16,24,0.98)',
    surfaceOverlay: 'rgba(0,0,0,0.7)',
    
    text: '#F5F5F3',
    textSecondary: '#A1A1AA',
    textTertiary: '#71717A',
    textMuted: '#52525B',
    textInverse: '#050509',
    
    border: 'rgba(255,255,255,0.08)',
    borderLight: 'rgba(255,255,255,0.12)',
    borderStrong: 'rgba(255,255,255,0.18)',
    
    accent: '#A855F7',
    accentLight: 'rgba(168,85,247,0.15)',
    accentSecondary: '#EC4899',
    accentSecondaryLight: 'rgba(236,72,153,0.15)',
    
    success: '#10B981',
    successLight: 'rgba(16,185,129,0.15)',
    warning: '#F59E0B',
    warningLight: 'rgba(245,158,11,0.15)',
    error: '#EF4444',
    errorLight: 'rgba(239,68,68,0.15)',
    info: '#3B82F6',
    infoLight: 'rgba(59,130,246,0.15)',
    
    tabIconDefault: '#71717A',
    tabIconSelected: '#A855F7',
    link: '#A855F7',
  },
  
  gradients: {
    primary: ['#A855F7', '#EC4899'] as const,
    hero: ['#4F46E5', '#7C3AED', '#EC4899'] as const,
    warm: ['#EC4899', '#F97316'] as const,
    accent: ['#A855F7', '#EC4899'] as const,
    subtle: ['rgba(168,85,247,0.2)', 'rgba(236,72,153,0.2)'] as const,
    background: ['#050509', '#14121C'] as const,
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
      shadowColor: '#000000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.4,
      shadowRadius: 4,
      elevation: 2,
    },
    md: {
      shadowColor: '#000000',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.5,
      shadowRadius: 8,
      elevation: 4,
    },
    lg: {
      shadowColor: '#000000',
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.6,
      shadowRadius: 16,
      elevation: 8,
    },
    accent: {
      shadowColor: '#A855F7',
      shadowOffset: { width: 0, height: 6 },
      shadowOpacity: 0.35,
      shadowRadius: 16,
      elevation: 8,
    },
    glow: {
      shadowColor: '#A855F7',
      shadowOffset: { width: 0, height: 0 },
      shadowOpacity: 0.4,
      shadowRadius: 20,
      elevation: 0,
    },
  },
  
  spacing: SpacingScale,
  borderRadius: BorderRadiusScale,
  typography: TypographyScale,
  motion: MotionPresets,
  
  sizes: {
    inputHeight: InputHeight,
    buttonHeight: ButtonHeight,
    tabBarHeight: TabBarHeight,
    logoMax: 72,
    cardImageRatio: 1.25,
    sectionGap: 48,
    screenPaddingH: 20,
  },
  
  effects: {
    blur: 60,
    glassTint: 'dark' as const,
    useGlass: true,
    glassOpacity: 0.03,
  },
};

export type MidnightThemeType = typeof MidnightTheme;
