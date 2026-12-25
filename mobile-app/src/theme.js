import { Platform } from 'react-native';

export const COLORS = {
  bg: '#F7F4EF',
  surface: '#FFFDF9',
  white: '#FFFFFF',
  text: '#252321',
  secondary: '#5D554E',
  muted: '#88817A',
  primary: '#CC9A84',
  primaryDark: '#876847',
  border: '#E4DED6',
  error: '#A7625D',
  range: '#F2E4D8',
};

export function withAlpha(hex, alpha) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export const SERIF = Platform.select({ ios: 'Georgia', android: 'serif', default: 'Georgia' });
