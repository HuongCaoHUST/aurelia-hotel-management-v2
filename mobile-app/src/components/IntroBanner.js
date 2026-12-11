import React from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { COLORS } from '../theme';
import { styles } from '../styles';

function IntroBanner() {
  return (
    <View style={styles.introBanner}>
      <Image source={require('../../assets/intro-1.jpg')} style={styles.introImage} resizeMode="cover" />
      <LinearGradient
        colors={['rgba(255,255,255,0)', 'rgba(255,255,255,0.18)', 'rgba(255,255,255,0.82)', COLORS.bg]}
        locations={[0, 0.45, 0.85, 1]}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />
    </View>
  );
}


export default IntroBanner;
