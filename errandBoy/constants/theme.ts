/**
 * Below are the colors that are used in the app. The colors are defined in the light and dark mode.
 * There are many other ways to style your app. For example, [Nativewind](https://www.nativewind.dev/), [Tamagui](https://tamagui.dev/), [unistyles](https://reactnativeunistyles.vercel.app), etc.
 */

import { Platform } from 'react-native';

export const BrandColors = {
  primary: '#002F64',
  primaryDark: '#001F42',
  primaryLight: '#004A8F',
  primaryVeryLight: '#E6F0FF',
  midnight: '#0D1F3C',
  slate: '#343C4A',
  softGray: '#F5F6F8',
  white: '#FFFFFF',
  black: '#050505',
  success: '#4CAF50',
  warning: '#FF9800',
  error: '#FF4D4F',
};

export const Colors = {
  light: {
    text: BrandColors.black,
    background: BrandColors.softGray,
    card: BrandColors.white,
    tint: BrandColors.primary,
    icon: '#727D94',
    tabIconDefault: '#ACB2C0',
    tabIconSelected: BrandColors.primary,
    border: '#E2E6EE',
    mutedText: '#647089',
  },
  dark: {
    text: BrandColors.white,
    background: '#0E141F',
    card: '#161F2F',
    tint: BrandColors.primaryLight,
    icon: '#9BA6C2',
    tabIconDefault: '#5C6580',
    tabIconSelected: BrandColors.primaryLight,
    border: '#1F2738',
    mutedText: '#AEB4C7',
  },
};

export const Fonts = Platform.select({
  ios: {
    /** iOS `UIFontDescriptorSystemDesignDefault` */
    sans: 'system-ui',
    /** iOS `UIFontDescriptorSystemDesignSerif` */
    serif: 'ui-serif',
    /** iOS `UIFontDescriptorSystemDesignRounded` */
    rounded: 'ui-rounded',
    /** iOS `UIFontDescriptorSystemDesignMonospaced` */
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
    serif: "Georgia, 'Times New Roman', serif",
    rounded: "'SF Pro Rounded', 'Hiragino Maru Gothic ProN', Meiryo, 'MS PGothic', sans-serif",
    mono: "SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', 'Courier New', monospace",
  },
});
