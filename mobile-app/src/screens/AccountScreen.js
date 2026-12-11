import React from 'react';
import { ScrollView, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { OutlineButton, PrimaryButton } from '../components/ui';
import { COLORS } from '../theme';
import { styles } from '../styles';

export default function AccountScreen() {
  const insets = useSafeAreaInsets();
  const headerHeight = 56 + insets.top;

  return (
    <View style={styles.root}>
      <ScrollView contentContainerStyle={[styles.accountPage, { paddingTop: headerHeight + 28 }]}>
        <View style={styles.accountHero}>
          <View style={styles.accountIcon}>
            <Ionicons name="person-outline" size={30} color={COLORS.primaryDark} />
          </View>
          <Text style={styles.accountTitle}>Account</Text>
          <Text style={styles.accountSubtitle}>
            Sign in to save your bookings, manage your stays and enjoy exclusive offers.
          </Text>
        </View>

        <View style={styles.accountCard}>
          <PrimaryButton label="Sign in" onPress={() => {}} />
          <OutlineButton label="Sign up" onPress={() => {}} style={styles.accountOutlineButton} />
        </View>
      </ScrollView>
    </View>
  );
}
