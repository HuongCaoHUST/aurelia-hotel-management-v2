import React from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { COLORS, withAlpha } from '../theme';
import { styles } from '../styles';

function IntroBanner() {
  return (
    <View style={styles.introBanner}>
      <Image source={require('../../assets/intro-1.jpg')} style={styles.introImage} resizeMode="cover" />
      <LinearGradient
        colors={[
          withAlpha(COLORS.bg, 0),
          withAlpha(COLORS.bg, 0.06),
          withAlpha(COLORS.bg, 0.22),
          withAlpha(COLORS.bg, 0.5),
          withAlpha(COLORS.bg, 0.8),
          withAlpha(COLORS.bg, 1),
        ]}
        locations={[0, 0.35, 0.6, 0.78, 0.9, 1]}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />
    </View>
  );
}

export default IntroBanner;
