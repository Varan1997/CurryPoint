import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Animated, Image } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { SIZES } from '../../constants/theme';
import { useTheme } from '../../utils/theme';

const logo = require('../../../assets/images/curry4u_scooter_white_square.png');

export default function SplashScreen() {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const scale = useRef(new Animated.Value(0.3)).current;
  const opacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.spring(scale, { toValue: 1, useNativeDriver: true, tension: 60, friction: 8 }),
      Animated.timing(opacity, { toValue: 1, duration: 600, useNativeDriver: true }),
    ]).start();
  }, []);

  return (
    <LinearGradient colors={[colors.secondary, colors.heroTo]} style={styles.container}>
      <Animated.View style={[styles.logoBox, { transform: [{ scale }], opacity }]}>
        <Image source={logo} style={styles.logoImage} resizeMode="contain" />
      </Animated.View>
      <Animated.Text style={[styles.appName, { opacity }]}>Curry4U Delivery</Animated.Text>
      <Animated.Text style={[styles.tagline, { opacity }]}>Fast deliveries. Happy customers.</Animated.Text>
    </LinearGradient>
  );
}

const makeStyles = (colors) => StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16 },
  logoBox: { width: 124, height: 124, borderRadius: 32, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center', shadowColor: '#000', shadowOffset: { width: 0, height: 16 }, shadowOpacity: 0.2, shadowRadius: 24, elevation: 16, padding: 8, overflow: 'hidden' },
  logoImage: { width: '100%', height: '100%' },
  appName: { fontSize: SIZES.xxxl, fontWeight: '800', color: colors.white, textAlign: 'center', paddingHorizontal: 24 },
  tagline: { fontSize: SIZES.base, color: 'rgba(255,255,255,0.82)', textAlign: 'center', paddingHorizontal: 24 },
});
