import React from 'react';
import {
  TouchableOpacity,
  Text,
  StyleSheet,
  ActivityIndicator,
  Platform,
  ViewStyle,
  TextStyle,
} from 'react-native';
import * as Haptics from 'expo-haptics';

interface EditorialButtonProps {
  title: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  backgroundColor: string;
  textColor: string;
  style?: ViewStyle;
  textStyle?: TextStyle;
}

export const EditorialButton: React.FC<EditorialButtonProps> = ({
  title,
  onPress,
  loading = false,
  disabled = false,
  backgroundColor,
  textColor,
  style,
  textStyle,
}) => {
  const handlePress = () => {
    if (!loading && !disabled) {
      if (Platform.OS !== 'web') {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      }
      onPress();
    }
  };

  return (
    <TouchableOpacity
      onPress={handlePress}
      disabled={disabled || loading}
      activeOpacity={0.9}
      style={[
        styles.button,
        {
          backgroundColor,
          opacity: disabled || loading ? 0.7 : 1,
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={textColor} size="small" />
      ) : (
        <Text style={[styles.text, { color: textColor }, textStyle]}>
          {title.toUpperCase()}
        </Text>
      )}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  button: {
    height: 52,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 4, // Sharp corners as per editorial style
    width: '100%',
    paddingHorizontal: 24,
  },
  text: {
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: 2,
    fontFamily: Platform.select({ ios: 'Helvetica Neue', android: 'sans-serif' }),
  },
});





