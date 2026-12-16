import { Dimensions } from 'react-native';

const { width, height } = Dimensions.get('window');

export const lightColors = {
  mode: 'light',
  primary:       '#F97316',
  primaryDark:   '#EA580C',
  primarySoft:   '#FFF1E8',
  secondary:     '#141826',
  secondaryMid:  '#1D2438',
  accent:        '#2A334D',
  white:         '#FFFFFF',
  black:         '#000000',
  background:    '#F6F7FB',
  surface:       '#FFFFFF',
  surfaceAlt:    '#F3F4F8',
  surfaceLight:  '#E9ECF3',
  border:        '#E7E9F0',
  text:          '#1C2233',
  textMid:       '#5C6475',
  textLight:     '#8A92A3',
  success:       '#16A34A',
  successSoft:   '#ECFDF5',
  error:         '#EF4444',
  errorSoft:     '#FFF1F2',
  warning:       '#F59E0B',
  info:          '#3B82F6',
  infoSoft:      '#EFF6FF',
  overlay:       'rgba(10,14,24,0.45)',
  card:          '#FFFFFF',
  muted:         '#F3F4F8',
  inputBg:       '#FCFCFD',
  tabBar:        '#FFFFFF',
  tabBorder:     '#EDF0F5',
  heroFrom:      '#1D2438',
  heroTo:        '#141826',
  heroText:      '#FFFFFF',
  heroMid:       'rgba(255,255,255,0.72)',
  heroIconBg:    'rgba(249,115,22,0.18)',
  statusBar:     'dark',
};

export const darkColors = {
  mode: 'dark',
  primary:       '#FB923C',
  primaryDark:   '#F97316',
  primarySoft:   '#2A1B12',
  secondary:     '#0B1220',
  secondaryMid:  '#111827',
  accent:        '#24324A',
  white:         '#FFFFFF',
  black:         '#000000',
  background:    '#0B1220',
  surface:       '#121A2A',
  surfaceAlt:    '#182235',
  surfaceLight:  '#21304A',
  border:        '#24324A',
  text:          '#F8FAFC',
  textMid:       '#CBD5E1',
  textLight:     '#94A3B8',
  success:       '#22C55E',
  successSoft:   '#0E2A1D',
  error:         '#F87171',
  errorSoft:     '#2A1416',
  warning:       '#FBBF24',
  info:          '#60A5FA',
  infoSoft:      '#12213A',
  overlay:       'rgba(2,6,23,0.65)',
  card:          '#121A2A',
  muted:         '#182235',
  inputBg:       '#0F1726',
  tabBar:        '#121A2A',
  tabBorder:     '#24324A',
  heroFrom:      '#31210F',
  heroTo:        '#111827',
  heroText:      '#FFFFFF',
  heroMid:       'rgba(248,250,252,0.72)',
  heroIconBg:    'rgba(251,146,60,0.18)',
  statusBar:     'light',
};

// Backward compatibility for any file not yet converted
export const COLORS = darkColors;

export const FONTS = {
  regular: 'System',
  medium: 'System',
  semiBold: 'System',
  bold: 'System',
};

export const SIZES = {
  xs: 10,
  sm: 12,
  base: 14,
  md: 16,
  lg: 18,
  xl: 20,
  xxl: 24,
  xxxl: 32,
  width,
  height,
};

export const SHADOWS = {
  sm: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 2,
  },
  md: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.14,
    shadowRadius: 20,
    elevation: 5,
  },
  lg: {
    shadowColor: '#F97316',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.25,
    shadowRadius: 24,
    elevation: 10,
  },
  orange: {
    shadowColor: '#F97316',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.25,
    shadowRadius: 24,
    elevation: 10,
  },
};

export const RADIUS = {
  sm: 10,
  md: 14,
  lg: 18,
  xl: 24,
  xxl: 30,
  full: 999,
};

export const getTheme = (mode = 'dark') => {
  const colors = mode === 'light' ? lightColors : darkColors;
  return {
    colors,
    isDark: mode === 'dark',
    mode: colors.mode,
    FONTS,
    SIZES,
    SHADOWS,
    RADIUS,
  };
};
