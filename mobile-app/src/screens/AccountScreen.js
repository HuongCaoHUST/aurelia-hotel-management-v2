import React from 'react';
import { StatusBar } from 'expo-status-bar';
import { ScrollView, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AppHeader from '../components/AppHeader';
import { OutlineButton, PrimaryButton } from '../components/ui';
import { COLORS } from '../theme';
import { styles } from '../styles';

export default function AccountScreen() {
  const insets = useSafeAreaInsets();
  const headerHeight = 56 + insets.top;

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <AppHeader topInset={insets.top} />
      <ScrollView contentContainerStyle={[styles.accountPage, { paddingTop: headerHeight + 28 }]}>
        <View style={styles.accountHero}>
          <View style={styles.accountIcon}>
            <Ionicons name="person-outline" size={30} color={COLORS.primaryDark} />
          </View>
          <Text style={styles.accountTitle}>Tài khoản</Text>
          <Text style={styles.accountSubtitle}>
            Đăng nhập để lưu đặt chỗ, quản lý kỳ nghỉ và nhận ưu đãi dành riêng cho bạn.
          </Text>
        </View>

        <View style={styles.accountCard}>
          <PrimaryButton label="Đăng nhập" onPress={() => {}} />
          <OutlineButton label="Đăng ký" onPress={() => {}} style={styles.accountOutlineButton} />
        </View>
      </ScrollView>
    </View>
  );
}
