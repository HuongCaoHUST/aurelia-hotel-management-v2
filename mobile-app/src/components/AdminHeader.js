import React from 'react';
import { Pressable, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import StaffAvatar from './StaffAvatar';
import { COLORS } from '../theme';
import { styles } from '../styles';

function AdminHeader({ session, onLogout }) {
  const user = session?.user || {};
  return (
    <View style={styles.adminHeader}>
      <StaffAvatar name={user.fullName} size={44} />
      <View style={styles.adminHeaderCopy}>
        <Text style={styles.adminEyebrow}>AURELIA ADMIN</Text>
        <Text style={styles.adminTitle}>Hello, {user.fullName || 'Staff'}</Text>
        <Text style={styles.adminSubtitle}>
          {(user.roles || []).length ? user.roles.join(' · ') : 'Staff'}
        </Text>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Sign out"
        onPress={onLogout}
        style={({ pressed }) => [styles.adminLogout, pressed && styles.adminLogoutPressed]}
      >
        <Ionicons name="log-out-outline" size={20} color={COLORS.primaryDark} />
      </Pressable>
    </View>
  );
}

export default AdminHeader;
