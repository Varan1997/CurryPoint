import { Dimensions } from 'react-native';

const { width, height } = Dimensions.get('window');

// EatClub India palette — Eastern Blue/Teal + Metallic Bronze + White
const TEAL = '#1DAAAA';
const TEAL_DARK = '#14878A';
const TEAL_LIGHT = '#4BC8C8';
const BRONZE = '#57371E';
const DEEP_BRONZE = '#2E2219';

// Curry4U signature combination: deep espresso-bronze canvas, elevated bronze
// surfaces, EatClub teal primary, warm ivory text.
export const lightColors = {
  mode: 'light',
  primary:       TEAL,
  primaryDark:   TEAL_DARK,
  primarySoft:   '#123A3C',
  secondary:     '#D6B091',
  secondaryMid:  '#B58C6B',
  accent:        '#C9A27A',
  white:         '#FFFFFF',
  black:         '#000000',
  background:    '#1F1712',
  surface:       '#2A211A',
  surfaceAlt:    '#352B22',
  surfaceLight:  '#403329',
  border:        '#4A3C30',
  text:          '#FBF6F0',
  textMid:       '#D8C6B4',
  textLight:     '#A69380',
  textMuted:     '#A69380',
  success:       '#4ADE80',
  successSoft:   '#163022',
  error:         '#FCA5A5',
  errorSoft:     '#3E211C',
  warning:       '#FBBF24',
  info:          TEAL,
  infoSoft:      '#123A3C',
  veg:           '#4ADE80',
  nonVeg:        '#FCA5A5',
  overlay:       'rgba(10,8,6,0.72)',
  card:          '#2A211A',
  muted:         '#352B22',
  inputBg:       '#241C16',
  tabBar:        '#2A211A',
  tabBorder:     '#4A3C30',
  heroFrom:      TEAL,
  heroTo:        TEAL_DARK,
  heroText:      '#FFFFFF',
  heroMid:       'rgba(255,255,255,0.82)',
  heroIconBg:    'rgba(255,255,255,0.18)',
  statusBar:     'light',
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
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
    elevation: 4,
  },
  md: {
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.45,
    shadowRadius: 16,
    elevation: 8,
  },
  lg: {
    shadowColor: TEAL,
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.25,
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
