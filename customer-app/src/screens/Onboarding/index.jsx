import React, { useRef, useState } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, Dimensions, Image } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { SIZES, RADIUS, SHADOWS } from '../../constants/theme';
import { useTheme } from '../../utils/theme';
import { ONBOARDING_SLIDES } from '../../constants';

const { width } = Dimensions.get('window');
const logo = require('../../../assets/images/curry4u_logo_no_yellow.png');

const SLIDE_IMAGES = {
  '1': require('../../../assets/images/chicken_curry.jpg'),
  '2': require('../../../assets/images/mixed_curry.jpg'),
  '3': require('../../../assets/images/egg_curry.jpg'),
};

function Slide({ item, styles, colors }) {
  return (
    <View style={styles.slide}>
      <View style={styles.photoCard}>
        <Image source={SLIDE_IMAGES[item.id]} style={styles.slideImage} resizeMode="cover" />
        <View style={styles.tagPill}>
          <Text style={styles.tagPillText}>{item.tag}</Text>
        </View>
      </View>

      <View style={styles.copy}>
        <Text style={styles.slideTitle}>{item.title}</Text>
        <Text style={styles.slideSubtitle}>{item.subtitle}</Text>
        <View style={styles.featureRow}>
          {['Freshly cooked', 'Clean packing', 'On-time delivery'].map((t) => (
            <View key={t} style={styles.featureChip}>
              <Ionicons name="checkmark-circle" size={13} color={colors.primary} />
              <Text style={styles.featureChipText}>{t}</Text>
            </View>
          ))}
        </View>
      </View>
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
      <View style={[styles.topBar, { paddingTop: insets.top + 10 }]}>
        <View style={styles.brandRow}>
          <Image source={logo} style={styles.brandLogo} resizeMode="contain" />
          <Text style={styles.brandText}>Curry4U</Text>
        </View>
        <TouchableOpacity onPress={skip} style={styles.skipBtn} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
          <Text style={styles.skipText}>Skip</Text>
        </TouchableOpacity>
      </View>

      <FlatList
        ref={flatRef}
        data={ONBOARDING_SLIDES}
        keyExtractor={(i) => i.id}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={(e) => setIndex(Math.round(e.nativeEvent.contentOffset.x / width))}
        renderItem={({ item }) => <Slide item={item} styles={styles} colors={colors} />}
        getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
      />

      <View style={[styles.footer, { paddingBottom: insets.bottom + 18 }]}>
        <View style={styles.dots}>
          {ONBOARDING_SLIDES.map((_, i) => (
            <View key={i} style={[styles.dot, i === index && styles.dotActive]} />
          ))}
        </View>

        <TouchableOpacity onPress={goNext} style={styles.nextBtn} activeOpacity={0.9}>
          <Text style={styles.nextText}>{index === ONBOARDING_SLIDES.length - 1 ? 'Get Started' : 'Next'}</Text>
          <Ionicons name="arrow-forward" size={18} color={colors.white} />
        </TouchableOpacity>
      </View>
    </View>
  );
}

const makeStyles = (colors) => StyleSheet.create({
  container:   { flex: 1, backgroundColor: colors.surface },
  topBar:      { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingBottom: 10 },
  brandRow:    { flexDirection: 'row', alignItems: 'center', gap: 8 },
  brandLogo:   { width: 30, height: 30 },
  brandText:   { fontSize: SIZES.md, fontWeight: '900', color: colors.text, letterSpacing: -0.3 },
  skipBtn:     { paddingHorizontal: 8, paddingVertical: 6 },
  skipText:    { fontSize: SIZES.sm, color: colors.primary, fontWeight: '800' },
  slide:       { width, flex: 1, paddingHorizontal: 20, paddingTop: 8 },
  photoCard:   { width: '100%', height: '52%', borderRadius: 22, overflow: 'hidden', backgroundColor: colors.surfaceAlt, ...SHADOWS.md },
  slideImage:  { width: '100%', height: '100%' },
  tagPill:     { position: 'absolute', top: 14, left: 14, backgroundColor: colors.surface, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 8 },
  tagPillText: { color: colors.primary, fontSize: 10, fontWeight: '900', textTransform: 'uppercase', letterSpacing: 0.7 },
  copy:        { paddingTop: 24 },
  slideTitle:  { fontSize: 34, fontWeight: '900', color: colors.text, lineHeight: 40, marginBottom: 10, letterSpacing: -0.7 },
  slideSubtitle: { fontSize: SIZES.base, color: colors.textMid, lineHeight: 22 },
  featureRow:  { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 18 },
  featureChip: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.surfaceAlt, paddingHorizontal: 10, paddingVertical: 8, borderRadius: 8, borderWidth: 1, borderColor: colors.border },
  featureChipText: { color: colors.text, fontSize: 11, fontWeight: '700' },
  footer:      { paddingHorizontal: 20, paddingTop: 14, backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.border },
  dots:        { flexDirection: 'row', justifyContent: 'center', gap: 7, marginBottom: 16 },
  dot:         { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.border },
  dotActive:   { width: 24, backgroundColor: colors.primary },
  nextBtn:     { backgroundColor: colors.primary, paddingVertical: 16, borderRadius: 14, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 8 },
  nextText:    { color: colors.white, fontWeight: '900', fontSize: SIZES.md },
});
