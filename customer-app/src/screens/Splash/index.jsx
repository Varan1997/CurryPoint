import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Animated, Platform, Image } from 'react-native';
import { useDispatch, useSelector } from 'react-redux';
import { restoreSession } from '../../store/slices/authSlice';
import { SIZES } from '../../constants/theme';
import { useTheme } from '../../utils/theme';

const nativeDriver = Platform.OS !== 'web';
const logo = require('../../../assets/images/curry4u_logo_no_yellow.png');

export default function SplashScreen({ navigation }) {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const dispatch = useDispatch();
  const { sessionReady, token, customer } = useSelector((s) => s.auth);
  const logoScale = useRef(new Animated.Value(0.4)).current;
  const logoOpacity = useRef(new Animated.Value(0)).current;
  const textOpacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    dispatch(restoreSession());
    Animated.sequence([
      Animated.parallel([
        Animated.spring(logoScale, { toValue: 1, useNativeDriver: nativeDriver, tension: 70, friction: 8 }),
        Animated.timing(logoOpacity, { toValue: 1, duration: 400, useNativeDriver: nativeDriver }),
      ]),
      Animated.timing(textOpacity, { toValue: 1, duration: 350, useNativeDriver: nativeDriver }),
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
    }, 1800);
    return () => clearTimeout(timer);
  }, [sessionReady]);

  return (
    <View style={styles.container}>
      <View style={styles.topAccent} />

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
    </View>
  );
}

const makeStyles = (colors) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background, alignItems: 'center', justifyContent: 'center' },
  topAccent: { position: 'absolute', top: 0, left: 0, right: 0, height: 6, backgroundColor: colors.primary },
  logoContainer: { marginBottom: 24 },
  logoBox: { width: 116, height: 116, borderRadius: 28, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', padding: 12, borderWidth: 1.5, borderColor: colors.primary + '30', shadowColor: colors.primary, shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.12, shadowRadius: 22, elevation: 6 },
  logoImage: { width: '100%', height: '100%' },
  appName: { fontSize: SIZES.xxxl, fontWeight: '900', color: colors.text, letterSpacing: -0.8 },
  tagline: { fontSize: SIZES.sm, color: colors.primary, fontWeight: '800', marginTop: 8, letterSpacing: 1.4 },
  loadingDots: { flexDirection: 'row', gap: 8, position: 'absolute', bottom: 64 },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.primary },
});
