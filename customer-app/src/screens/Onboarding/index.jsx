import React, { useRef, useState } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, Dimensions, Image } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { SIZES, RADIUS, SHADOWS } from '../../constants/theme';
import { useTheme } from '../../utils/theme';
import { ONBOARDING_SLIDES } from '../../constants';

const { width, height } = Dimensions.get('window');

const SLIDE_IMAGES = {
  '1': require('../../../assets/images/chicken_curry.jpg'),
  '2': require('../../../assets/images/mixed_curry.jpg'),
  '3': require('../../../assets/images/egg_curry.jpg'),
};

function Slide({ item, styles }) {
  return (
    <View style={styles.slide}>
      <Image source={SLIDE_IMAGES[item.id]} style={styles.slideImage} resizeMode="cover" />
      <LinearGradient colors={['rgba(0,0,0,0.05)', 'rgba(17,24,39,0.45)', item.bg[1]]} locations={[0, 0.42, 1]} style={styles.slideOverlay}>
        <View style={styles.topRow}>
          <View style={styles.brandPill}>
            <Text style={styles.brandPillText}>Curry4U</Text>
          </View>
          <View style={styles.tagPill}>
            <Text style={styles.tagPillText}>{item.tag}</Text>
          </View>
        </View>

        <View style={styles.bottomCard}>
          <View style={styles.emojiCircle}>
            <Text style={styles.emoji}>{item.emoji}</Text>
          </View>
          <Text style={styles.slideTitle}>{item.title}</Text>
          <Text style={styles.slideSubtitle}>{item.subtitle}</Text>

          <View style={styles.featureRow}>
            {['Freshly cooked', 'Clean packing', 'On-time delivery'].map((t) => (
              <View key={t} style={styles.featureChip}>
                <Ionicons name="checkmark-circle" size={13} color="#FECACA" />
                <Text style={styles.featureChipText}>{t}</Text>
              </View>
            ))}
          </View>
        </View>
      </LinearGradient>
    </View>
  );
}

export default function OnboardingScreen({ navigation }) {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const [index, setIndex] = useState(0);
  const flatRef = useRef(null);
  const insets = useSafeAreaInsets();

  const goNext = () => {
    if (index < ONBOARDING_SLIDES.length - 1) {
      const next = index + 1;
      flatRef.current?.scrollToIndex({ index: next, animated: true });
      setIndex(next);
    } else {
      navigation.replace('Register');
    }
  };

  const skip = () => navigation.replace('Register');

  return (
    <View style={styles.container}>
      <FlatList
        ref={flatRef}
        data={ONBOARDING_SLIDES}
        keyExtractor={(i) => i.id}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={(e) => setIndex(Math.round(e.nativeEvent.contentOffset.x / width))}
        renderItem={({ item }) => <Slide item={item} styles={styles} />}
        getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
      />

      <View style={[styles.footer, { paddingBottom: insets.bottom + 18 }]}>
        <View style={styles.dots}>
          {ONBOARDING_SLIDES.map((_, i) => (
            <View key={i} style={[styles.dot, i === index && styles.dotActive]} />
          ))}
        </View>

        <View style={styles.actionsRow}>
          <TouchableOpacity onPress={skip} style={styles.skipBtn} activeOpacity={0.8}>
            <Text style={styles.skipText}>Skip</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={goNext} style={styles.nextBtn} activeOpacity={0.9}>
            <Text style={styles.nextText}>{index === ONBOARDING_SLIDES.length - 1 ? 'Get Started' : 'Next'}</Text>
            <Ionicons name="arrow-forward" size={18} color={colors.white} />
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}

const makeStyles = (colors) => StyleSheet.create({
  container: { flex: 1, backgroundColor: '#111827' },
  slide: { width, height: '100%' },
  slideImage: { ...StyleSheet.absoluteFillObject, width, height: '100%' },
  slideOverlay: { flex: 1, paddingHorizontal: 24, paddingTop: 56, paddingBottom: 210, justifyContent: 'space-between' },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  brandPill: { backgroundColor: 'rgba(255,255,255,0.18)', paddingHorizontal: 14, paddingVertical: 8, borderRadius: RADIUS.full, borderWidth: 1, borderColor: 'rgba(255,255,255,0.2)' },
  brandPillText: { color: colors.white, fontWeight: '900', fontSize: SIZES.sm, letterSpacing: 0.3 },
  tagPill: { backgroundColor: 'rgba(220,38,38,0.9)', paddingHorizontal: 12, paddingVertical: 7, borderRadius: RADIUS.full },
  tagPillText: { color: colors.white, fontWeight: '800', fontSize: 10, textTransform: 'uppercase', letterSpacing: 0.8 },
  bottomCard: { paddingBottom: 10 },
  emojiCircle: { width: 64, height: 64, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.16)', alignItems: 'center', justifyContent: 'center', marginBottom: 18, borderWidth: 1, borderColor: 'rgba(255,255,255,0.18)' },
  emoji: { fontSize: 32 },
  slideTitle: { fontSize: 42, fontWeight: '900', color: colors.white, lineHeight: 48, marginBottom: 14, letterSpacing: -0.8 },
  slideSubtitle: { fontSize: SIZES.md, color: 'rgba(255,255,255,0.86)', lineHeight: 24, maxWidth: '92%' },
  featureRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 22 },
  featureChip: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(0,0,0,0.22)', paddingHorizontal: 10, paddingVertical: 8, borderRadius: RADIUS.full, borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)' },
  featureChipText: { color: 'rgba(255,255,255,0.92)', fontSize: 11, fontWeight: '700' },
  footer: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 24, paddingTop: 18, backgroundColor: 'rgba(17,24,39,0.18)' },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 8, marginBottom: 20 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.35)' },
  dotActive: { width: 28, backgroundColor: colors.primary },
  actionsRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  skipBtn: { paddingVertical: 14, paddingHorizontal: 10, minWidth: 72, alignItems: 'center' },
  skipText: { fontSize: SIZES.base, color: 'rgba(255,255,255,0.78)', fontWeight: '700' },
  nextBtn: { flex: 1, backgroundColor: colors.primary, paddingVertical: 16, borderRadius: RADIUS.full, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 8, ...SHADOWS.md },
  nextText: { color: colors.white, fontWeight: '900', fontSize: SIZES.md, letterSpacing: 0.2 },
});
