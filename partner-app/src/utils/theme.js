import { useMemo } from 'react';
import { getTheme } from '../constants/theme';

// Customer app is light-mode only.
export function useTheme() {
  return useMemo(() => getTheme('light'), []);
}

