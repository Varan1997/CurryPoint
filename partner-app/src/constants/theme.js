import { Dimensions } from 'react-native';

const { width, height } = Dimensions.get('window');

// App brand: 2 colors only — Crimson (primary) + Charcoal (secondary/neutral)
const CRIMSON = '#DC2626';
const CRIMSON_DARK = '#B91C1C';
const CRIMSON_LIGHT = '#F87171';
const CHARCOAL = '#1F2937';
const CHARCOAL_DARK = '#111827';

export const lightColors = {
  mode: 'light',
  primary:       CRIMSON,
  primaryDark:   CRIMSON_DARK,
  primarySoft:   '#FEF2F2',
  secondary:     CHARCOAL,
  secondaryMid:  '#374151',
  accent:        '#4B5563',
  white:         '#FFFFFF',
  black:         '#000000',
  background:    '#FCF8F8',
  surface:       '#FFFFFF',
  surfaceAlt:    '#FAF5F5',
  surfaceLight:  '#F5EFEF',
  border:        '#EDE5E5',
  text:          CHARCOAL,
  textMid:       '#5B6675',
  textLight:     '#8A94A3',
  textMuted:     '#8A94A3',
  success:       '#16A34A',
  successSoft:   '#ECFDF5',
  error:         CRIMSON_DARK,
  errorSoft:     '#FEF2F2',
  warning:       '#D97706',
  info:          CRIMSON,
  infoSoft:      '#FEF2F2',
  veg:           '#16A34A',
  nonVeg:        CRIMSON,
  overlay:       'rgba(17,24,39,0.45)',
  card:          '#FFFFFF',
  muted:         '#FAF5F5',
  inputBg:       '#FFFCFC',
  tabBar:        '#FFFFFF',
  tabBorder:     '#F3ECEC',
  heroFrom:      CRIMSON,
  heroTo:        '#991B1B',
  heroText:      '#FFFFFF',
  heroMid:       'rgba(255,255,255,0.82)',
  heroIconBg:    'rgba(255,255,255,0.18)',
  statusBar:     'dark',
};

export const darkColors = {
  mode: 'dark',
  primary:       CRIMSON_LIGHT,
  primaryDark:   CRIMSON,
  primarySoft:   '#3A1A1D',
  secondary:     CHARCOAL_DARK,
  secondaryMid:  '#1F2937',
  accent:        '#374151',
  white:         '#FFFFFF',
  black:         '#000000',
  background:    '#121418',
  surface:       '#1B2028',
  surfaceAlt:    '#242A34',
  surfaceLight:  '#303846',
  border:        '#3A4352',
  text:          '#F9FAFB',
  textMid:       '#D1D8E2',
  textLight:     '#98A4B5',
  textMuted:     '#98A4B5',
  success:       '#4ADE80',
  successSoft:   '#163022',
  error:         '#FCA5A5',
  errorSoft:     '#3A1A1D',
  warning:       '#FBBF24',
  info:          CRIMSON_LIGHT,
  infoSoft:      '#3A1A1D',
  veg:           '#4ADE80',
  nonVeg:        '#FCA5A5',
  overlay:       'rgba(3,6,10,0.68)',
  card:          '#1B2028',
  muted:         '#242A34',
  inputBg:       '#161A21',
  tabBar:        '#1B2028',
  tabBorder:     '#3A4352',
  heroFrom:      '#DC2626',
  heroTo:        '#7F1D1D',
  heroText:      '#FFFFFF',
  heroMid:       'rgba(255,255,255,0.82)',
  heroIconBg:    'rgba(255,255,255,0.16)',
  statusBar:     'light',
};

// Backward compatibility
export const COLORS = lightColors;

export const FONTS = {
  regular:  'System',
  medium:   'System',
  semiBold: 'System',
  bold:     'System',
};

export const SIZES = {
  xs:   10,
  sm:   12,
  base: 14,
  md:   16,
  lg:   18,
  xl:   20,
  xxl:  24,
  xxxl: 32,
  huge: 44,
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
    shadowColor: CRIMSON,
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.22,
    shadowRadius: 24,
    elevation: 10,
  },
  orange: {
    shadowColor: CRIMSON,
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
