import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import AppHeader from './src/components/AppHeader';
import WelcomeBack from './src/components/WelcomeBack';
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
  const [cachedSession, setCachedSession] = useState(null);
  const [welcomeBack, setWelcomeBack] = useState(false);
  const [tab, setTab] = useState('search');

  useEffect(() => {
    let active = true;
    loadSession().then((value) => {
      if (!active) return;
      if (value) {
        // Returning user: greet them instead of asking for the email again.
        setCachedSession(value);
        setWelcomeBack(true);
      } else {
        setSession(null);
        setTab('search');
      }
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

  function handleWelcomeContinue() {
    setSession(cachedSession);
    setCachedSession(null);
    setWelcomeBack(false);
    setTab('dashboard');
  }

  async function handleSwitchAccount() {
    await clearSession();
    setCachedSession(null);
    setWelcomeBack(false);
    setTab('search');
  }

  if (welcomeBack) {
    return (
      <View style={styles.appShell}>
        <StatusBar style="light" />
        <WelcomeBack
          session={cachedSession}
          onContinue={handleWelcomeContinue}
          onSwitchAccount={handleSwitchAccount}
        />
      </View>
    );
  }

  const isAdmin = Boolean(session);
  const tabs = isAdmin ? ADMIN_TABS : CUSTOMER_TABS;

  async function handleLogout() {
    await clearSession();
  }

  function renderScreens() {
    const screens = isAdmin
      ? {
          dashboard: AdminDashboardScreen,
          reservations: AdminReservationsScreen,
          account: AccountScreen,
        }
      : {
          search: BookingScreen,
          bookings: BookingsScreen,
          account: AccountScreen,
        };
    return Object.entries(screens).map(([key, Screen]) => (
      <View key={key} style={[styles.appScreen, tab !== key && styles.appScreenHidden]}>
        <Screen session={session} onLogout={handleLogout} isActive={tab === key} />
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
