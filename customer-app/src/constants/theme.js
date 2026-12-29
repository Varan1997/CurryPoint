import { Dimensions } from 'react-native';

const { width, height } = Dimensions.get('window');

// EatClub India palette — Eastern Blue/Teal + Metallic Bronze + White
const TEAL = '#1DAAAA';
const TEAL_DARK = '#14878A';
const TEAL_LIGHT = '#4BC8C8';
const BRONZE = '#57371E';
const DEEP_BRONZE = '#2E2219';

export const lightColors = {
  mode: 'light',
  primary:       TEAL,
  primaryDark:   TEAL_DARK,
  primarySoft:   '#E7F7F7',
  secondary:     BRONZE,
  secondaryMid:  '#7A5A40',
  accent:        BRONZE,
  white:         '#FFFFFF',
  black:         '#000000',
  background:    '#FCFAF8',
  surface:       '#FFFFFF',
  surfaceAlt:    '#FBF7F3',
  surfaceLight:  '#F3EDE6',
  border:        '#EDE5DC',
  text:          DEEP_BRONZE,
  textMid:       '#6B5B4E',
  textLight:     '#9A8C80',
  textMuted:     '#9A8C80',
  success:       '#16A34A',
  successSoft:   '#ECFDF5',
  error:         '#C83E2B',
  errorSoft:     '#FEF3F0',
  warning:       '#C77700',
  info:          TEAL,
  infoSoft:      '#E7F7F7',
  veg:           '#16A34A',
  nonVeg:        '#C83E2B',
  overlay:       'rgba(46,34,25,0.45)',
  card:          '#FFFFFF',
  muted:         '#FBF7F3',
  inputBg:       '#FFFEFC',
  tabBar:        '#FFFFFF',
  tabBorder:     '#F1E9E0',
  heroFrom:      TEAL,
  heroTo:        TEAL_DARK,
  heroText:      '#FFFFFF',
  heroMid:       'rgba(255,255,255,0.82)',
  heroIconBg:    'rgba(255,255,255,0.18)',
  statusBar:     'dark',
};

export const darkColors = {
  mode: 'dark',
  primary:       TEAL_LIGHT,
  primaryDark:   TEAL,
  primarySoft:   '#123739',
  secondary:     '#D6B091',
  secondaryMid:  '#B58C6B',
  accent:        '#C69F7E',
  white:         '#FFFFFF',
  black:         '#000000',
  background:    '#141210',
  surface:       '#1F1B17',
  surfaceAlt:    '#2A241E',
  surfaceLight:  '#362E26',
  border:        '#443A31',
  text:          '#FBF8F4',
  textMid:       '#DED2C6',
  textLight:     '#A99A8C',
  textMuted:     '#A99A8C',
  success:       '#4ADE80',
  successSoft:   '#163022',
  error:         '#FCA5A5',
  errorSoft:     '#3E211C',
  warning:       '#FBBF24',
  info:          TEAL_LIGHT,
  infoSoft:      '#123739',
  veg:           '#4ADE80',
  nonVeg:        '#FCA5A5',
  overlay:       'rgba(10,8,6,0.68)',
  card:          '#1F1B17',
  muted:         '#2A241E',
  inputBg:       '#181512',
  tabBar:        '#1F1B17',
  tabBorder:     '#443A31',
  heroFrom:      TEAL,
  heroTo:        '#126B6E',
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
    shadowColor: TEAL,
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.22,
    shadowRadius: 24,
    elevation: 10,
  },
  orange: {
    shadowColor: TEAL,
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
