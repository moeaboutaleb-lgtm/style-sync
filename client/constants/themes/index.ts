import { MidnightTheme, MidnightThemeType } from './midnight';
import { QuietLuxuryTheme, QuietLuxuryThemeType } from './quietLuxury';
import { SpacingScale, BorderRadiusScale, TypographyScale, MotionPresets } from './base';

export type ThemeName = 'midnight' | 'quietLuxury';
export type Theme = MidnightThemeType | QuietLuxuryThemeType;

export const themes: Record<ThemeName, Theme> = {
  midnight: MidnightTheme,
  quietLuxury: QuietLuxuryTheme,
};

export function getTheme(name: ThemeName): Theme {
  return themes[name] || MidnightTheme;
}

export { 
  MidnightTheme, 
  QuietLuxuryTheme,
  SpacingScale,
  BorderRadiusScale,
  TypographyScale,
  MotionPresets,
};

export type { MidnightThemeType, QuietLuxuryThemeType };
