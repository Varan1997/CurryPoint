import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Animated } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { SIZES } from '../../constants/theme';
import { useTheme } from '../../utils/theme';

export default function SplashScreen() {
  const { colors, isDark } = useTheme();
  const styles = makeStyles(colors, isDark);
  const scale  = useRef(new Animated.Value(0.3)).current;
  const opacity= useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.spring(scale,   { toValue: 1, useNativeDriver: true, tension: 60, friction: 8 }),
      Animated.timing(opacity, { toValue: 1, duration: 600, useNativeDriver: true }),
    ]).start();
  }, []);

  return (
    <LinearGradient colors={[colors.secondary, colors.background]} style={styles.container}>
      <Animated.View style={[styles.logoBox, { transform: [{ scale }], opacity }]}>
        <Text style={styles.logoEmoji}>🛵</Text>
      </Animated.View>
      <Animated.Text style={[styles.appName, { opacity }]}>DD Partner</Animated.Text>
      <Animated.Text style={[styles.tagline, { opacity }]}>Delivery Partner App</Animated.Text>
    </LinearGradient>
  );
}

const makeStyles = (colors, isDark) => StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16 },
  logoBox:   { width: 110, height: 110, borderRadius: 28, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', shadowColor: colors.primary, shadowOffset: { width: 0, height: 16 }, shadowOpacity: 0.5, shadowRadius: 24, elevation: 16 },
  logoEmoji: { fontSize: 54 },
  appName:   { fontSize: SIZES.xxxl, fontWeight: '800', color: colors.text },
  tagline:   { fontSize: SIZES.base, color: colors.textMid },
});

