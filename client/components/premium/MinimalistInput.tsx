import React from 'react';
import {
  View,
  TextInput,
  Text,
  StyleSheet,
  TextInputProps,
  Platform,
} from 'react-native';
import { TYPOGRAPHY } from '@/constants/theme';

interface MinimalistInputProps extends TextInputProps {
  label: string;
  error?: string;
  colors: {
    text: string;
    textSecondary: string;
    border: string;
    error: string;
  };
}

export const MinimalistInput: React.FC<MinimalistInputProps> = ({
  label,
  error,
  colors,
  style,
  ...props
}) => {
  return (
    <View style={styles.container}>
      <Text style={[styles.label, { color: colors.textSecondary }]}>
        {label.toUpperCase()}
      </Text>
      <TextInput
        {...props}
        style={[
          styles.input,
          { 
            color: colors.text,
            borderBottomColor: error ? colors.error : colors.border,
          },
          style,
        ]}
        placeholderTextColor={colors.textSecondary}
      />
      {error ? (
        <Text style={[styles.errorText, { color: colors.error }]}>
          {error}
        </Text>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginBottom: 24,
    width: '100%',
  },
  label: {
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 1.5,
    marginBottom: 8,
    fontFamily: Platform.select({ ios: 'Helvetica Neue', android: 'sans-serif' }),
  },
  input: {
    fontSize: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    fontFamily: Platform.select({ ios: 'Helvetica Neue', android: 'sans-serif' }),
    ...Platform.select({
      web: {
        outlineStyle: 'none',
      },
    }),
  },
  errorText: {
    fontSize: 11,
    marginTop: 4,
    letterSpacing: 0.5,
  },
});





