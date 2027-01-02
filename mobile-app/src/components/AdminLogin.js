import React, { useEffect, useState } from 'react';
import { Image, Pressable, Switch, Text, TextInput, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Ionicons from '@expo/vector-icons/Ionicons';
import { PrimaryButton } from './ui';
import { login } from '../api/admin';
import {
  isBiometricEnabled,
  loadSession,
  saveSession,
  setBiometricEnabled,
} from '../storage/session';
import { authenticateBiometric, getBiometricInfo } from '../utils/biometrics';
import { COLORS } from '../theme';
import { styles } from '../styles';

function AdminLogin() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const [bioAvailable, setBioAvailable] = useState(false);
  const [bioLabel, setBioLabel] = useState('Face ID or fingerprint');
  const [bioIcon, setBioIcon] = useState('finger-print');
  const [bioEnabled, setBioEnabled] = useState(false);
  const [hasSavedSession, setHasSavedSession] = useState(false);

  useEffect(() => {
    (async () => {
      const info = await getBiometricInfo();
      const enrolled = info.available && info.enrolled;
      setBioAvailable(enrolled);
      if (info.type === 'face') {
        setBioLabel('Face ID');
        setBioIcon('scan');
      } else {
        setBioLabel('fingerprint');
        setBioIcon('finger-print');
      }
      setBioEnabled(await isBiometricEnabled());
      setHasSavedSession(Boolean(await loadSession()));
    })();
  }, []);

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
      await setBiometricEnabled(bioEnabled);
    } catch (err) {
      setError(err.message || 'Login failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleBiometric() {
    setError('');
    try {
      const result = await authenticateBiometric(`Sign in with ${bioLabel}`);
      if (!result.success) return;
      const saved = await loadSession();
      if (saved) {
        await saveSession(saved);
      } else {
        setError('No saved session. Sign in with email and password first.');
      }
    } catch {
      setError('Could not authenticate. Please try again.');
    }
  }

  return (
    <View style={styles.loginCard}>
      <LinearGradient
        colors={[COLORS.primary, COLORS.primaryDark]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.loginHero}
      >
        <Image
          source={require('../../assets/aurelia-logo-white.png')}
          style={styles.loginHeroLogo}
          resizeMode="contain"
        />
        <Text style={styles.loginHeroTitle}>Aurelia Hotel</Text>
        <Text style={styles.loginHeroSubtitle}>Staff sign in</Text>
      </LinearGradient>

      <View style={styles.loginBody}>
        <View style={styles.loginInputWrap}>
          <Ionicons name="mail-outline" size={18} color={COLORS.muted} />
          <TextInput
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="email-address"
            placeholder="Email address"
            placeholderTextColor="#A69D94"
            value={email}
            onChangeText={setEmail}
            style={styles.loginInput}
          />
        </View>

        <View style={styles.loginInputWrap}>
          <Ionicons name="lock-closed-outline" size={18} color={COLORS.muted} />
          <TextInput
            secureTextEntry
            placeholder="Password"
            placeholderTextColor="#A69D94"
            value={password}
            onChangeText={setPassword}
            style={styles.loginInput}
          />
        </View>

        {error ? <Text style={styles.errorText}>{error}</Text> : null}

        <PrimaryButton
          label={submitting ? 'Signing in…' : 'Sign in'}
          onPress={handleLogin}
          disabled={submitting}
          style={styles.loginPrimaryButton}
        />

        {bioAvailable && hasSavedSession ? (
          <>
            <View style={styles.loginDivider}>
              <View style={styles.loginDividerLine} />
              <Text style={styles.loginDividerText}>or</Text>
              <View style={styles.loginDividerLine} />
            </View>

            <Pressable
              accessibilityRole="button"
              onPress={handleBiometric}
              style={({ pressed }) => [styles.bioButton, pressed && styles.bioButtonPressed]}
            >
              <Ionicons name={bioIcon} size={20} color={COLORS.primaryDark} />
              <Text style={styles.bioButtonText}>Sign in with {bioLabel}</Text>
            </Pressable>
          </>
        ) : null}

        {bioAvailable ? (
          <View style={styles.bioToggleRow}>
            <Text style={styles.bioToggleLabel}>Use {bioLabel} for faster sign-in</Text>
            <Switch
              value={bioEnabled}
              onValueChange={setBioEnabled}
              trackColor={{ true: COLORS.primary, false: '#D8D2CB' }}
              thumbColor={COLORS.white}
            />
          </View>
        ) : null}
      </View>
    </View>
  );
}

export default AdminLogin;
