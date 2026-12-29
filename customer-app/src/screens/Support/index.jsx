import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Linking } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../utils/theme';
import { SIZES, SHADOWS } from '../../constants/theme';
import { SUPPORT } from '../../constants';
import Header from '../../components/common/Header';

const HELP_TOPICS = [
  { icon: 'bag-handle-outline', title: 'Order not delivered', sub: 'Issue with delivery status or missing order' },
  { icon: 'card-outline', title: 'Payment / refund', sub: 'Charged but order failed or refund pending' },
  { icon: 'location-outline', title: 'Address / location', sub: 'Change address or service not available' },
  { icon: 'person-circle-outline', title: 'Account / OTP login', sub: 'Login, OTP or profile help' },
];

// Swiggy-style clean help centre: flat contact rows, hairline topic list.
export default function SupportScreen({ navigation }) {
  const { colors } = useTheme();
  const styles = makeStyles(colors);

  const openTel = () => Linking.openURL(`tel:${SUPPORT.phone}`).catch(() => {});
  const openWhatsApp = () => {
    const msg = encodeURIComponent('Hi Curry4U Support, I need help with my order.');
    Linking.openURL(`https://wa.me/${SUPPORT.whatsapp}?text=${msg}`).catch(() =>
      Linking.openURL(`whatsapp://send?phone=${SUPPORT.whatsapp}&text=${msg}`).catch(() => {})
    );
  };
  const openEmail = () => Linking.openURL(`mailto:${SUPPORT.email}?subject=${encodeURIComponent('Curry4U Support Request')}`).catch(() => {});

  return (
    <View style={styles.container}>
      <Header title="Help & Support" subtitle="We’re here to help" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.hero}>
          <View style={styles.heroIcon}><Ionicons name="headset-outline" size={26} color={colors.primary} /></View>
          <View style={{ flex: 1 }}>
            <Text style={styles.heroTitle}>Need a hand?</Text>
            <Text style={styles.heroSub}>Order issues, payments or location help — reach us directly.</Text>
            <Text style={styles.hours}>{SUPPORT.hours}</Text>
          </View>
        </View>

        <Text style={styles.sectionLabel}>CONTACT US</Text>
        <View style={styles.card}>
          <ContactRow icon="call" color={colors.success} title="Call support" value={SUPPORT.phone} onPress={openTel} colors={colors} />
          <ContactRow icon="logo-whatsapp" color="#25D366" title="WhatsApp" value="Chat with us" onPress={openWhatsApp} colors={colors} />
          <ContactRow icon="mail" color={colors.primary} title="Email" value={SUPPORT.email} onPress={openEmail} colors={colors} isLast />
        </View>

        <Text style={styles.sectionLabel}>COMMON HELP TOPICS</Text>
        <View style={styles.card}>
          {HELP_TOPICS.map((t, i) => (
            <View key={t.title} style={[styles.topicRow, i === HELP_TOPICS.length - 1 && { borderBottomWidth: 0 }]}>
              <View style={styles.topicIcon}><Ionicons name={t.icon} size={17} color={colors.primary} /></View>
              <View style={{ flex: 1 }}>
                <Text style={styles.topicTitle}>{t.title}</Text>
                <Text style={styles.topicSub}>{t.sub}</Text>
              </View>
            </View>
          ))}
        </View>

        <View style={styles.note}>
          <Ionicons name="information-circle-outline" size={16} color={colors.primary} />
          <Text style={styles.noteText}>
            For faster help, share your registered mobile number and order ID when contacting support.
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}

function ContactRow({ icon, color, title, value, onPress, colors, isLast }) {
  return (
    <TouchableOpacity style={[rowStyles.row, { borderBottomColor: colors.border, borderBottomWidth: isLast ? 0 : 1 }]} onPress={onPress} activeOpacity={0.8}>
      <View style={[rowStyles.iconWrap, { backgroundColor: color + '18' }]}>
        <Ionicons name={icon} size={19} color={color} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={[rowStyles.title, { color: colors.text }]}>{title}</Text>
        <Text style={[rowStyles.value, { color: colors.textMid }]}>{value}</Text>
      </View>
      <Ionicons name="chevron-forward" size={17} color={colors.textLight} />
    </TouchableOpacity>
  );
}

const rowStyles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 14, gap: 12 },
  iconWrap: { width: 40, height: 40, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: SIZES.base, fontWeight: '900' },
  value: { fontSize: SIZES.sm, marginTop: 2 },
});

const makeStyles = (colors) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 40 },
  hero: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: colors.surface, borderRadius: 14, padding: 16, marginBottom: 22, borderWidth: 1, borderColor: colors.border, ...SHADOWS.sm },
  heroIcon: { width: 46, height: 46, borderRadius: 12, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  heroTitle: { fontSize: SIZES.lg, fontWeight: '900', color: colors.text, marginBottom: 4 },
  heroSub: { fontSize: SIZES.xs, color: colors.textMid, lineHeight: 17 },
  hours: { fontSize: 10, fontWeight: '900', color: colors.primary, marginTop: 7, letterSpacing: 0.4 },
  sectionLabel: { fontSize: 10, fontWeight: '900', color: colors.textLight, letterSpacing: 1, marginBottom: 8 },
  card: { backgroundColor: colors.surface, borderRadius: 14, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 14, marginBottom: 20, ...SHADOWS.sm },
  topicRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: colors.border },
  topicIcon: { width: 34, height: 34, borderRadius: 9, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  topicTitle: { fontSize: SIZES.sm, fontWeight: '900', color: colors.text },
  topicSub: { fontSize: SIZES.xs, color: colors.textMid, marginTop: 3, lineHeight: 17 },
  note: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, backgroundColor: colors.primarySoft, padding: 13, borderRadius: 10 },
  noteText: { flex: 1, fontSize: SIZES.xs, color: colors.textMid, lineHeight: 18 },
});
