import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Linking } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../utils/theme';
import { SIZES, RADIUS, SHADOWS } from '../../constants/theme';
import { SUPPORT } from '../../constants';
import Header from '../../components/common/Header';

const HELP_TOPICS = [
  { icon: 'bag-handle-outline', title: 'Order not delivered', sub: 'Issue with delivery status or missing order' },
  { icon: 'card-outline', title: 'Payment / refund', sub: 'Charged but order failed or refund pending' },
  { icon: 'location-outline', title: 'Address / location', sub: 'Change address or service not available' },
  { icon: 'person-circle-outline', title: 'Account / OTP login', sub: 'Login, OTP or profile help' },
];

export default function SupportScreen({ navigation }) {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const insets = useSafeAreaInsets();

  const openTel = () => Linking.openURL(`tel:${SUPPORT.phone}`).catch(() => {});
  const openWhatsApp = () => {
    const msg = encodeURIComponent('Hi Curry4U Support, I need help with my order.');
    Linking.openURL(`https://wa.me/${SUPPORT.whatsapp}?text=${msg}`).catch(() =>
      Linking.openURL(`whatsapp://send?phone=${SUPPORT.whatsapp}&text=${msg}`).catch(() => {})
    );
  };
  const openEmail = () => Linking.openURL(`mailto:${SUPPORT.email}?subject=${encodeURIComponent('Curry4U Support Request')}`).catch(() => {});

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <Header title="Help & Support" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.hero}>
          <View style={styles.heroIcon}>
            <Ionicons name="headset" size={30} color={colors.primary} />
          </View>
          <Text style={styles.heroTitle}>How can we help?</Text>
          <Text style={styles.heroSub}>Our team is here to help with orders, payments, delivery and account issues.</Text>
          <Text style={styles.hours}>{SUPPORT.hours}</Text>
        </View>

        <Text style={styles.sectionTitle}>Contact us</Text>
        <View style={styles.card}>
          <ContactRow icon="call" color={colors.success} title="Call support" value={SUPPORT.phone} onPress={openTel} colors={colors} />
          <ContactRow icon="logo-whatsapp" color="#25D366" title="WhatsApp" value="Chat with us" onPress={openWhatsApp} colors={colors} />
          <ContactRow icon="mail" color={colors.primary} title="Email" value={SUPPORT.email} onPress={openEmail} colors={colors} isLast />
        </View>

        <Text style={styles.sectionTitle}>Common help topics</Text>
        <View style={styles.card}>
          {HELP_TOPICS.map((t, i) => (
            <View key={t.title} style={[styles.topicRow, i === HELP_TOPICS.length - 1 && { borderBottomWidth: 0 }]}>
              <View style={styles.topicIcon}><Ionicons name={t.icon} size={18} color={colors.primary} /></View>
              <View style={{ flex: 1 }}>
                <Text style={styles.topicTitle}>{t.title}</Text>
                <Text style={styles.topicSub}>{t.sub}</Text>
              </View>
            </View>
          ))}
        </View>

        <View style={styles.note}>
          <Ionicons name="information-circle-outline" size={18} color={colors.primary} />
          <Text style={styles.noteText}>
            For fastest help, share your registered mobile number and order ID when contacting support.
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
        <Ionicons name={icon} size={20} color={color} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={[rowStyles.title, { color: colors.text }]}>{title}</Text>
        <Text style={[rowStyles.value, { color: colors.textMid }]}>{value}</Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={colors.textLight} />
    </TouchableOpacity>
  );
}

const rowStyles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 14, gap: 12 },
  iconWrap: { width: 42, height: 42, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: SIZES.base, fontWeight: '700' },
  value: { fontSize: SIZES.sm, marginTop: 2 },
});

const makeStyles = (colors) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { padding: 20, paddingBottom: 40 },
  hero: { backgroundColor: colors.surface, borderRadius: 24, padding: 22, alignItems: 'center', borderWidth: 1, borderColor: colors.border, marginBottom: 18, ...SHADOWS.sm },
  heroIcon: { width: 64, height: 64, borderRadius: 20, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  heroTitle: { fontSize: SIZES.xl, fontWeight: '900', color: colors.text },
  heroSub: { fontSize: SIZES.sm, color: colors.textMid, textAlign: 'center', lineHeight: 20, marginTop: 6 },
  hours: { marginTop: 10, fontSize: SIZES.xs, fontWeight: '700', color: colors.primary, backgroundColor: colors.primarySoft, paddingHorizontal: 12, paddingVertical: 6, borderRadius: RADIUS.full },
  sectionTitle: { fontSize: SIZES.md, fontWeight: '800', color: colors.text, marginBottom: 10 },
  card: { backgroundColor: colors.surface, borderRadius: 18, paddingHorizontal: 14, borderWidth: 1, borderColor: colors.border, marginBottom: 18, ...SHADOWS.sm },
  topicRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: colors.border },
  topicIcon: { width: 36, height: 36, borderRadius: 10, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  topicTitle: { fontSize: SIZES.sm, fontWeight: '700', color: colors.text },
  topicSub: { fontSize: SIZES.xs, color: colors.textMid, marginTop: 3, lineHeight: 18 },
  note: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, backgroundColor: colors.primarySoft, borderRadius: 14, padding: 14 },
  noteText: { flex: 1, fontSize: SIZES.xs, color: colors.textMid, lineHeight: 18 },
});
