import { Dimensions } from 'react-native';

const { width, height } = Dimensions.get('window');

export const lightColors = {
  mode: 'light',
  primary:      '#F97316',
  primaryDark:  '#EA580C',
  primarySoft:  '#FFF1E8',
  secondary:    '#141826',
  secondaryMid: '#1D2438',
  accent:       '#2A334D',
  white:        '#FFFFFF',
  black:        '#000000',
  background:   '#F6F7FB',
  surface:      '#FFFFFF',
  surfaceAlt:   '#F3F4F8',
  border:       '#E7E9F0',
  text:         '#1C2233',
  textMid:      '#5C6475',
  textLight:    '#8A92A3',
  success:      '#16A34A',
  successSoft:  '#DCFCE7',
  error:        '#EF4444',
  warning:      '#F59E0B',
  info:         '#3B82F6',
  veg:          '#16A34A',
  nonVeg:       '#DC2626',
  overlay:      'rgba(10,14,24,0.45)',
  card:         '#FFFFFF',
  muted:        '#F3F4F8',
  inputBg:      '#FCFCFD',
  tabBar:       '#FFFFFF',
  tabBorder:    '#EDF0F5',
  statusBar:    'dark',
};

export const darkColors = {
  mode: 'dark',
  primary:      '#FB923C',
  primaryDark:  '#F97316',
  primarySoft:  '#2A1B12',
  secondary:    '#0F172A',
  secondaryMid: '#111827',
  accent:       '#24324A',
  white:        '#FFFFFF',
  black:        '#000000',
  background:   '#0B1220',
  surface:      '#121A2A',
  surfaceAlt:   '#182235',
  border:       '#24324A',
  text:         '#F8FAFC',
  textMid:      '#CBD5E1',
  textLight:    '#94A3B8',
  success:      '#22C55E',
  successSoft:  '#123522',
  error:        '#F87171',
  warning:      '#FBBF24',
  info:         '#60A5FA',
  veg:          '#22C55E',
  nonVeg:       '#F87171',
  overlay:      'rgba(2,6,23,0.6)',
  card:         '#121A2A',
  muted:        '#182235',
  inputBg:      '#0F1726',
  tabBar:       '#121A2A',
  tabBorder:    '#24324A',
  statusBar:    'light',
};

export const COLORS = lightColors; // backward compat

export const FONTS = {
  regular:    'System',
  medium:     'System',
  semiBold:   'System',
  bold:       'System',
};

export const SIZES = {
  xs:    10,
  sm:    12,
  base:  14,
  md:    16,
  lg:    18,
  xl:    20,
  xxl:   24,
  xxxl:  32,
  huge:  44,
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
    shadowOpacity: 0.22,
    shadowRadius: 24,
    elevation: 10,
  },
};

export const RADIUS = {
  sm:   10,
  md:   14,
  lg:   18,
  xl:   24,
  xxl:  30,
  full: 999,
};

export const getTheme = (mode = 'light') => {
  const colors = mode === 'dark' ? darkColors : lightColors;
  return { colors, isDark: mode === 'dark', mode: colors.mode, FONTS, SIZES, SHADOWS, RADIUS };
};
