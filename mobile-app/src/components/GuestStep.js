import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { ARRIVAL_OPTIONS } from '../data/rooms';
import { styles } from '../styles';
import { Field, PrimaryButton, SelectField } from './ui';

function GuestStep({ guest, setGuest, onBack, onComplete, error, submitting = false }) {
  return (
    <View style={styles.guestCard}>
      <Text style={styles.eyebrow}>STEP 2 / 3</Text>
      <Text style={styles.guestTitle}>Enter your details</Text>
      <Text style={styles.guestSubtitle}>
        Please enter accurate contact information to receive your booking confirmation code.
      </Text>

      <Pressable onPress={onBack} style={styles.backButton}>
        <Text style={styles.backButtonText}>← Change room selection</Text>
      </Pressable>

      <Field
        label="Full name *"
        value={guest.name}
        onChangeText={(value) => setGuest({ ...guest, name: value })}
        placeholder="e.g. John Smith"
        autoCapitalize="words"
        autoComplete="name"
      />
      <Field
        label="Email address *"
        value={guest.email}
        onChangeText={(value) => setGuest({ ...guest, email: value })}
        placeholder="example@email.com"
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
      />
      <Field
        label="Phone number *"
        value={guest.phone}
        onChangeText={(value) => setGuest({ ...guest, phone: value })}
        placeholder="e.g. +84 912 345 678"
        keyboardType="phone-pad"
        autoComplete="tel"
      />
      <SelectField
        label="Estimated arrival time"
        value={guest.arrival}
        options={ARRIVAL_OPTIONS}
        onChange={(value) => setGuest({ ...guest, arrival: value })}
      />
      <Field
        label="Special requests (optional)"
        value={guest.note}
        onChangeText={(value) => setGuest({ ...guest, note: value })}
        placeholder="e.g. high floor, non-smoking, baby crib..."
        multiline
      />

      <Text style={styles.policyText}>
        No payment needed now. You can cancel free of charge up to 24 hours before check-in.
      </Text>

      {error ? <Text style={styles.errorText}>{error}</Text> : null}

      <PrimaryButton
        label={submitting ? 'Completing booking...' : 'Complete booking'}
        onPress={onComplete}
        disabled={submitting}
      />
    </View>
  );
}


export default GuestStep;
