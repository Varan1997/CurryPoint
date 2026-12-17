import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Animated, Dimensions, Platform } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useDispatch, useSelector } from 'react-redux';
import { restoreSession } from '../../store/slices/authSlice';
import { SIZES } from '../../constants/theme';
import { useTheme } from '../../utils/theme';

const { width } = Dimensions.get('window');
const nativeDriver = Platform.OS !== 'web';

export default function SplashScreen({ navigation }) {
  const { colors, isDark } = useTheme();
  const styles = makeStyles(colors, isDark);
  const dispatch = useDispatch();
  const { sessionReady, token, customer } = useSelector((s) => s.auth);
  const logoScale  = useRef(new Animated.Value(0.3)).current;
  const logoOpacity= useRef(new Animated.Value(0)).current;
  const textOpacity= useRef(new Animated.Value(0)).current;

  useEffect(() => {
    dispatch(restoreSession());
    Animated.sequence([
      Animated.parallel([
        Animated.spring(logoScale,   { toValue: 1, useNativeDriver: nativeDriver, tension: 60, friction: 8 }),
        Animated.timing(logoOpacity, { toValue: 1, duration: 500, useNativeDriver: nativeDriver }),
      ]),
      Animated.timing(textOpacity, { toValue: 1, duration: 400, useNativeDriver: nativeDriver, delay: 200 }),
    ]).start();
  }, []);

  useEffect(() => {
    if (!sessionReady) return;
    const timer = setTimeout(() => {
      if (token && customer) {
        if (customer.isEligible) navigation.replace('MainTabs');
        else navigation.replace('LocationVerification', {
          mobile: customer.mobile,
          reason: 'Please confirm your location to continue.',
        });
      } else {
        navigation.replace('Onboarding');
      }
    }, 2000);
    return () => clearTimeout(timer);
  }, [sessionReady]);

  return (
    <LinearGradient colors={[colors.secondary, colors.secondaryMid, colors.accent]} style={styles.container}>
      {/* Decorative circles */}
      <View style={[styles.circle, styles.circle1]} />
      <View style={[styles.circle, styles.circle2]} />

      <Animated.View style={[styles.logoContainer, { transform: [{ scale: logoScale }], opacity: logoOpacity }]}>
        <View style={styles.logoBox}>
          <Text style={styles.logoEmoji}>🍛</Text>
        </View>
      </Animated.View>

      <Animated.View style={{ opacity: textOpacity, alignItems: 'center' }}>
        <Text style={styles.appName}>Dinner Delivery</Text>
        <Text style={styles.tagline}>Fresh • Hot • On Time</Text>
      </Animated.View>

      <Animated.View style={[styles.loadingDots, { opacity: textOpacity }]}>
        {[0, 1, 2].map((i) => <View key={i} style={styles.dot} />)}
      </Animated.View>
    </LinearGradient>
  );
}

const makeStyles = (colors, isDark) => StyleSheet.create({
  container:      { flex: 1, alignItems: 'center', justifyContent: 'center' },
  circle1:        { backgroundColor: 'rgba(249,115,22,0.1)', width: width * 1.2, height: width * 1.2, borderRadius: width * 0.6, position: 'absolute', top: -width * 0.4 },
  circle2:        { backgroundColor: 'rgba(249,115,22,0.07)', width: width * 0.8, height: width * 0.8, borderRadius: width * 0.4, position: 'absolute', bottom: -width * 0.2 },
  logoContainer:  { marginBottom: 32 },
  logoBox:        { width: 100, height: 100, borderRadius: 28, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', shadowColor: colors.primary, shadowOffset: { width: 0, height: 12 }, shadowOpacity: 0.5, shadowRadius: 24, elevation: 16 },
  logoEmoji:      { fontSize: 50 },
  appName:        { fontSize: SIZES.xxxl, fontWeight: '800', color: colors.white, letterSpacing: -0.5 },
  tagline:        { fontSize: SIZES.base, color: 'rgba(255,255,255,0.6)', marginTop: 6, letterSpacing: 2 },
  loadingDots:    { flexDirection: 'row', gap: 8, position: 'absolute', bottom: 60 },
  dot:            { width: 8, height: 8, borderRadius: 4, backgroundColor: 'rgba(249,115,22,0.6)' },
});
