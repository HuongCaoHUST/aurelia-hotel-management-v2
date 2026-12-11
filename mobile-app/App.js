import React from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import BookingScreen from './src/screens/BookingScreen';

export default function App() {
  return (
    <SafeAreaProvider>
      <BookingScreen />
    </SafeAreaProvider>
  );
}
