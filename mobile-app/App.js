import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import AppHeader from './src/components/AppHeader';
import BookingScreen from './src/screens/BookingScreen';
import BookingsScreen from './src/screens/BookingsScreen';
import AccountScreen from './src/screens/AccountScreen';
import AdminDashboardScreen from './src/screens/AdminDashboardScreen';
import AdminReservationsScreen from './src/screens/AdminReservationsScreen';
import BottomTabs from './src/components/BottomTabs';
import { clearSession, loadSession, subscribeSession } from './src/storage/session';
import { styles } from './src/styles';

const CUSTOMER_TABS = [
  { key: 'search', label: 'Search', icon: 'search' },
  { key: 'bookings', label: 'Bookings', icon: 'calendar' },
  { key: 'account', label: 'Account', icon: 'person' },
];

const ADMIN_TABS = [
  { key: 'dashboard', label: 'Dashboard', icon: 'grid' },
  { key: 'reservations', label: 'Reservations', icon: 'calendar' },
  { key: 'account', label: 'Account', icon: 'person' },
];

function AppContent() {
  const insets = useSafeAreaInsets();
  const [session, setSession] = useState(undefined);
  const [tab, setTab] = useState('search');

  useEffect(() => {
    let active = true;
    loadSession().then((value) => {
      if (!active) return;
      setSession(value);
      setTab(value ? 'dashboard' : 'search');
    });
    const unsubscribe = subscribeSession((value) => {
      setSession(value);
      setTab(value ? 'dashboard' : 'search');
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  const isAdmin = Boolean(session);
  const tabs = isAdmin ? ADMIN_TABS : CUSTOMER_TABS;

  async function handleLogout() {
    await clearSession();
  }

  function renderScreens() {
    if (isAdmin) {
      const screens = {
        dashboard: AdminDashboardScreen,
        reservations: AdminReservationsScreen,
        account: AccountScreen,
      };
      return Object.entries(screens).map(([key, Screen]) => (
        <View key={key} style={[styles.appScreen, tab !== key && styles.appScreenHidden]}>
          <Screen session={session} onLogout={handleLogout} />
        </View>
      ));
    }

    const screens = {
      search: BookingScreen,
      bookings: BookingsScreen,
      account: AccountScreen,
    };
    return Object.entries(screens).map(([key, Screen]) => (
      <View key={key} style={[styles.appScreen, tab !== key && styles.appScreenHidden]}>
        <Screen session={session} onLogout={handleLogout} />
      </View>
    ));
  }

  return (
    <View style={styles.appShell}>
      <StatusBar style="light" />
      <View style={styles.appBody}>{renderScreens()}</View>
      <AppHeader topInset={insets.top} />
      <BottomTabs tabs={tabs} active={tab} onChange={setTab} />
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
