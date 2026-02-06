import React from 'react';
import { View, StyleSheet, ViewStyle } from 'react-native';
import { BlurView } from 'expo-blur';

interface GlassmorphicCardProps {
  children: React.ReactNode;
  intensity?: number;
  tint?: 'light' | 'dark' | 'default';
  style?: ViewStyle;
  borderColor?: string;
  backgroundColor?: string;
}

export const GlassmorphicCard: React.FC<GlassmorphicCardProps> = ({
  children,
  intensity = 20,
  tint = 'default',
  style,
  borderColor = 'rgba(255,255,255,0.1)',
  backgroundColor = 'rgba(255,255,255,0.05)',
}) => {
  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor,
          borderColor,
        },
        style,
      ]}
    >
      <BlurView
        intensity={intensity}
        tint={tint}
        style={StyleSheet.absoluteFill}
      />
      <View style={styles.content}>{children}</View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    borderRadius: 24,
    borderWidth: 1,
    overflow: 'hidden',
  },
  content: {
    padding: 24,
  },
});





