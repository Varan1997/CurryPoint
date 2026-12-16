import { useMemo } from 'react';
import { useSelector } from 'react-redux';
import { getTheme } from '../constants/theme';

export function useTheme() {
  const mode = useSelector((s) => s.theme?.mode || 'dark');
  return useMemo(() => getTheme(mode), [mode]);
}
