import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { partnerAPI } from '../../services/api';
import { showPopup } from '../../components/common/Popup';
import { SIZES, RADIUS } from '../../constants/theme';
import { useTheme } from '../../utils/theme';

export default function AvailabilityScreen({ navigation, route }) {
  const { colors, isDark } = useTheme();
  const styles = makeStyles(colors, isDark);
  const { scheduleId } = route.params || {};
  const [responding, setResponding] = useState(false);
  const insets = useSafeAreaInsets();

  const respond = async (response) => {
    if (!scheduleId) { showPopup('No active schedule', 'Please wait for the availability request.'); return; }
    setResponding(true);
    try {
      await partnerAPI.respondAvailability({ scheduleId, response });
      showPopup(
        response === 'yes' ? 'Marked Available' : 'Marked Unavailable',
        response === 'yes' ? 'You\'ll receive delivery groups after booking closes.' : 'You won\'t receive groups for this operation.',
        [{ text: 'OK', onPress: () => navigation.goBack() }],
        { tone: response === 'yes' ? 'success' : 'warning' }
      );
    } catch (err) {
      console.warn('Availability response failed:', err?.message || err);
    }
    setResponding(false);
  };

  return (
    <LinearGradient colors={isDark ? [colors.secondary, colors.background] : [colors.primarySoft, colors.background]} style={[styles.container, { paddingTop: insets.top, paddingBottom: insets.bottom + 24 }]}>
      <View style={styles.content}>
        <Text style={styles.time}>⏰</Text>
        <Text style={styles.title}>Availability Confirmation</Text>
        <Text style={styles.subtitle}>
          Today's delivery operation is starting soon.{'\n'}Are you available to deliver?
        </Text>

        <View style={styles.note}>
          <Text style={styles.noteText}>
            • No response = unavailable{'\n'}
            • Groups are distributed only to available partners{'\n'}
            • You have 1 hour to respond
          </Text>
        </View>

        <TouchableOpacity style={styles.yesBtn} onPress={() => respond('yes')} disabled={responding}>
          <Text style={styles.yesBtnText}>{responding ? 'Saving…' : '✅ Yes, I\'m Available'}</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.noBtn} onPress={() => respond('no')} disabled={responding}>
          <Text style={styles.noBtnText}>{responding ? 'Saving…' : '❌ Not Available Today'}</Text>
        </TouchableOpacity>
      </View>
    </LinearGradient>
  );
}

const makeStyles = (colors, isDark) => StyleSheet.create({
  container: { flex: 1 },
  content:   { flex: 1, padding: 32, alignItems: 'center', justifyContent: 'center' },
  time:      { fontSize: 72, marginBottom: 24 },
  title:     { fontSize: SIZES.xxl, fontWeight: '800', color: colors.text, textAlign: 'center', marginBottom: 12 },
  subtitle:  { fontSize: SIZES.base, color: colors.textMid, textAlign: 'center', lineHeight: 24, marginBottom: 32 },
  note:      { backgroundColor: colors.surface, borderRadius: RADIUS.xl, padding: 20, width: '100%', marginBottom: 32, borderWidth: 1, borderColor: colors.border },
  noteText:  { fontSize: SIZES.sm, color: colors.textMid, lineHeight: 22 },
  yesBtn:    { backgroundColor: colors.success, borderRadius: RADIUS.xl, padding: 18, width: '100%', alignItems: 'center', marginBottom: 12 },
  yesBtnText:{ color: colors.white, fontWeight: '800', fontSize: SIZES.base },
  noBtn:     { backgroundColor: colors.surface, borderRadius: RADIUS.xl, padding: 18, width: '100%', alignItems: 'center', borderWidth: 1, borderColor: colors.border },
  noBtnText: { color: colors.textMid, fontWeight: '700', fontSize: SIZES.base },
});

