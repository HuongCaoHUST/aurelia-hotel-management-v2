import React, { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COLORS } from '../theme';
import { styles } from '../styles';

const TABS = [
  { key: 'search', label: 'Tìm kiếm', icon: 'search' },
  { key: 'bookings', label: 'Đặt chỗ', icon: 'calendar' },
  { key: 'account', label: 'Tài khoản', icon: 'person' },
];

const PILL_HEIGHT = 48;
const PILL_INSET = 10;

function BottomTabs({ active, onChange }) {
  const insets = useSafeAreaInsets();
  const [barWidth, setBarWidth] = useState(0);

  const index = Math.max(0, TABS.findIndex((tab) => tab.key === active));
  const position = useRef(new Animated.Value(index)).current;
  const stretch = useRef(new Animated.Value(1)).current;
  const mounted = useRef(false);

  useEffect(() => {
    if (!mounted.current) {
      mounted.current = true;
      return;
    }

    Animated.parallel([
      Animated.spring(position, {
        toValue: index,
        friction: 8,
        tension: 90,
        useNativeDriver: true,
      }),
      Animated.sequence([
        Animated.timing(stretch, { toValue: 1.1, duration: 140, useNativeDriver: true }),
        Animated.timing(stretch, { toValue: 1, duration: 200, useNativeDriver: true }),
      ]),
    ]).start();
  }, [index, position, stretch]);

  const tabWidth = barWidth / TABS.length;
  const translateX =
    tabWidth > 0
      ? position.interpolate({
          inputRange: TABS.map((_, i) => i),
          outputRange: TABS.map((_, i) => i * tabWidth),
        })
      : 0;

  return (
    <View
      style={[styles.bottomTabs, { paddingBottom: Math.max(insets.bottom, 8) }]}
      onLayout={(event) => setBarWidth(event.nativeEvent.layout.width)}
    >
      {tabWidth > 0 ? (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.bottomTabPill,
            {
              left: PILL_INSET,
              width: tabWidth - PILL_INSET * 2,
              height: PILL_HEIGHT,
              transform: [{ translateX }, { scaleX: stretch }],
            },
          ]}
        />
      ) : null}

      {TABS.map((tab) => {
        const selected = tab.key === active;
        return (
          <Pressable
            key={tab.key}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            accessibilityLabel={tab.label}
            onPress={() => onChange(tab.key)}
            style={({ pressed }) => [styles.bottomTab, pressed && styles.bottomTabPressed]}
          >
            <Ionicons
              name={selected ? tab.icon : `${tab.icon}-outline`}
              size={21}
              color={selected ? COLORS.primary : 'rgba(255,255,255,0.55)'}
            />
            <Text style={[styles.bottomTabLabel, selected && styles.bottomTabLabelActive]}>{tab.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export default BottomTabs;
