import { Dimensions } from 'react-native';

const { width, height } = Dimensions.get('window');

// Curry4U palette (pixel-sampled reference): purple + white + very-light-gray,
// charcoal text, green money/success accents, subtle gold decorative accent.
const PURPLE = '#5F3CAD';
const PURPLE_DARK = '#4B2990';
const GOLD = '#BEC24D';

export const lightColors = {
  mode: 'light',
  primary:       PURPLE,
  primaryDark:   PURPLE_DARK,
  primarySoft:   '#EFEAF9',
  secondary:     PURPLE_DARK,
  secondaryMid:  '#7A5CC0',
  accent:        GOLD,
  white:         '#FFFFFF',
  black:         '#000000',
  background:    '#F6F2FC',
  surface:       '#FFFFFF',
  surfaceAlt:    '#F7F6FB',
  surfaceLight:  '#ECEAF4',
  border:        '#CFC6E6',
  text:          '#25252A',
  textMid:       '#6E6C72',
  textLight:     '#8E8C94',
  textMuted:     '#8E8C94',
  success:       '#3FA046',
  successSoft:   '#EAF6EC',
  error:         '#AC3234',
  errorSoft:     '#FBECEC',
  warning:       '#B08300',
  info:          PURPLE,
  infoSoft:      '#EFEAF9',
  veg:           '#3FA046',
  nonVeg:        '#AC3234',
  overlay:       'rgba(37,37,42,0.48)',
  card:          '#FFFFFF',
  muted:         '#F7F6FB',
  inputBg:       '#FFFFFF',
  tabBar:        '#FFFFFF',
  tabBorder:     '#DCD5EE',
  heroFrom:      PURPLE,
  heroTo:        PURPLE_DARK,
  heroText:      '#FFFFFF',
  heroMid:       'rgba(255,255,255,0.82)',
  heroIconBg:    'rgba(255,255,255,0.18)',
  statusBar:     'dark',
};

export const darkColors = {
  mode: 'dark',
  primary:       '#8B6BD6',
  primaryDark:   PURPLE,
  primarySoft:   '#2C2047',
  secondary:     '#D6B091',
  secondaryMid:  '#B58C6B',
  accent:        GOLD,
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
  info:          '#8B6BD6',
  infoSoft:      '#2C2047',
  veg:           '#4ADE80',
  nonVeg:        '#FCA5A5',
  overlay:       'rgba(10,8,6,0.68)',
  card:          '#1F1B17',
  muted:         '#2A241E',
  inputBg:       '#181512',
  tabBar:        '#1F1B17',
  tabBorder:     '#443A31',
  heroFrom:      PURPLE,
  heroTo:        PURPLE_DARK,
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
    shadowColor: PURPLE_DARK,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.20,
    shadowRadius: 10,
    elevation: 6,
  },
  md: {
    shadowColor: PURPLE_DARK,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.26,
    shadowRadius: 16,
    elevation: 9,
  },
  lg: {
    shadowColor: PURPLE,
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.22,
    shadowRadius: 24,
    elevation: 10,
  },
  orange: {
    shadowColor: PURPLE,
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.20,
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
