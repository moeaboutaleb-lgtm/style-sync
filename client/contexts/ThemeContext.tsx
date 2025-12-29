import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import * as SecureStore from 'expo-secure-store';
import { Platform, View, ActivityIndicator, StyleSheet } from 'react-native';

export type ThemeName = 'midnight' | 'quietLuxury';

interface ThemeContextType {
  themeName: ThemeName;
  setThemeName: (name: ThemeName) => void;
  isLoading: boolean;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

const THEME_STORAGE_KEY = 'stylesync_theme_preference';

function ThemeLoadingScreen() {
  return (
    <View style={styles.loadingContainer}>
      <ActivityIndicator size="large" color="#A855F7" />
    </View>
  );
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    backgroundColor: '#000000',
    justifyContent: 'center',
    alignItems: 'center',
  },
});

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [themeName, setThemeNameState] = useState<ThemeName>('midnight');
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    loadThemePreference();
  }, []);

  const loadThemePreference = async () => {
    try {
      if (Platform.OS === 'web') {
        const stored = localStorage.getItem(THEME_STORAGE_KEY);
        if (stored === 'midnight' || stored === 'quietLuxury') {
          setThemeNameState(stored);
        }
      } else {
        const stored = await SecureStore.getItemAsync(THEME_STORAGE_KEY);
        if (stored === 'midnight' || stored === 'quietLuxury') {
          setThemeNameState(stored);
        }
      }
    } catch (error) {
      console.log('Failed to load theme preference:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const setThemeName = async (name: ThemeName) => {
    setThemeNameState(name);
    try {
      if (Platform.OS === 'web') {
        localStorage.setItem(THEME_STORAGE_KEY, name);
      } else {
        await SecureStore.setItemAsync(THEME_STORAGE_KEY, name);
      }
    } catch (error) {
      console.log('Failed to save theme preference:', error);
    }
  };

  if (isLoading) {
    return <ThemeLoadingScreen />;
  }

  return (
    <ThemeContext.Provider value={{ themeName, setThemeName, isLoading }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useThemeContext() {
  const context = useContext(ThemeContext);
  if (context === undefined) {
    throw new Error('useThemeContext must be used within a ThemeProvider');
  }
  return context;
}
