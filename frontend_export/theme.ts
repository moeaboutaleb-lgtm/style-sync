import { Dimensions, Platform } from "react-native";

const { width, height } = Dimensions.get("window");

// --- 1. CORE PALETTE ---
// High-end fashion apps use "Off-Black" and "Off-White" to reduce eye strain and look expensive.
const PALETTE = {
  // Whites & Off-Whites
  pureWhite: "#FFFFFF",
  paper: "#FDFDFD",    // Vogue/Editorial background
  cream: "#F5F5F0",    // Subtle warmth
  fog: "#EBEBEB",      // Borders

  // Blacks & Greys
  pureBlack: "#000000",
  obsidian: "#050505", // Luxury Dark Mode BG
  charcoal: "#121212", // Dark Mode Card BG
  slate: "#2B2B2B",    // Text
  stone: "#888888",    // Muted Text
  ash: "#2A2A2A",      // Dark Mode Borders

  // Accents
  gold: "#D4AF37",     // Subtle metallic accent
  forest: "#2E5C38",   // Muted success (instead of bright green)
  crimson: "#8B2E2E",  // Muted error (instead of bright red)
};

// --- 2. TYPOGRAPHY ---
// Ensure you load a Serif font (like Playfair Display or Didot) in your App.tsx
export const TYPOGRAPHY = {
  serif: Platform.select({ ios: "Didot", android: "serif" }), 
  sans: Platform.select({ ios: "Helvetica Neue", android: "sans-serif" }),
};

// --- 3. SPACING & LAYOUT ---
export const SPACING = {
  xs: 4, s: 8, m: 16, l: 24, xl: 32, xxl: 48,
};

// --- 4. THEME DEFINITIONS ---

export const LightTheme = {
  dark: false,
  colors: {
    backgroundRoot: PALETTE.paper,
    surfaceCard: PALETTE.pureWhite,
    
    text: PALETTE.obsidian,
    textSecondary: PALETTE.stone,
    textInverse: PALETTE.paper,

    accent: PALETTE.obsidian, // In fashion, black is often the main accent
    accentSecondary: PALETTE.gold,
    border: PALETTE.fog,
    
    success: PALETTE.forest,
    error: PALETTE.crimson,
  },
  spacing: SPACING,
  borderRadius: { s: 0, m: 4, l: 8, xl: 12, full: 9999 } // Sharper corners = more premium
};

export const DarkTheme = {
  dark: true,
  colors: {
    backgroundRoot: PALETTE.obsidian,
    surfaceCard: PALETTE.charcoal,
    
    text: PALETTE.cream, // Cream text on black is easier to read than pure white
    textSecondary: "#666666",
    textInverse: PALETTE.obsidian,

    accent: PALETTE.pureWhite, 
    accentSecondary: PALETTE.gold,
    border: PALETTE.ash,
    
    success: "#4E8C5B", 
    error: "#CF5B5B",
  },
  spacing: SPACING,
  borderRadius: { s: 0, m: 4, l: 8, xl: 12, full: 9999 }
};

export const THEMES = {
  quietLuxury: LightTheme,
  midnight: DarkTheme,
};

// Legacy exports for backward compatibility
export const Colors = {
  light: LightTheme.colors,
  dark: DarkTheme.colors,
};

export const Gradients = {
  primary: ["#A855F7", "#EC4899"] as const,
  hero: ["#4F46E5", "#7C3AED", "#EC4899"] as const,
  warm: ["#EC4899", "#F97316"] as const,
  ai: ["#4F46E5", "#9333EA", "#EC4899"] as const,
  green: ["#10B981", "#059669"] as const,
  blue: ["#3B82F6", "#06B6D4"] as const,
};

export const Spacing = SPACING;

export const BorderRadius = {
  xs: 8,
  sm: 12,
  md: 16,
  lg: 20,
  xl: 24,
  "2xl": 32,
  "3xl": 50,
  full: 9999,
};

export const Typography = {
  hero: {
    fontSize: 36,
    fontWeight: "700" as const,
  },
  h1: {
    fontSize: 28,
    fontWeight: "700" as const,
  },
  h2: {
    fontSize: 20,
    fontWeight: "700" as const,
  },
  h3: {
    fontSize: 18,
    fontWeight: "600" as const,
  },
  h4: {
    fontSize: 16,
    fontWeight: "600" as const,
  },
  body: {
    fontSize: 14,
    fontWeight: "400" as const,
  },
  bodySmall: {
    fontSize: 13,
    fontWeight: "400" as const,
  },
  small: {
    fontSize: 12,
    fontWeight: "400" as const,
  },
  caption: {
    fontSize: 12,
    fontWeight: "400" as const,
  },
  captionBold: {
    fontSize: 12,
    fontWeight: "600" as const,
  },
  label: {
    fontSize: 11,
    fontWeight: "500" as const,
    textTransform: "uppercase" as const,
    letterSpacing: 0.5,
  },
  link: {
    fontSize: 14,
    fontWeight: "500" as const,
  },
};

export const Fonts = Platform.select({
  ios: {
    sans: "system-ui",
    serif: "ui-serif",
    rounded: "ui-rounded",
    mono: "ui-monospace",
  },
  default: {
    sans: "normal",
    serif: "serif",
    rounded: "normal",
    mono: "monospace",
  },
  web: {
    sans: "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
    serif: "Georgia, 'Times New Roman', serif",
    rounded:
      "'SF Pro Rounded', 'Hiragino Maru Gothic ProN', Meiryo, 'MS PGothic', sans-serif",
    mono: "SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', 'Courier New', monospace",
  },
});

export const Shadows = {
  purple: {
    shadowColor: "#A855F7",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 5,
  },
  fab: {
    shadowColor: "#A855F7",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.4,
    shadowRadius: 20,
    elevation: 12,
  },
};
