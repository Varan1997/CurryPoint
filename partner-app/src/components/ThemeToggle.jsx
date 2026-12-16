import React from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useDispatch } from 'react-redux';
import { toggleTheme } from '../store/slices/themeSlice';
import { useTheme } from '../utils/theme';
import { RADIUS, SHADOWS } from '../constants/theme';

export default function ThemeToggle({ style }) {
  const dispatch = useDispatch();
  const { colors, isDark } = useTheme();

  return (
    <View style={[styles.wrap, style]} pointerEvents="box-none">
      <TouchableOpacity
        onPress={() => dispatch(toggleTheme())}
        style={styles.button}
        accessibilityLabel={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
      >
        <Ionicons
          name={isDark ? 'sunny-outline' : 'moon-outline'}
          size={20}
          color={colors.text}
        />
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', top: 16, right: 20, zIndex: 10 },
  button: {
    width: 42,
    height: 42,
    borderRadius: RADIUS.full,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(148,163,184,0.14)',
    borderWidth: 1,
    borderColor: 'rgba(148,163,184,0.28)',
    ...SHADOWS.sm,
  },
});
