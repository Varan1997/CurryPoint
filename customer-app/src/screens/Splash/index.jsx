import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Animated, Dimensions, Platform, Image } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useDispatch, useSelector } from 'react-redux';
import { restoreSession } from '../../store/slices/authSlice';
import { SIZES } from '../../constants/theme';
import { useTheme } from '../../utils/theme';

const { width } = Dimensions.get('window');
const nativeDriver = Platform.OS !== 'web';
const logo = require('../../../assets/images/curry4u_logo_no_yellow.png');

export default function SplashScreen({ navigation }) {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const dispatch = useDispatch();
  const { sessionReady, token, customer } = useSelector((s) => s.auth);
  const logoScale = useRef(new Animated.Value(0.3)).current;
  const logoOpacity = useRef(new Animated.Value(0)).current;
  const textOpacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    dispatch(restoreSession());
    Animated.sequence([
      Animated.parallel([
        Animated.spring(logoScale, { toValue: 1, useNativeDriver: nativeDriver, tension: 60, friction: 8 }),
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
    <LinearGradient colors={[colors.secondary, colors.secondaryMid, colors.primaryDark]} style={styles.container}>
      <View style={[styles.circle, styles.circle1]} />
      <View style={[styles.circle, styles.circle2]} />

      <Animated.View style={[styles.logoContainer, { transform: [{ scale: logoScale }], opacity: logoOpacity }]}>
        <View style={styles.logoBox}>
          <Image source={logo} style={styles.logoImage} resizeMode="contain" />
        </View>
      </Animated.View>

      <Animated.View style={{ opacity: textOpacity, alignItems: 'center' }}>
        <Text style={styles.appName}>Curry4U</Text>
        <Text style={styles.tagline}>Fresh • Hot • On Time</Text>
      </Animated.View>

      <Animated.View style={[styles.loadingDots, { opacity: textOpacity }]}>
        {[0, 1, 2].map((i) => <View key={i} style={styles.dot} />)}
      </Animated.View>
    </LinearGradient>
  );
}

const makeStyles = (colors) => StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  circle: { position: 'absolute' },
  circle1: { backgroundColor: `${colors.primary}18`, width: width * 1.2, height: width * 1.2, borderRadius: width * 0.6, top: -width * 0.4 },
  circle2: { backgroundColor: `${colors.primary}12`, width: width * 0.8, height: width * 0.8, borderRadius: width * 0.4, bottom: -width * 0.2 },
  logoContainer: { marginBottom: 32 },
  logoBox: { width: 118, height: 118, borderRadius: 30, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center', shadowColor: colors.primary, shadowOffset: { width: 0, height: 12 }, shadowOpacity: 0.35, shadowRadius: 24, elevation: 16, padding: 10 },
  logoImage: { width: '100%', height: '100%' },
  appName: { fontSize: SIZES.xxxl, fontWeight: '800', color: colors.white, letterSpacing: -0.5 },
  tagline: { fontSize: SIZES.base, color: 'rgba(255,255,255,0.72)', marginTop: 6, letterSpacing: 2 },
  loadingDots: { flexDirection: 'row', gap: 8, position: 'absolute', bottom: 60 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: `${colors.primary}99` },
});
