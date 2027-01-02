import React, { useCallback, useEffect, useState } from 'react';
import { AppState, ScrollView, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import * as LocalAuthentication from 'expo-local-authentication';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import BookingQr from '../components/BookingQr';
import { OutlineButton, PrimaryButton } from '../components/ui';
import { loadBookings, subscribeBookings, updateBookingStatus } from '../storage/bookings';
import { connectRealtime, subscribeRealtime } from '../api/realtime';
import { reservationStatusMeta } from '../utils/reservationStatus';
import { formatDisplayDate, formatMoney } from '../utils/date';
import { COLORS } from '../theme';
import { styles } from '../styles';
import { getReservationStatus } from '../api/booking';

export default function BookingsScreen() {
  const insets = useSafeAreaInsets();
  const headerHeight = 56 + insets.top;

  const [bookings, setBookings] = useState([]);
  const [unlocked, setUnlocked] = useState(false);
  const [checking, setChecking] = useState(false);
  const [authError, setAuthError] = useState('');

  const refreshStatuses = useCallback(async () => {
    const current = await loadBookings();
    for (const booking of current) {
      if (!booking.code) continue;
      try {
        const result = await getReservationStatus(booking.code, booking.email);
        if (result?.status && (result.status !== booking.status || result.roomNumbers !== booking.roomNumbers)) {
          await updateBookingStatus(booking.code, result.status, result.roomNumbers);
        }
      } catch {
        // Keep the locally cached booking when offline or when an older booking is unavailable.
      }
    }
  }, []);

  useEffect(() => {
    let active = true;
    loadBookings().then((items) => {
      if (!active) return;
      setBookings(items);
      refreshStatuses();
    });
    const unsubscribe = subscribeBookings((items) => setBookings(items));
    const refreshTimer = setInterval(refreshStatuses, 30000);
    const appStateSubscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') refreshStatuses();
    });

    // Real-time reservation status updates (server pushes, no API key on device).
    connectRealtime();
    const unsubscribeRealtime = subscribeRealtime((event) => {
      if (event && event.type === 'RESERVATION_STATUS' && event.reservationCode) {
        updateBookingStatus(event.reservationCode, event.status, event.roomNumbers);
      }
    });

    return () => {
      active = false;
      unsubscribe();
      unsubscribeRealtime();
      clearInterval(refreshTimer);
      appStateSubscription.remove();
    };
  }, [refreshStatuses]);

  async function unlock() {
    setChecking(true);
    setAuthError('');
    try {
      const enrolled = await LocalAuthentication.isEnrolledAsync();
      if (!enrolled) {
        setAuthError('No Face ID or fingerprint is set up on this device.');
        return;
      }
      const result = await LocalAuthentication.authenticateAsync({
        promptMessage: 'Unlock your bookings',
        fallbackLabel: 'Use device passcode',
        cancelLabel: 'Cancel',
      });
      if (result.success) {
        setUnlocked(true);
      } else {
        setAuthError('Authentication was cancelled.');
      }
    } catch {
      setAuthError('Could not authenticate. Please try again.');
    } finally {
      setChecking(false);
    }
  }

  if (!unlocked) {
    return (
      <View style={styles.root}>
        <ScrollView contentContainerStyle={[styles.bookingsPage, { paddingTop: headerHeight + 28 }]}>
          <View style={styles.lockHero}>
            <View style={styles.lockIcon}>
              <Ionicons name="finger-print-outline" size={34} color={COLORS.primaryDark} />
            </View>
            <Text style={styles.lockTitle}>Your bookings are protected</Text>
            <Text style={styles.lockText}>
              Unlock with Face ID or your fingerprint to view booking confirmations and QR check-in tickets.
            </Text>
            <PrimaryButton
              label={checking ? 'Unlocking…' : 'Unlock with Face ID'}
              onPress={unlock}
              disabled={checking}
            />
            {authError ? <Text style={styles.errorText}>{authError}</Text> : null}
          </View>
        </ScrollView>
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <ScrollView contentContainerStyle={[styles.bookingsPage, { paddingTop: headerHeight + 28 }]}>
        <View style={styles.bookingsHeader}>
          <Text style={styles.bookingsTitle}>My bookings</Text>
          <Text style={styles.bookingsSubtitle}>Your confirmations and express check-in tickets.</Text>
        </View>

        {bookings.length === 0 ? (
          <View style={styles.emptyCard}>
            <Ionicons name="calendar-outline" size={32} color={COLORS.muted} />
            <Text style={styles.emptyTitle}>No bookings yet</Text>
            <Text style={styles.emptyText}>
              When you book a room, your confirmation and QR ticket will appear here.
            </Text>
          </View>
        ) : (
          bookings.map((booking) => {
            const meta = reservationStatusMeta(booking.status || 'PENDING');
            const checkedIn = booking.status === 'CHECKED_IN';
            return (
            <View key={booking.createdAt || booking.code} style={styles.bookingCard}>
              <View style={[styles.bookingStateBanner, checkedIn && styles.bookingStateBannerActive]}>
                <Ionicons
                  name={checkedIn ? 'bed' : 'calendar'}
                  size={16}
                  color={checkedIn ? '#4F7D72' : COLORS.primaryDark}
                />
                <Text style={[styles.bookingStateText, checkedIn && styles.bookingStateTextActive]}>
                  {checkedIn
                    ? `My room${booking.roomNumbers ? ` · ${booking.roomNumbers}` : ''}`
                    : 'My booking'}
                </Text>
              </View>
              <View style={styles.bookingCardHeader}>
                <View style={styles.bookingCardCode}>
                  <Text style={styles.bookingCardLabel}>Booking code</Text>
                  <Text style={styles.bookingCardCodeValue}>{booking.code}</Text>
                </View>
                <View style={styles.bookingCardStay}>
                  <Text style={styles.bookingCardLabel}>Stay</Text>
                  <Text style={styles.bookingCardValue}>
                    {formatDisplayDate(booking.checkIn)} – {formatDisplayDate(booking.checkOut)}
                  </Text>
                </View>
              </View>

              <View style={styles.bookingCardRows}>
                <View style={styles.bookingCardRow}>
                  <Text style={styles.bookingCardRowLabel}>Guest</Text>
                  <Text style={styles.bookingCardRowValue}>{booking.name}</Text>
                </View>
                <View style={styles.bookingCardRow}>
                  <Text style={styles.bookingCardRowLabel}>Rooms</Text>
                  <Text style={styles.bookingCardRowValue}>
                    {(booking.rooms || []).map((room) => `${room.qty} × ${room.name}`).join(', ')}
                  </Text>
                </View>
                <View style={styles.bookingCardRow}>
                  <Text style={styles.bookingCardRowLabel}>Total</Text>
                  <Text style={styles.bookingCardRowValue}>{formatMoney(booking.total)}</Text>
                </View>
              </View>

              <BookingQr
                booking={{ code: booking.code, name: booking.name, checkIn: booking.checkIn, checkOut: booking.checkOut }}
              />

              <View style={styles.bookingStatusRow}>
                <Text style={styles.bookingCardRowLabel}>Status</Text>
                <View style={[styles.statusBadge, { backgroundColor: meta.bg }]}>
                  <Text style={[styles.statusBadgeText, { color: meta.fg }]}>{meta.label}</Text>
                </View>
              </View>
            </View>
            );
          })
        )}

        <OutlineButton label="Lock again" onPress={() => setUnlocked(false)} style={styles.lockAgainButton} />
      </ScrollView>
    </View>
  );
}
