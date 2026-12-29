import React, { useCallback, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Platform, RefreshControl } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useDispatch, useSelector } from 'react-redux';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { logoutCustomer, setCustomer } from '../../store/slices/authSlice';
import { customerAPI } from '../../services/api';
import { setItem } from '../../utils/storage';
import { STORAGE_KEYS } from '../../constants';
import { useTheme } from '../../utils/theme';
import { SIZES, SHADOWS } from '../../constants/theme';
import Header from '../../components/common/Header';
import ConfirmModal from '../../components/common/ConfirmModal';
import { showPopup } from '../../components/common/Popup';

// Swiggy-style clean profile: flat white account block, hairline rows, flat address cards.
export default function ProfileScreen({ navigation }) {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const insets = useSafeAreaInsets();
  const dispatch = useDispatch();
  const { customer } = useSelector((s) => s.auth);
  const [refreshing, setRefreshing] = useState(false);
  const [logoutVisible, setLogoutVisible] = useState(false);

  const persist = async (updated) => {
    if (!updated) return;
    await setItem(STORAGE_KEYS.CUSTOMER_DATA, JSON.stringify(updated));
    dispatch(setCustomer(updated));
  };

  const load = async () => {
    try {
      const res = await customerAPI.getMe();
      await persist(res.data?.data);
    } catch {}
  };

  useFocusEffect(useCallback(() => { load(); }, []));

  const onRefresh = async () => { setRefreshing(true); await load(); setRefreshing(false); };

  const doLogout = async () => {
    await dispatch(logoutCustomer());
    const rootNav = navigation.getParent?.() || navigation;
    rootNav.reset({ index: 0, routes: [{ name: 'Register' }] });
  };

  const handleLogout = () => setLogoutVisible(true);

  const coords = customer?.registeredLocation?.coordinates;
  const lat = Array.isArray(coords) ? coords[1] : null;
  const lng = Array.isArray(coords) ? coords[0] : null;
  const address = [customer?.houseNumber, customer?.addressLine, customer?.landmark].filter(Boolean).join(', ')
    || customer?.formattedAddress
    || (lat != null && lng != null ? `${Number(lat).toFixed(5)}, ${Number(lng).toFixed(5)}` : 'Not set');

  const addresses = Array.isArray(customer?.addresses) ? customer.addresses : [];

  const setDefault = async (id) => {
    try {
      const res = await customerAPI.setDefaultAddress(id);
      await persist(res.data?.data);
    } catch (e) {
      console.warn('Set default address failed:', e?.message || e);
    }
  };

  const removeAddress = async (id) => {
    const run = async () => {
      try {
        const res = await customerAPI.deleteAddress(id);
        await persist(res.data?.data);
      } catch (e) {
        console.warn('Delete address failed:', e?.message || e);
      }
    };
    if (Platform.OS === 'web') { if (window.confirm('Delete this address?')) run(); return; }
    showPopup('Delete address', 'Remove this saved address?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: run },
    ]);
  };

  return (
    <View style={styles.container}>
      <Header title="My Profile" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 40 }]} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />} showsVerticalScrollIndicator={false}>
        <View style={styles.accountCard}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{(customer?.name || 'C').trim().charAt(0).toUpperCase()}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.name} numberOfLines={1}>{customer?.name || 'Customer'}</Text>
            <Text style={styles.mobile}>+91 {customer?.mobile || '-'}</Text>
            <View style={[styles.badge, { backgroundColor: customer?.isEligible ? colors.successSoft : colors.errorSoft }]}>
              <View style={[styles.badgeDot, { backgroundColor: customer?.isEligible ? colors.success : colors.error }]} />
              <Text style={[styles.badgeText, { color: customer?.isEligible ? colors.success : colors.error }]}>
                {customer?.isEligible ? 'Serviceable area' : 'Location not verified'}
              </Text>
            </View>
          </View>
        </View>

        <View style={styles.sectionLabelWrap}><Text style={styles.sectionLabel}>ACCOUNT DETAILS</Text></View>
        <View style={styles.card}>
          <Row icon="person-outline" label="Name" value={customer?.name || '-'} colors={colors} />
          <Row icon="call-outline" label="Mobile" value={customer?.mobile ? `+91 ${customer.mobile}` : '-'} colors={colors} />
          <Row icon="location-outline" label="Default address" value={address} colors={colors} multiline isLast />
        </View>

        <View style={styles.sectionHeader}>
          <View>
            <Text style={styles.sectionTitle}>Saved addresses</Text>
            <Text style={styles.sectionSub}>For faster checkout</Text>
          </View>
          <TouchableOpacity style={styles.addBtn} onPress={() => navigation.navigate('LocationSetup', { mode: 'addAddress', returnTo: 'Profile', makeDefault: addresses.length === 0 })}>
            <Ionicons name="add" size={15} color={colors.white} />
            <Text style={styles.addBtnText}>Add</Text>
          </TouchableOpacity>
        </View>

        {addresses.length === 0 ? (
          <View style={styles.emptyCard}>
            <Ionicons name="location-outline" size={26} color={colors.primary} />
            <Text style={styles.emptyTitle}>No saved addresses</Text>
            <Text style={styles.emptyText}>Add your home or work address for a smoother ordering experience.</Text>
          </View>
        ) : (
          addresses.map((a) => {
            const aCoords = a?.location?.coordinates || [];
            const aText = [a.houseNumber, a.addressLine, a.landmark].filter(Boolean).join(', ') || a.formattedAddress || (aCoords.length === 2 ? `${Number(aCoords[1]).toFixed(5)}, ${Number(aCoords[0]).toFixed(5)}` : 'Address');
            return (
              <View key={String(a._id || a.label + aText)} style={styles.addrCard}>
                <View style={styles.addrTop}>
                  <View style={styles.addrIcon}><Ionicons name={a.isDefault ? 'home' : 'location-outline'} size={17} color={colors.primary} /></View>
                  <View style={{ flex: 1 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                      <Text style={styles.addrLabel}>{a.label || 'Address'}</Text>
                      {a.isDefault ? <View style={styles.defaultPill}><Text style={styles.defaultPillText}>Default</Text></View> : null}
                    </View>
                    <Text style={styles.addrText}>{aText}</Text>
                  </View>
                </View>
                <View style={styles.addrActions}>
                  {!a.isDefault ? (
                    <TouchableOpacity onPress={() => setDefault(a._id)} style={styles.addrActionBtn}>
                      <Text style={styles.addrActionText}>Set default</Text>
                    </TouchableOpacity>
                  ) : <View /> }
                  <TouchableOpacity onPress={() => removeAddress(a._id)} style={styles.addrActionBtn}>
                    <Text style={[styles.addrActionText, { color: colors.error }]}>Delete</Text>
                  </TouchableOpacity>
                </View>
              </View>
            );
          })
        )}

        <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout}>
          <Ionicons name="log-out-outline" size={17} color={colors.error} />
          <Text style={styles.logoutText}>Logout</Text>
        </TouchableOpacity>
      </ScrollView>
      <ConfirmModal
        visible={logoutVisible}
        onClose={() => setLogoutVisible(false)}
        onConfirm={doLogout}
        title="Logout?"
        message="You'll need to sign in again to place or track orders."
        confirmTitle="Logout"
        cancelTitle="Stay"
        icon="log-out-outline"
        tone="danger"
      />
    </View>
  );
}

function Row({ icon, label, value, colors, multiline, isLast }) {
  return (
    <View style={{ flexDirection: 'row', paddingVertical: 14, borderBottomWidth: isLast ? 0 : 1, borderBottomColor: colors.border, gap: 12 }}>
      <View style={{ width: 36, height: 36, borderRadius: 9, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
        <Ionicons name={icon} size={17} color={colors.primary} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: 10, color: colors.textLight, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.6, marginBottom: 4 }}>{label}</Text>
        <Text style={{ fontSize: SIZES.sm, color: colors.text, lineHeight: 19, fontWeight: '700' }} numberOfLines={multiline ? 4 : 1}>{value}</Text>
      </View>
    </View>
  );
}

const makeStyles = (colors) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: 16, paddingTop: 16 },
  accountCard: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: colors.surface, borderRadius: 14, padding: 16, borderWidth: 1, borderColor: colors.border, ...SHADOWS.sm },
  avatar: { width: 60, height: 60, borderRadius: 14, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: colors.white, fontSize: 28, fontWeight: '900' },
  name: { fontSize: SIZES.lg, fontWeight: '900', color: colors.text, marginBottom: 2 },
  mobile: { fontSize: SIZES.sm, color: colors.textMid, marginBottom: 8, fontWeight: '600' },
  badge: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 6, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 },
  badgeDot: { width: 6, height: 6, borderRadius: 3 },
  badgeText: { fontSize: 10, fontWeight: '800' },
  sectionLabelWrap: { paddingTop: 20, paddingBottom: 8 },
  sectionLabel: { fontSize: 10, fontWeight: '900', color: colors.textLight, letterSpacing: 1 },
  card: { backgroundColor: colors.surface, borderRadius: 12, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 14, ...SHADOWS.sm },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 22, marginBottom: 12 },
  sectionSub: { fontSize: SIZES.xs, color: colors.textLight, marginTop: 2 },
  sectionTitle: { fontSize: SIZES.lg, fontWeight: '900', color: colors.text },
  addBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: colors.primary, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8 },
  addBtnText: { color: colors.white, fontWeight: '900', fontSize: SIZES.xs },
  emptyCard: { backgroundColor: colors.surface, borderRadius: 12, padding: 24, borderWidth: 1, borderColor: colors.border, alignItems: 'center', ...SHADOWS.sm },
  emptyTitle: { fontSize: SIZES.base, fontWeight: '900', color: colors.text, marginTop: 10, marginBottom: 6 },
  emptyText: { color: colors.textMid, fontSize: SIZES.sm, lineHeight: 19, textAlign: 'center' },
  addrCard: { backgroundColor: colors.surface, borderRadius: 12, padding: 14, borderWidth: 1, borderColor: colors.border, marginBottom: 10, ...SHADOWS.sm },
  addrTop: { flexDirection: 'row', gap: 12 },
  addrIcon: { width: 36, height: 36, borderRadius: 9, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  addrLabel: { fontSize: SIZES.base, fontWeight: '900', color: colors.text },
  addrText: { fontSize: SIZES.sm, color: colors.textMid, lineHeight: 19 },
  defaultPill: { backgroundColor: colors.primarySoft, paddingHorizontal: 7, paddingVertical: 3, borderRadius: 6 },
  defaultPillText: { fontSize: 10, fontWeight: '800', color: colors.primary },
  addrActions: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 12, paddingTop: 10, borderTopWidth: 1, borderTopColor: colors.border },
  addrActionBtn: { paddingVertical: 3 },
  addrActionText: { fontSize: SIZES.xs, fontWeight: '900', color: colors.primary },
  logoutBtn: { marginTop: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.error + '50', paddingVertical: 14, borderRadius: 10 },
  logoutText: { color: colors.error, fontWeight: '900', fontSize: SIZES.base },
});
