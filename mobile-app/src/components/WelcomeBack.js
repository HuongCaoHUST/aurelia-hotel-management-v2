import React, { useEffect, useState } from 'react';
import { Image, Pressable, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Ionicons from '@expo/vector-icons/Ionicons';
import StaffAvatar from './StaffAvatar';
import { authenticateBiometric, getBiometricInfo } from '../utils/biometrics';
import { isBiometricEnabled } from '../storage/session';
import { COLORS } from '../theme';
import { styles } from '../styles';

function WelcomeBack({ session, onContinue, onSwitchAccount }) {
  const user = session?.user || {};

  const [bioEnabled, setBioEnabled] = useState(false);
  const [bioLabel, setBioLabel] = useState('Face ID or fingerprint');
  const [bioIcon, setBioIcon] = useState('finger-print');
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    (async () => {
      setBioEnabled(await isBiometricEnabled());
      const info = await getBiometricInfo();
      if (info.type === 'face') {
        setBioLabel('Face ID');
        setBioIcon('scan');
      } else {
        setBioLabel('fingerprint');
        setBioIcon('finger-print');
      }
    })();
  }, []);

  async function handleContinue() {
    if (!bioEnabled) {
      onContinue();
      return;
    }
    setChecking(true);
    setError('');
    try {
      const info = await getBiometricInfo();
      if (!info.available || !info.enrolled) {
        onContinue();
        return;
      }
      const result = await authenticateBiometric(`Unlock ${user.fullName || 'Aurelia Admin'}`);
      if (result.success) onContinue();
      else setError('Authentication was cancelled.');
    } catch {
      setError('Could not authenticate. Please try again.');
    } finally {
      setChecking(false);
    }
  }

  return (
    <LinearGradient colors={['#1C1A18', '#2A2622', '#1C1A18']} style={styles.gateRoot}>
      <View style={styles.gateContent}>
        <Image
          source={require('../../assets/aurelia-logo-white.png')}
          style={styles.gateLogo}
          resizeMode="contain"
        />

        <StaffAvatar name={user.fullName} size={84} style={styles.gateAvatar} />

        <Text style={styles.gateWelcome}>Welcome back</Text>
        <Text style={styles.gateName}>{user.fullName || 'Staff'}</Text>
        <Text style={styles.gateText}>Continue to your dashboard</Text>

        <Pressable
          accessibilityRole="button"
          disabled={checking}
          onPress={handleContinue}
          style={({ pressed }) => [styles.gateButton, pressed && styles.gateButtonPressed]}
        >
          {bioEnabled ? <Ionicons name={bioIcon} size={20} color={COLORS.white} /> : null}
          <Text style={styles.gateButtonText}>
            {checking ? 'Unlocking…' : bioEnabled ? `Continue with ${bioLabel}` : 'Continue'}
          </Text>
        </Pressable>

        {error ? <Text style={styles.gateError}>{error}</Text> : null}

        <Pressable onPress={onSwitchAccount} style={styles.gateFallback}>
          <Text style={styles.gateFallbackText}>Use another account</Text>
        </Pressable>
      </View>
    </LinearGradient>
  );
}

export default WelcomeBack;
