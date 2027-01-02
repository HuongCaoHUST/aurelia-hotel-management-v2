import React from 'react';
import { ScrollView, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AdminLogin from '../components/AdminLogin';
import { OutlineButton } from '../components/ui';
import { COLORS } from '../theme';
import { styles } from '../styles';

export default function AccountScreen({ session, onLogout }) {
  const insets = useSafeAreaInsets();
  const headerHeight = 56 + insets.top;

  if (!session) {
    return (
      <ScrollView
        contentContainerStyle={[styles.adminPage, { paddingTop: headerHeight + 28 }]}
        keyboardShouldPersistTaps="handled"
      >
        <AdminLogin />
      </ScrollView>
    );
  }

  const user = session.user || {};
  return (
    <ScrollView contentContainerStyle={[styles.accountPage, { paddingTop: headerHeight + 28 }]}>
      <View style={styles.accountHero}>
        <View style={styles.accountIcon}>
          <Ionicons name="shield-checkmark" size={30} color={COLORS.primaryDark} />
        </View>
        <Text style={styles.accountTitle}>{user.fullName || 'Staff'}</Text>
        <Text style={styles.accountSubtitle}>
          {(user.roles || []).join(' · ') || 'Staff'}
        </Text>
      </View>

      <View style={styles.accountCard}>
        <Text style={styles.adminLoginSubtitle}>Signed in with a staff account.</Text>
        <OutlineButton label="Sign out" onPress={onLogout} style={styles.accountOutlineButton} />
      </View>
    </ScrollView>
  );
}
