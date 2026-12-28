import React, { useRef, useState } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity, Dimensions,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SIZES, RADIUS } from '../../constants/theme';
import { useTheme } from '../../utils/theme';
import AsyncStorage from '@react-native-async-storage/async-storage';

const { width } = Dimensions.get('window');

const SLIDES = [
  {
    id: '1',
    emoji: '🛵',
    title: 'Deliver with\nCurry4U',
    subtitle: 'Join our delivery network and earn daily by delivering fresh meals to customers near you.',
    bg: ['#DC2626', '#B91C1C'],
  },
  {
    id: '2',
    emoji: '📦',
    title: 'Claim Groups,\nStart Delivering',
    subtitle: 'Claim a delivery group, follow the route on the map, and deliver all orders in one trip.',
    bg: ['#1F2937', '#111827'],
  },
  {
    id: '3',
    emoji: '💰',
    title: 'Earn ₹7\nPer Delivery',
    subtitle: 'Every order you deliver adds to your wallet. Earnings credited daily by 7 AM.',
    bg: ['#B91C1C', '#991B1B'],
  },
  {
    id: '4',
    emoji: '📍',
    title: 'Smart Route\nNavigation',
    subtitle: 'Get optimised routes with live map so you can reach every customer quickly and easily.',
    bg: ['#374151', '#1F2937'],
  },
];

function Slide({ item, styles }) {
  return (
    <LinearGradient colors={item.bg} style={styles.slide}>
      <View style={styles.emojiCircle}>
        <Text style={styles.emoji}>{item.emoji}</Text>
      </View>
      <Text style={styles.title}>{item.title}</Text>
      <Text style={styles.subtitle}>{item.subtitle}</Text>
    </LinearGradient>
  );
}

export default function OnboardingScreen({ navigation }) {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const insets = useSafeAreaInsets();
  const [index, setIndex] = useState(0);
  const flatRef = useRef(null);

  const done = async () => {
    await AsyncStorage.setItem('partner_onboarded', 'true');
    navigation.replace('Login');
  };

  const goNext = () => {
    if (index < SLIDES.length - 1) {
      flatRef.current?.scrollToIndex({ index: index + 1, animated: true });
      setIndex(index + 1);
    } else {
      done();
    }
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top, paddingBottom: insets.bottom + 20 }]}>
      <FlatList
        ref={flatRef}
        data={SLIDES}
        keyExtractor={(s) => s.id}
        horizontal
        pagingEnabled
        scrollEnabled={false}
        showsHorizontalScrollIndicator={false}
        renderItem={({ item }) => <Slide item={item} styles={styles} />}
      />

      {/* Dots */}
      <View style={styles.dots}>
        {SLIDES.map((_, i) => (
          <View key={i} style={[styles.dot, i === index && styles.dotActive]} />
        ))}
      </View>

      {/* Buttons */}
      <View style={styles.actions}>
        <TouchableOpacity style={styles.nextBtn} onPress={goNext} activeOpacity={0.88}>
          <Text style={styles.nextText}>
            {index === SLIDES.length - 1 ? 'Get Started' : 'Next'}
          </Text>
        </TouchableOpacity>
        {index < SLIDES.length - 1 && (
          <TouchableOpacity onPress={done} style={styles.skip}>
            <Text style={styles.skipText}>Skip</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

const makeStyles = (colors) => StyleSheet.create({
  container:   { flex: 1, backgroundColor: colors.surface },
  slide:       { width, flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 36, paddingVertical: 48 },
  emojiCircle: { width: 150, height: 150, borderRadius: 75, backgroundColor: 'rgba(255,255,255,0.18)', alignItems: 'center', justifyContent: 'center', marginBottom: 44 },
  emoji:       { fontSize: 76 },
  title:       { fontSize: SIZES.xxxl, fontWeight: '900', color: colors.white, textAlign: 'center', lineHeight: 44, marginBottom: 18, letterSpacing: -0.5 },
  subtitle:    { fontSize: SIZES.md, color: 'rgba(255,255,255,0.82)', textAlign: 'center', lineHeight: 26 },
  dots:        { flexDirection: 'row', justifyContent: 'center', gap: 8, paddingVertical: 28 },
  dot:         { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.border },
  dotActive:   { width: 28, backgroundColor: colors.primary, borderRadius: 4 },
  actions:     { paddingHorizontal: 24, gap: 14 },
  nextBtn:     { backgroundColor: colors.primary, paddingVertical: 16, borderRadius: RADIUS.full, alignItems: 'center' },
  nextText:    { color: colors.white, fontWeight: '800', fontSize: SIZES.md, letterSpacing: 0.3 },
  skip:        { alignSelf: 'center', paddingVertical: 6 },
  skipText:    { color: colors.textLight, fontWeight: '600', fontSize: SIZES.base },
});
