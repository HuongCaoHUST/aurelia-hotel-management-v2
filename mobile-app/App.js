import React, { useState } from 'react';
import { View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import AppHeader from './src/components/AppHeader';
import BookingScreen from './src/screens/BookingScreen';
import BookingsScreen from './src/screens/BookingsScreen';
import AccountScreen from './src/screens/AccountScreen';
import BottomTabs from './src/components/BottomTabs';
import { styles } from './src/styles';

const SCREENS = {
  search: BookingScreen,
  bookings: BookingsScreen,
  account: AccountScreen,
};

function AppContent() {
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState('search');

  return (
    <View style={styles.appShell}>
      <StatusBar style="light" />
      <View style={styles.appBody}>
        {Object.entries(SCREENS).map(([key, Screen]) => (
          <View key={key} style={[styles.appScreen, tab !== key && styles.appScreenHidden]}>
            <Screen />
          </View>
        ))}
      </View>
      <AppHeader topInset={insets.top} />
      <BottomTabs active={tab} onChange={setTab} />
    </View>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <AppContent />
    </SafeAreaProvider>
  );
}
