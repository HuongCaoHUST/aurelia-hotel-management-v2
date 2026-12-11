import React from 'react';
import { Image, Pressable, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { COLORS } from '../theme';
import { styles } from '../styles';

function AppHeader({ topInset }) {
  return (
    <View style={[styles.header, { paddingTop: topInset, height: 56 + topInset }]}>
      <View style={styles.headerSide} />
      <View style={styles.headerLogoWrap}>
        <Image
          source={require('../../assets/aurelia-logo-white.png')}
          style={styles.headerLogo}
          resizeMode="contain"
        />
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Notifications"
        onPress={() => {}}
        style={({ pressed }) => [styles.headerBell, pressed && styles.headerBellPressed]}
      >
        <Ionicons name="notifications-outline" size={21} color={COLORS.white} />
      </Pressable>
    </View>
  );
}


export default AppHeader;
