import React, { useEffect, useState } from 'react';
import { Modal, View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../utils/theme';
import { SIZES, RADIUS, SHADOWS } from '../../constants/theme';

const listeners = new Set();
let currentPopup = null;

const ICONS = {
  success: 'checkmark-circle-outline',
  danger:  'alert-circle-outline',
  warning: 'warning-outline',
  primary: 'information-circle-outline',
  info:    'information-circle-outline',
};

function inferTone(title = '', message = '', buttons = []) {
  if (buttons.some((b) => b?.style === 'destructive')) return 'danger';
  const text = `${title} ${message}`.toLowerCase();
  if (/success|saved|submitted|delivered|confirmed|paid|added|updated|completed|✅/.test(text)) return 'success';
  if (/permission|required|enter a|select at|missing|warning/.test(text)) return 'warning';
  if (/error|fail|denied|cancel|could not|unable|issue/.test(text)) return 'danger';
  return 'primary';
}

function normalizePopup(config) {
  const title = config?.title || '';
  const message = config?.message || '';
  const buttons = Array.isArray(config?.buttons) && config.buttons.length > 0
    ? config.buttons
    : [{ text: 'OK', style: 'default' }];
  const tone = config?.tone || inferTone(title, message, buttons);
  const icon = config?.icon || ICONS[tone] || ICONS.primary;
  return { title, message, buttons, tone, icon };
}

export function showPopup(title, message, buttons, options = {}) {
  const cfg = typeof title === 'object' && title !== null
    ? { ...title, ...options }
    : { title, message, buttons, ...options };
  currentPopup = normalizePopup(cfg);
  listeners.forEach((fn) => fn(currentPopup));
}

export function hidePopup() {
  currentPopup = null;
  listeners.forEach((fn) => fn(null));
}

export function subscribePopup(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function PopupCard({ title, message, buttons, tone = 'primary', icon, onAction }) {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const resolvedTone = tone || inferTone(title, message, buttons);
  const accent = resolvedTone === 'success' ? colors.success
    : resolvedTone === 'danger' ? colors.error
    : resolvedTone === 'warning' ? colors.warning
    : colors.primary;
  const resolvedIcon = icon || ICONS[resolvedTone] || ICONS.primary;
  const items = Array.isArray(buttons) && buttons.length > 0
    ? buttons
    : [{ text: 'OK', style: 'default' }];

  return (
    <View style={styles.backdrop}>
      <TouchableOpacity
        style={StyleSheet.absoluteFill}
        activeOpacity={1}
        onPress={() => onAction(items.find((b) => b.style === 'cancel') || null)}
      />
      <View style={styles.card}>
        <View style={[styles.iconWrap, { backgroundColor: accent + '18', borderColor: accent + '45' }]}>
          <Ionicons name={resolvedIcon} size={28} color={accent} />
        </View>
        {title ? <Text style={styles.title}>{title}</Text> : null}
        {message ? <Text style={styles.message}>{message}</Text> : null}
        <View style={[styles.actions, items.length === 1 && { flexDirection: 'column' }]}>
          {items.map((btn, i) => {
            const isCancel = btn.style === 'cancel';
            const isDestructive = btn.style === 'destructive';
            const btnBg = isCancel ? colors.surface : isDestructive ? colors.error : colors.primary;
            return (
              <TouchableOpacity
                key={i}
                style={[styles.actionBtn, { backgroundColor: btnBg, borderColor: isCancel ? colors.border : btnBg }]}
                activeOpacity={0.85}
                onPress={() => onAction(btn)}
              >
                <Text style={[styles.actionText, isCancel && { color: colors.textMid }]}>
                  {btn.text || 'OK'}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>
    </View>
  );
}

export function PopupHost() {
  const [popup, setPopup] = useState(currentPopup);

  useEffect(() => subscribePopup(setPopup), []);

  const handleAction = (btn) => {
    hidePopup();
    if (btn?.onPress) {
      try { btn.onPress(); } catch (err) { console.warn('Popup action failed:', err?.message || err); }
    }
  };

  return (
    <Modal visible={!!popup} transparent animationType="fade" onRequestClose={() => handleAction(null)}>
      {popup ? (
        <PopupCard
          title={popup.title}
          message={popup.message}
          buttons={popup.buttons}
          tone={popup.tone}
          icon={popup.icon}
          onAction={handleAction}
        />
      ) : null}
    </Modal>
  );
}

const makeStyles = (colors) => StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: colors.overlay,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  card: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: colors.surface,
    borderRadius: 20,
    padding: 22,
    borderWidth: 1.5,
    borderColor: '#CFC6E6',
    alignItems: 'center',
    ...SHADOWS.lg,
  },
  iconWrap: {
    width: 58,
    height: 58,
    borderRadius: 29,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    marginBottom: 14,
  },
  title: {
    fontSize: SIZES.lg,
    fontWeight: '900',
    color: colors.text,
    textAlign: 'center',
    marginBottom: 8,
    letterSpacing: -0.2,
  },
  message: {
    fontSize: SIZES.sm,
    color: colors.textMid,
    textAlign: 'center',
    lineHeight: 20,
    fontWeight: '600',
    marginBottom: 22,
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
    width: '100%',
  },
  actionBtn: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    ...SHADOWS.sm,
  },
  actionText: {
    color: colors.white,
    fontWeight: '900',
    fontSize: SIZES.base,
  },
});
