import { useThemeContext } from "@/contexts/ThemeContext";
import { getTheme, Theme } from "@/constants/themes";
import { Colors } from "@/constants/theme";

export function useTheme() {
  let themeName: 'midnight' | 'quietLuxury' = 'midnight';
  let setThemeName: ((name: 'midnight' | 'quietLuxury') => void) | undefined;
  
  try {
    const context = useThemeContext();
    themeName = context.themeName;
    setThemeName = context.setThemeName;
  } catch {
    // Fallback when context is not available (during initialization)
  }
  
  const fullTheme = getTheme(themeName);
  const isDark = themeName === 'midnight';
  
  // Legacy compatibility: return colors in the old format
  // Both themes now have complete legacy palettes
  const legacyTheme = isDark ? Colors.dark : {
    // Text colors
    text: fullTheme.colors.text,
    textSecondary: fullTheme.colors.textSecondary,
    textTertiary: fullTheme.colors.textTertiary,
    buttonText: fullTheme.colors.textInverse,
    white: '#FFFFFF',
    
    // Tab bar
    tabIconDefault: fullTheme.colors.tabIconDefault,
    tabIconSelected: fullTheme.colors.tabIconSelected,
    link: fullTheme.colors.link,
    
    // Background colors
    background: fullTheme.colors.backgroundRoot,
    backgroundRoot: fullTheme.colors.backgroundRoot,
    backgroundDefault: fullTheme.colors.backgroundPrimary,
    backgroundSecondary: fullTheme.colors.backgroundSecondary,
    backgroundTertiary: fullTheme.colors.backgroundTertiary,
    backgroundElevated: fullTheme.colors.backgroundElevated,
    
    // Card backgrounds
    cardBg: fullTheme.colors.surfaceCard,
    cardBorder: fullTheme.colors.border,
    
    // Borders
    border: fullTheme.colors.border,
    borderLight: fullTheme.colors.borderLight,
    
    // Brand accent colors (mapped to Quiet Luxury palette)
    purple: fullTheme.colors.accent,
    purpleLight: fullTheme.colors.accentLight,
    pink: fullTheme.colors.accentSecondary,
    pinkLight: fullTheme.colors.accentSecondaryLight,
    
    // Semantic colors
    blue: fullTheme.colors.info,
    blueLight: fullTheme.colors.infoLight,
    indigo: '#5B7FA3',
    indigoLight: 'rgba(91,127,163,0.12)',
    green: fullTheme.colors.success,
    greenLight: fullTheme.colors.successLight,
    amber: fullTheme.colors.warning,
    amberLight: fullTheme.colors.warningLight,
    orange: fullTheme.colors.warning,
    orangeLight: fullTheme.colors.warningLight,
    red: fullTheme.colors.error,
    redLight: fullTheme.colors.errorLight,
    
    // Grays (Quiet Luxury specific)
    gray: fullTheme.colors.textSecondary,
    grayDark: fullTheme.colors.textTertiary,
    grayLight: fullTheme.colors.textMuted,
  };

  return {
    theme: legacyTheme,
    fullTheme,
    isDark,
    themeName,
    setThemeName,
  };
}
