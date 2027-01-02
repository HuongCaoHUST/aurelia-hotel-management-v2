import React, { useState } from 'react';
import { Text, TextInput, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { PrimaryButton } from './ui';
import { login } from '../api/admin';
import { saveSession } from '../storage/session';
import { COLORS } from '../theme';
import { styles } from '../styles';

function AdminLogin() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  async function handleLogin() {
    setError('');
    if (!email.trim() || !password) {
      setError('Please enter your email and password.');
      return;
    }
    setSubmitting(true);
    try {
      const result = await login(email.trim(), password);
      await saveSession({
        token: result.token,
        user: {
          fullName: result.fullName || email.trim(),
          roles: result.roles || [],
          permissions: result.permissions || [],
        },
      });
    } catch (err) {
      setError(err.message || 'Login failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <View style={styles.adminLoginCard}>
      <View style={styles.adminLoginIcon}>
        <Ionicons name="shield-checkmark-outline" size={30} color={COLORS.primaryDark} />
      </View>
      <Text style={styles.adminLoginTitle}>Staff sign in</Text>
      <Text style={styles.adminLoginSubtitle}>
        Sign in with your staff account to manage reservations and monitor the hotel.
      </Text>

      <Text style={styles.fieldLabel}>Email address</Text>
      <TextInput
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="email-address"
        placeholder="you@aurelia.com"
        placeholderTextColor="#A69D94"
        value={email}
        onChangeText={setEmail}
        style={styles.adminLoginInput}
      />

      <Text style={styles.fieldLabel}>Password</Text>
      <TextInput
        secureTextEntry
        placeholder="Your password"
        placeholderTextColor="#A69D94"
        value={password}
        onChangeText={setPassword}
        style={styles.adminLoginInput}
      />

      {error ? <Text style={styles.errorText}>{error}</Text> : null}

      <PrimaryButton
        label={submitting ? 'Signing in…' : 'Sign in'}
        onPress={handleLogin}
        disabled={submitting}
        style={styles.adminLoginButton}
      />
    </View>
  );
}

export default AdminLogin;
