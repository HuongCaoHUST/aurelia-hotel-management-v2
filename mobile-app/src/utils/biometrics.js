import * as LocalAuthentication from 'expo-local-authentication';

export async function getBiometricInfo() {
  try {
    const hasHardware = await LocalAuthentication.hasHardwareAsync();
    if (!hasHardware) return { available: false, enrolled: false, type: null };
    const enrolled = await LocalAuthentication.isEnrolledAsync();
    const types = await LocalAuthentication.supportedAuthenticationTypesAsync();
    const isFace = types.includes(LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION);
    return { available: true, enrolled, type: isFace ? 'face' : 'fingerprint' };
  } catch {
    return { available: false, enrolled: false, type: null };
  }
}

export function authenticateBiometric(promptMessage) {
  return LocalAuthentication.authenticateAsync({
    promptMessage,
    cancelLabel: 'Cancel',
    fallbackLabel: 'Use passcode',
  });
}
