import React, { useCallback, useRef, useState } from 'react';
import { Animated, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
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

export default function App() {
  const [tab, setTab] = useState('search');
  const transition = useRef(new Animated.Value(1)).current;

  const changeTab = useCallback(
    (next) => {
      if (next === tab) {
        return;
      }
      transition.setValue(0);
      setTab(next);
      Animated.timing(transition, {
        toValue: 1,
        duration: 260,
        useNativeDriver: true,
      }).start();
    },
    [tab, transition],
  );

  const screenTransition = {
    opacity: transition,
    transform: [
      {
        translateY: transition.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }),
      },
    ],
  };

  return (
    <SafeAreaProvider>
      <View style={styles.appShell}>
        {Object.entries(SCREENS).map(([key, Screen]) => {
          const active = tab === key;
          return (
            <Animated.View
              key={key}
              style={[styles.appScreen, !active && styles.appScreenHidden, active && screenTransition]}
            >
              <Screen />
            </Animated.View>
          );
        })}
        <BottomTabs active={tab} onChange={changeTab} />
      </View>
    </SafeAreaProvider>
  );
}
