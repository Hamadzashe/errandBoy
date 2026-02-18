import { useColorScheme as useRNColorScheme } from 'react-native';
import { useTheme } from '@/contexts/ThemeContext';

/**
 * Custom hook that respects the user's theme preference
 * Falls back to system theme if theme context is not available
 */
export function useColorScheme() {
  try {
    const { currentTheme } = useTheme();
    return currentTheme;
  } catch {
    // If theme context is not available, fall back to system theme
    return useRNColorScheme();
  }
}
