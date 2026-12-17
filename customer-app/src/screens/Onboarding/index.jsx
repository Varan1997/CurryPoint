import React, { useRef, useState } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, Dimensions, Animated } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SIZES, RADIUS } from '../../constants/theme';
import { useTheme } from '../../utils/theme';
import { ONBOARDING_SLIDES } from '../../constants';
import Button from '../../components/common/Button';

const { width } = Dimensions.get('window');

function Slide({ item, styles }) {
  return (
    <LinearGradient colors={item.bg} style={styles.slide}>
      <View style={styles.emojiCircle}>
        <Text style={styles.emoji}>{item.emoji}</Text>
      </View>
      <Text style={styles.slideTitle}>{item.title}</Text>
      <Text style={styles.slideSubtitle}>{item.subtitle}</Text>
    </LinearGradient>
  );
}

export default function OnboardingScreen({ navigation }) {
  const { colors, isDark } = useTheme();
  const styles = makeStyles(colors, isDark);
  const [index, setIndex] = useState(0);
  const flatRef = useRef(null);
  const insets  = useSafeAreaInsets();

  const goNext = () => {
    if (index < ONBOARDING_SLIDES.length - 1) {
      flatRef.current?.scrollToIndex({ index: index + 1, animated: true });
      setIndex(index + 1);
    } else {
      navigation.replace('Register');
    }
  };

  const skip = () => navigation.replace('Register');

  return (
    <View style={[styles.container, { paddingBottom: insets.bottom + 16 }]}>
      <FlatList
        ref={flatRef}
        data={ONBOARDING_SLIDES}
        keyExtractor={(i) => i.id}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        scrollEnabled={false}
        renderItem={({ item }) => <Slide item={item} styles={styles} />}
      />

      {/* Dots */}
      <View style={styles.dots}>
        {ONBOARDING_SLIDES.map((_, i) => (
          <View key={i} style={[styles.dot, i === index && styles.dotActive]} />
        ))}
      </View>

      <View style={styles.actions}>
        <Button title={index === ONBOARDING_SLIDES.length - 1 ? 'Get Started' : 'Next'} onPress={goNext} size="full" />
        {index < ONBOARDING_SLIDES.length - 1 && (
          <TouchableOpacity onPress={skip} style={styles.skip}>
            <Text style={styles.skipText}>Skip</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

const makeStyles = (colors, isDark) => StyleSheet.create({
  container:    { flex: 1, backgroundColor: colors.surface },
  slide:        { width, flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32 },
  emojiCircle:  { width: 140, height: 140, borderRadius: 70, backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center', marginBottom: 40 },
  emoji:        { fontSize: 72 },
  slideTitle:   { fontSize: SIZES.xxxl, fontWeight: '800', color: colors.white, textAlign: 'center', lineHeight: 40, marginBottom: 16 },
  slideSubtitle:{ fontSize: SIZES.md, color: 'rgba(255,255,255,0.85)', textAlign: 'center', lineHeight: 24 },
  dots:         { flexDirection: 'row', justifyContent: 'center', gap: 8, paddingVertical: 24 },
  dot:          { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.border },
  dotActive:    { width: 24, backgroundColor: colors.primary },
  actions:      { paddingHorizontal: 24, gap: 12 },
  skip:         { alignSelf: 'center', paddingVertical: 8 },
  skipText:     { fontSize: SIZES.base, color: colors.textLight, fontWeight: '500' },
});
