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

export const SERIF = Platform.select({ ios: 'Georgia', android: 'serif', default: 'Georgia' });
