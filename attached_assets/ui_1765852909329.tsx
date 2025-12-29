import { View, Text, TouchableOpacity, StyleSheet, ViewStyle, TextStyle, Image, ScrollView } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { COLORS, RADIUS, SPACING, TYPOGRAPHY, glassCard, circleButton } from "../theme";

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

interface LayeredGradientProps {
  colors?: string[];
  style?: ViewStyle;
  children?: React.ReactNode;
}

export const LayeredGradient = ({ 
  colors = [COLORS.purple, COLORS.pink], 
  style, 
  children 
}: LayeredGradientProps) => (
  <LinearGradient
    colors={colors as [string, string, ...string[]]}
    start={{ x: 0, y: 0 }}
    end={{ x: 1, y: 1 }}
    style={[styles.gradientContainer, style]}
  >
    {children}
  </LinearGradient>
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
        {icon && <Ionicons name={icon as any} size={18} color={COLORS.purple} style={{ marginRight: 8 }} />}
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
        {icon && <Ionicons name={icon as any} size={18} color={COLORS.white} style={styles.buttonIcon} />}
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

interface StatCardProps {
  value: string | number;
  label: string;
  color: string;
}

export const StatCard = ({ value, label, color }: StatCardProps) => (
  <LinearGradient
    colors={[`${color}26`, `${color}0A`]}
    start={{ x: 0, y: 0 }}
    end={{ x: 1, y: 1 }}
    style={[styles.statCard, { borderColor: `${color}4D`, borderWidth: 1.5 }]}
  >
    <Text style={styles.statValue}>{value}</Text>
    <Text style={styles.statLabel}>{label}</Text>
  </LinearGradient>
);

interface CategoryChipProps {
  icon: string;
  label: string;
  count: number;
  color: string;
  onPress?: () => void;
}

export const CategoryChip = ({ icon, label, count, color, onPress }: CategoryChipProps) => (
  <TouchableOpacity onPress={onPress}>
    <LinearGradient
      colors={[`${color}4D`, `${color}1A`]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[styles.categoryChip, { borderColor: `${color}4D` }]}
    >
      <View style={[styles.categoryIconContainer, { backgroundColor: `${color}40` }]}>
        <Ionicons name={icon as any} size={22} color={color} />
      </View>
      <Text style={styles.categoryChipLabel}>{label}</Text>
      <Text style={styles.categoryChipCount}>{count}</Text>
    </LinearGradient>
  </TouchableOpacity>
);

interface OccasionCardProps {
  icon: string;
  label: string;
  description: string;
  colors: string[];
  isSelected?: boolean;
  onPress: () => void;
}

export const OccasionCard = ({ icon, label, description, colors, isSelected, onPress }: OccasionCardProps) => (
  <TouchableOpacity 
    onPress={onPress}
    style={[styles.occasionCard, isSelected && { borderColor: colors[0] }]}
  >
    <LinearGradient
      colors={colors as [string, string, ...string[]]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={styles.occasionIcon}
    >
      <Ionicons name={icon as any} size={20} color={COLORS.white} />
    </LinearGradient>
    <Text style={styles.occasionLabel}>{label}</Text>
    <Text style={styles.occasionDesc}>{description}</Text>
  </TouchableOpacity>
);

interface ItemCardProps {
  image: string;
  name: string;
  category: string;
  isFavorite?: boolean;
  wornCount?: number;
  lastWorn?: string;
  isNew?: boolean;
  isSelected?: boolean;
  onPress?: () => void;
  onFavorite?: () => void;
}

export const ItemCard = ({ 
  image, 
  name, 
  category, 
  isFavorite, 
  wornCount, 
  lastWorn,
  isNew,
  isSelected,
  onPress, 
  onFavorite 
}: ItemCardProps) => (
  <TouchableOpacity onPress={onPress} style={[styles.itemCard, isSelected && styles.itemCardSelected]}>
    <View style={styles.itemImageContainer}>
      <Image source={{ uri: image }} style={styles.itemImage} />
      {onFavorite && (
        <TouchableOpacity onPress={onFavorite} style={styles.favoriteButton}>
          <Ionicons 
            name={isFavorite ? "heart" : "heart-outline"} 
            size={14} 
            color={isFavorite ? COLORS.pink : COLORS.white} 
          />
        </TouchableOpacity>
      )}
      {isNew && (
        <View style={styles.newBadge}>
          <Text style={styles.newBadgeText}>New</Text>
        </View>
      )}
      {isSelected && (
        <View style={styles.selectedOverlay}>
          <View style={styles.checkCircle}>
            <Ionicons name="checkmark" size={16} color={COLORS.white} />
          </View>
        </View>
      )}
    </View>
    <View style={styles.itemInfo}>
      <Text style={styles.itemName} numberOfLines={1}>{name}</Text>
      <Text style={styles.itemCategory}>{category}</Text>
      {wornCount !== undefined && (
        <View style={styles.itemStats}>
          <Text style={styles.wornCount}>Worn {wornCount}x</Text>
          {lastWorn && (
            <>
              <View style={styles.statDot} />
              <Text style={styles.lastWorn}>{lastWorn}</Text>
            </>
          )}
        </View>
      )}
    </View>
  </TouchableOpacity>
);

interface SectionHeaderProps {
  title: string;
  actionLabel?: string;
  onAction?: () => void;
}

export const SectionHeader = ({ title, actionLabel, onAction }: SectionHeaderProps) => (
  <View style={styles.sectionHeader}>
    <Text style={styles.sectionTitle}>{title}</Text>
    {actionLabel && (
      <TouchableOpacity onPress={onAction}>
        <Text style={styles.sectionAction}>{actionLabel}</Text>
      </TouchableOpacity>
    )}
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
    
    {title && <Text style={styles.headerTitle}>{title}</Text>}
    
    <View style={styles.headerRight}>
      {rightIcon2 && <CircleButton icon={rightIcon2} onPress={onRight2Press} />}
      {rightIcon && <CircleButton icon={rightIcon} onPress={onRightPress} />}
      {!rightIcon && !rightIcon2 && <View style={{ width: 40 }} />}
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
  gradientContainer: {
    borderRadius: RADIUS.xxl,
    overflow: "hidden",
    position: "relative",
  },
  gradientLayer1: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: RADIUS.xxl,
    zIndex: 0,
  },
  gradientLayer2: {
    position: "absolute",
    top: 0,
    left: "30%",
    right: 0,
    bottom: 0,
    borderRadius: RADIUS.xxl,
    opacity: 0.9,
    zIndex: 1,
  },
  gradientLayer3: {
    position: "absolute",
    top: 0,
    left: "60%",
    right: 0,
    bottom: 0,
    borderRadius: RADIUS.xxl,
    opacity: 0.8,
    zIndex: 2,
  },
  gradientContent: {
    position: "relative",
    zIndex: 1,
    padding: SPACING.xl,
  },
  gradientCard: {
    borderRadius: RADIUS.xxl,
    overflow: "hidden",
    position: "relative",
  },
  gradientOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: "50%",
    bottom: 0,
    opacity: 0.95,
  },
  gradientOverlayRight: {
    position: "absolute",
    top: 0,
    left: "30%",
    right: 0,
    bottom: 0,
    opacity: 0.9,
  },
  gradientOverlay3: {
    position: "absolute",
    top: 0,
    left: "60%",
    right: 0,
    bottom: 0,
    opacity: 0.85,
  },
  gradientCardContent: {
    position: "relative",
    zIndex: 1,
    padding: SPACING.xl,
  },
  gradientButtonWrapper: {
    borderRadius: RADIUS.lg,
    overflow: "hidden",
    shadowColor: COLORS.purple,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 5,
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
  buttonGradient1: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: COLORS.purple,
  },
  buttonGradient2: {
    position: "absolute",
    top: 0,
    left: "40%",
    right: 0,
    bottom: 0,
    backgroundColor: COLORS.pink,
    opacity: 0.9,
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
  filterPillWrapper: {
    borderRadius: RADIUS.full,
    overflow: "hidden",
    minHeight: 36,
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
  pillGradient1: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.purple,
  },
  pillGradient2: {
    position: "absolute",
    top: 0,
    left: "40%",
    right: 0,
    bottom: 0,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.pink,
    opacity: 0.9,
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
  statCard: {
    flex: 1,
    borderRadius: RADIUS.xxl,
    padding: SPACING.lg,
    borderWidth: 1,
    overflow: "hidden",
    position: "relative",
  },
  statCardGradientBase: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  statCardGradientTop: {
    position: "absolute",
    top: 0,
    left: 0,
    width: "60%",
    bottom: 0,
    opacity: 0.8,
  },
  statValue: {
    fontSize: 24,
    fontWeight: "700",
    color: COLORS.white,
    marginBottom: 4,
    zIndex: 1,
  },
  statLabel: {
    fontSize: 12,
    color: COLORS.gray,
    zIndex: 1,
  },
  categoryChip: {
    width: 96,
    height: 128,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    overflow: "hidden",
    position: "relative",
  },
  categoryChipGradient: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  categoryIconContainer: {
    width: 44,
    height: 44,
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
    zIndex: 1,
  },
  categoryChipLabel: {
    fontSize: 12,
    fontWeight: "600",
    color: COLORS.white,
    zIndex: 1,
  },
  categoryChipCount: {
    fontSize: 11,
    color: COLORS.gray,
    zIndex: 1,
  },
  occasionCard: {
    flex: 1,
    backgroundColor: "rgba(255,255,255,0.05)",
    borderRadius: RADIUS.xl,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    padding: SPACING.lg,
  },
  occasionIcon: {
    width: 48,
    height: 48,
    borderRadius: RADIUS.md,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: SPACING.md,
    position: "relative",
    overflow: "hidden",
  },
  occasionGradient1: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: RADIUS.md,
  },
  occasionGradient2: {
    position: "absolute",
    top: 0,
    left: "30%",
    right: 0,
    bottom: 0,
    borderRadius: RADIUS.md,
    opacity: 0.9,
  },
  occasionLabel: {
    fontSize: 14,
    fontWeight: "600",
    color: COLORS.white,
    marginBottom: 4,
  },
  occasionDesc: {
    fontSize: 12,
    color: COLORS.gray,
  },
  itemCard: {
    flex: 1,
    backgroundColor: "rgba(255,255,255,0.05)",
    borderRadius: 24,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    overflow: "hidden",
  },
  itemCardSelected: {
    borderColor: COLORS.purple,
    borderWidth: 2,
  },
  itemImageContainer: {
    height: 192,
    position: "relative",
    backgroundColor: "rgba(255,255,255,0.03)",
  },
  itemImage: {
    width: "100%",
    height: "100%",
    resizeMode: "cover",
  },
  favoriteButton: {
    position: "absolute",
    top: 12,
    right: 12,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "rgba(0,0,0,0.5)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.2)",
    justifyContent: "center",
    alignItems: "center",
  },
  newBadge: {
    position: "absolute",
    bottom: 12,
    left: 12,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: RADIUS.full,
    backgroundColor: "rgba(0,0,0,0.6)",
  },
  newBadgeText: {
    fontSize: 11,
    fontWeight: "500",
    color: COLORS.white,
  },
  selectedOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(168,85,247,0.3)",
    justifyContent: "center",
    alignItems: "center",
  },
  checkCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.purple,
    justifyContent: "center",
    alignItems: "center",
  },
  itemInfo: {
    padding: SPACING.lg,
  },
  itemName: {
    fontSize: 14,
    fontWeight: "600",
    color: COLORS.white,
    marginBottom: 4,
  },
  itemCategory: {
    fontSize: 12,
    color: COLORS.gray,
    marginBottom: 8,
  },
  itemStats: {
    flexDirection: "row",
    alignItems: "center",
  },
  wornCount: {
    fontSize: 12,
    color: COLORS.purple,
  },
  statDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: COLORS.grayDark,
    marginHorizontal: 8,
  },
  lastWorn: {
    fontSize: 12,
    color: COLORS.grayDark,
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
  LayeredGradient,
  GradientCard,
  GradientButton,
  CircleButton,
  FilterPill,
  StatCard,
  CategoryChip,
  OccasionCard,
  ItemCard,
  SectionHeader,
  Header,
};
