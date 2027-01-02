import React from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AdminLogin from '../components/AdminLogin';
import StaffAvatar from '../components/StaffAvatar';
import { OutlineButton } from '../components/ui';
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
        <StaffAvatar name={user.fullName} size={72} style={styles.accountAvatar} />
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
