import { StyleSheet, ViewStyle, TextStyle } from "react-native";

export const COLORS = {
  background: "#000000",
  cardBg: "rgba(255,255,255,0.08)",
  cardBorder: "rgba(255,255,255,0.15)",
  white: "#FFFFFF",
  gray: "#9CA3AF",
  grayDark: "#6B7280",
  grayLight: "#D1D5DB",
  purple: "#A855F7",
  purpleLight: "rgba(168,85,247,0.2)",
  purpleMedium: "rgba(168,85,247,0.3)",
  pink: "#EC4899",
  pinkLight: "rgba(236,72,153,0.2)",
  pinkMedium: "rgba(236,72,153,0.3)",
  blue: "#3B82F6",
  blueLight: "rgba(59,130,246,0.2)",
  blueMedium: "rgba(59,130,246,0.3)",
  indigo: "#6366F1",
  indigoLight: "rgba(99,102,241,0.2)",
  amber: "#F59E0B",
  amberLight: "rgba(245,158,11,0.2)",
  amberMedium: "rgba(245,158,11,0.3)",
  green: "#10B981",
  greenLight: "rgba(16,185,129,0.2)",
  greenMedium: "rgba(16,185,129,0.3)",
  emerald: "#059669",
  emeraldLight: "rgba(5,150,105,0.2)",
  teal: "#14B8A6",
  cyan: "#06B6D4",
  orange: "#F97316",
  orangeLight: "rgba(249,115,22,0.2)",
  rose: "#F43F5E",
  yellow: "#EAB308",
  yellowLight: "rgba(234,179,8,0.2)",
};

export const GRADIENTS = {
  purple: ["#A855F7", "#EC4899"],
  purplePink: ["#A855F7", "#EC4899"],
  pinkOrange: ["#EC4899", "#F97316"],
  blueCyan: ["#3B82F6", "#06B6D4"],
  greenTeal: ["#10B981", "#14B8A6"],
  indigoPurple: ["#6366F1", "#A855F7"],
  hero: ["#7C3AED", "#EC4899", "#F97316"],
  aiCard: ["#4F46E5", "#9333EA", "#EC4899"],
  emeraldTeal: ["#059669", "#14B8A6"],
};

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
};

export const RADIUS = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
  full: 9999,
};

export const TYPOGRAPHY = {
  hero: {
    fontSize: 36,
    fontWeight: "700" as const,
    color: COLORS.white,
    lineHeight: 42,
  },
  h1: {
    fontSize: 28,
    fontWeight: "700" as const,
    color: COLORS.white,
  },
  h2: {
    fontSize: 20,
    fontWeight: "700" as const,
    color: COLORS.white,
  },
  h3: {
    fontSize: 18,
    fontWeight: "600" as const,
    color: COLORS.white,
  },
  body: {
    fontSize: 14,
    fontWeight: "400" as const,
    color: COLORS.white,
  },
  bodySmall: {
    fontSize: 13,
    fontWeight: "400" as const,
    color: COLORS.gray,
  },
  caption: {
    fontSize: 12,
    fontWeight: "400" as const,
    color: COLORS.gray,
  },
  captionBold: {
    fontSize: 12,
    fontWeight: "600" as const,
    color: COLORS.white,
  },
  label: {
    fontSize: 11,
    fontWeight: "500" as const,
    color: COLORS.gray,
    textTransform: "uppercase" as const,
    letterSpacing: 0.5,
  },
};

export const glassCard: ViewStyle = {
  backgroundColor: "rgba(255,255,255,0.08)",
  borderRadius: RADIUS.xxl,
  borderWidth: 1.5,
  borderColor: "rgba(255,255,255,0.15)",
};

export const glassCardSmall: ViewStyle = {
  backgroundColor: "rgba(255,255,255,0.08)",
  borderRadius: RADIUS.lg,
  borderWidth: 1.5,
  borderColor: "rgba(255,255,255,0.15)",
};

export const circleButton: ViewStyle = {
  width: 40,
  height: 40,
  borderRadius: 20,
  backgroundColor: "rgba(255,255,255,0.08)",
  borderWidth: 1.5,
  borderColor: "rgba(255,255,255,0.15)",
  justifyContent: "center",
  alignItems: "center",
};

export const filterPill: ViewStyle = {
  paddingHorizontal: SPACING.xl,
  paddingVertical: SPACING.md,
  borderRadius: RADIUS.full,
  backgroundColor: "rgba(255,255,255,0.08)",
  borderWidth: 1.5,
  borderColor: "rgba(255,255,255,0.15)",
};

export const filterPillActive: ViewStyle = {
  paddingHorizontal: SPACING.xl,
  paddingVertical: SPACING.md,
  borderRadius: RADIUS.full,
};

export const shadow = {
  shadowColor: "#000",
  shadowOffset: { width: 0, height: 4 },
  shadowOpacity: 0.3,
  shadowRadius: 8,
  elevation: 5,
};

export const createStyles = () => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  scrollContent: {
    paddingBottom: 100,
  },
  sectionPadding: {
    paddingHorizontal: SPACING.xl,
  },
  flexRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  flexBetween: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  glassCard: {
    ...glassCard,
    padding: SPACING.lg,
  },
  glassCardCompact: {
    ...glassCardSmall,
    padding: SPACING.md,
  },
  circleButton,
  gap4: { gap: 4 },
  gap8: { gap: 8 },
  gap12: { gap: 12 },
  gap16: { gap: 16 },
  gap20: { gap: 20 },
  mb8: { marginBottom: 8 },
  mb12: { marginBottom: 12 },
  mb16: { marginBottom: 16 },
  mb20: { marginBottom: 20 },
  mb24: { marginBottom: 24 },
  mt8: { marginTop: 8 },
  mt12: { marginTop: 12 },
  mt16: { marginTop: 16 },
  mt20: { marginTop: 20 },
});

export const getCategoryColor = (category: string): string => {
  const cat = category.toLowerCase();
  if (cat.includes('top') || cat.includes('shirt') || cat.includes('sweater') || cat.includes('blouse') || cat.includes('hoodie')) {
    return COLORS.purple;
  }
  if (cat.includes('bottom') || cat.includes('pant') || cat.includes('jean') || cat.includes('short') || cat.includes('skirt')) {
    return COLORS.pink;
  }
  if (cat.includes('shoe') || cat.includes('sneaker') || cat.includes('boot') || cat.includes('sandal') || cat.includes('heel')) {
    return COLORS.blue;
  }
  if (cat.includes('outer') || cat.includes('jacket') || cat.includes('coat') || cat.includes('blazer')) {
    return COLORS.amber;
  }
  if (cat.includes('access') || cat.includes('bag') || cat.includes('watch') || cat.includes('belt') || cat.includes('hat') || cat.includes('jewelry')) {
    return COLORS.green;
  }
  return COLORS.purple;
};

export const getCategoryIcon = (category: string): string => {
  const cat = category.toLowerCase();
  if (cat.includes('top') || cat.includes('shirt') || cat.includes('sweater') || cat.includes('blouse') || cat.includes('hoodie')) {
    return "shirt";
  }
  if (cat.includes('bottom') || cat.includes('pant') || cat.includes('jean') || cat.includes('short') || cat.includes('skirt')) {
    return "cut";
  }
  if (cat.includes('shoe') || cat.includes('sneaker') || cat.includes('boot') || cat.includes('sandal') || cat.includes('heel')) {
    return "footsteps";
  }
  if (cat.includes('outer') || cat.includes('jacket') || cat.includes('coat') || cat.includes('blazer')) {
    return "snow";
  }
  if (cat.includes('access') || cat.includes('bag') || cat.includes('watch') || cat.includes('belt') || cat.includes('hat') || cat.includes('jewelry')) {
    return "diamond";
  }
  return "shirt";
};
