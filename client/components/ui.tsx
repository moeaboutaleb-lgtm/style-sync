import { View, Text, TouchableOpacity, StyleSheet, ViewStyle, Image } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { COLORS, RADIUS, SPACING } from "../theme";

interface GlassCardProps {
  children: React.ReactNode;
  style?: ViewStyle;
  padding?: number;
}

export const GlassCard = ({ children, style, padding = SPACING.lg }: GlassCardProps) => (
  <View style={[styles.glassCard, { padding }, style]}>
    {children}
  </View>
);

interface GradientCardProps {
  children: React.ReactNode;
  colors?: string[];
  style?: ViewStyle;
}

export const GradientCard = ({ children, colors = [COLORS.purple, COLORS.pink], style }: GradientCardProps) => (
  <LinearGradient
    colors={colors as [string, string, ...string[]]}
    start={{ x: 0, y: 0 }}
    end={{ x: 1, y: 1 }}
    style={[styles.gradientCard, style]}
  >
    {children}
  </LinearGradient>
);

interface GradientButtonProps {
  onPress: () => void;
  children: React.ReactNode;
  style?: ViewStyle;
  icon?: string;
  disabled?: boolean;
  variant?: "primary" | "white";
}

export const GradientButton = ({ 
  onPress, 
  children, 
  style, 
  icon, 
  disabled,
  variant = "primary"
}: GradientButtonProps) => {
  if (variant === "white") {
    return (
      <TouchableOpacity 
        onPress={onPress} 
        disabled={disabled}
        style={[styles.whiteButton, disabled && styles.buttonDisabled, style]}
      >
        {icon ? <Ionicons name={icon as any} size={18} color={COLORS.purple} style={{ marginRight: 8 }} /> : null}
        <Text style={styles.whiteButtonText}>{children}</Text>
      </TouchableOpacity>
    );
  }
  
  return (
    <TouchableOpacity 
      onPress={onPress} 
      disabled={disabled}
      style={[disabled && styles.buttonDisabled, style]}
    >
      <LinearGradient
        colors={[COLORS.purple, COLORS.pink]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={styles.gradientButton}
      >
        {icon ? <Ionicons name={icon as any} size={18} color={COLORS.white} style={styles.buttonIcon} /> : null}
        <Text style={styles.gradientButtonText}>{children}</Text>
      </LinearGradient>
    </TouchableOpacity>
  );
};

interface CircleButtonProps {
  onPress?: () => void;
  icon: string;
  size?: number;
  color?: string;
  style?: ViewStyle;
}

export const CircleButton = ({ onPress, icon, size = 40, color = COLORS.white, style }: CircleButtonProps) => (
  <TouchableOpacity 
    onPress={onPress} 
    style={[styles.circleButton, { width: size, height: size, borderRadius: size / 2 }, style]}
  >
    <Ionicons name={icon as any} size={size * 0.45} color={color} />
  </TouchableOpacity>
);

interface FilterPillProps {
  label: string;
  isActive?: boolean;
  onPress: () => void;
}

export const FilterPill = ({ label, isActive, onPress }: FilterPillProps) => {
  if (isActive) {
    return (
      <TouchableOpacity onPress={onPress}>
        <LinearGradient
          colors={[COLORS.purple, COLORS.pink]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={styles.filterPillActive}
        >
          <Text style={styles.filterPillTextActive}>{label}</Text>
        </LinearGradient>
      </TouchableOpacity>
    );
  }
  
  return (
    <TouchableOpacity onPress={onPress} style={styles.filterPill}>
      <Text style={styles.filterPillText}>{label}</Text>
    </TouchableOpacity>
  );
};

interface SectionHeaderProps {
  title: string;
  actionLabel?: string;
  onAction?: () => void;
}

export const SectionHeader = ({ title, actionLabel, onAction }: SectionHeaderProps) => (
  <View style={styles.sectionHeader}>
    <Text style={styles.sectionTitle}>{title}</Text>
    {actionLabel ? (
      <TouchableOpacity onPress={onAction}>
        <Text style={styles.sectionAction}>{actionLabel}</Text>
      </TouchableOpacity>
    ) : null}
  </View>
);

interface HeaderProps {
  title?: string;
  leftIcon?: string;
  rightIcon?: string;
  rightIcon2?: string;
  onLeftPress?: () => void;
  onRightPress?: () => void;
  onRight2Press?: () => void;
  showProfile?: boolean;
  userName?: string;
}

export const Header = ({ 
  title, 
  leftIcon, 
  rightIcon,
  rightIcon2,
  onLeftPress, 
  onRightPress,
  onRight2Press,
  showProfile,
  userName
}: HeaderProps) => (
  <View style={styles.header}>
    {leftIcon ? (
      <CircleButton icon={leftIcon} onPress={onLeftPress} />
    ) : showProfile ? (
      <View style={styles.profileSection}>
        <View style={styles.profileAvatar}>
          <View style={styles.avatarGradient1} />
          <View style={styles.avatarGradient2} />
          <Ionicons name="shirt" size={18} color={COLORS.white} style={{ zIndex: 1 }} />
        </View>
        <View>
          <Text style={styles.welcomeText}>Welcome back</Text>
          <Text style={styles.userNameText}>{userName || "Stylist"}</Text>
        </View>
      </View>
    ) : (
      <View style={{ width: 40 }} />
    )}
    
    {title ? <Text style={styles.headerTitle}>{title}</Text> : null}
    
    <View style={styles.headerRight}>
      {rightIcon2 ? <CircleButton icon={rightIcon2} onPress={onRight2Press} /> : null}
      {rightIcon ? <CircleButton icon={rightIcon} onPress={onRightPress} /> : null}
      {!rightIcon && !rightIcon2 ? <View style={{ width: 40 }} /> : null}
    </View>
  </View>
);

const styles = StyleSheet.create({
  glassCard: {
    backgroundColor: "rgba(255,255,255,0.05)",
    borderRadius: RADIUS.xxl,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
  },
  gradientCard: {
    borderRadius: RADIUS.xxl,
    overflow: "hidden",
    position: "relative",
  },
  gradientButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: SPACING.lg,
    paddingHorizontal: SPACING.xl,
    borderRadius: RADIUS.lg,
    position: "relative",
    overflow: "hidden",
  },
  buttonIcon: {
    marginRight: 8,
    zIndex: 1,
  },
  gradientButtonText: {
    color: COLORS.white,
    fontSize: 15,
    fontWeight: "600",
    zIndex: 1,
  },
  whiteButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: SPACING.lg,
    paddingHorizontal: SPACING.xl,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.white,
  },
  whiteButtonText: {
    color: "#1F2937",
    fontSize: 15,
    fontWeight: "600",
  },
  buttonDisabled: {
    opacity: 0.5,
  },
  circleButton: {
    backgroundColor: "rgba(255,255,255,0.05)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    justifyContent: "center",
    alignItems: "center",
  },
  filterPillActive: {
    paddingHorizontal: SPACING.xl,
    paddingVertical: 10,
    borderRadius: RADIUS.full,
    position: "relative",
    overflow: "hidden",
    justifyContent: "center",
    alignItems: "center",
    minHeight: 36,
  },
  filterPill: {
    paddingHorizontal: SPACING.xl,
    paddingVertical: 10,
    borderRadius: RADIUS.full,
    backgroundColor: "rgba(255,255,255,0.05)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    minHeight: 36,
    justifyContent: "center",
  },
  filterPillText: {
    color: COLORS.gray,
    fontSize: 14,
    fontWeight: "500",
  },
  filterPillTextActive: {
    color: COLORS.white,
    fontWeight: "600",
    fontSize: 14,
    zIndex: 1,
  },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: SPACING.lg,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: COLORS.white,
  },
  sectionAction: {
    fontSize: 14,
    fontWeight: "500",
    color: COLORS.purple,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: SPACING.xl,
    paddingTop: 50,
    paddingBottom: SPACING.lg,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: COLORS.white,
  },
  headerRight: {
    flexDirection: "row",
    gap: 8,
  },
  profileSection: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  profileAvatar: {
    width: 40,
    height: 40,
    borderRadius: 14,
    overflow: "hidden",
    justifyContent: "center",
    alignItems: "center",
    position: "relative",
  },
  avatarGradient1: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: COLORS.purple,
  },
  avatarGradient2: {
    position: "absolute",
    top: 0,
    left: "40%",
    right: 0,
    bottom: 0,
    backgroundColor: COLORS.pink,
    opacity: 0.9,
  },
  welcomeText: {
    fontSize: 12,
    color: COLORS.gray,
  },
  userNameText: {
    fontSize: 14,
    fontWeight: "600",
    color: COLORS.white,
  },
});

export default {
  GlassCard,
  GradientCard,
  GradientButton,
  CircleButton,
  FilterPill,
  SectionHeader,
  Header,
};
