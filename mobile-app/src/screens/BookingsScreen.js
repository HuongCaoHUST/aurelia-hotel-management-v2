import React, { useCallback, useEffect, useState } from 'react';
import { AppState, Modal, Pressable, ScrollView, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import * as LocalAuthentication from 'expo-local-authentication';
import { WebView } from 'react-native-webview';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import BookingQr from '../components/BookingQr';
import { OutlineButton, PrimaryButton } from '../components/ui';
import { loadBookings, subscribeBookings, updateBookingStatus } from '../storage/bookings';
import { connectRealtime, subscribeRealtime } from '../api/realtime';
import { reservationStatusMeta } from '../utils/reservationStatus';
import { formatDisplayDate, formatMoney } from '../utils/date';
import { COLORS } from '../theme';
import { styles } from '../styles';
import { API_BASE_URL, getReservationStatus } from '../api/booking';

export default function BookingsScreen({ isActive = true }) {
  const insets = useSafeAreaInsets();
  const headerHeight = 56 + insets.top;

  const [bookings, setBookings] = useState([]);
  const [unlocked, setUnlocked] = useState(false);
  const [checking, setChecking] = useState(false);
  const [authError, setAuthError] = useState('');
  const [smartRoomBooking, setSmartRoomBooking] = useState(null);
  const [assistantOpenError, setAssistantOpenError] = useState('');
  const [assistantUrl, setAssistantUrl] = useState('');
  const [assistantVisible, setAssistantVisible] = useState(false);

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

  async function openAssistant() {
    const configuredUrl = process.env.EXPO_PUBLIC_ASSISTANT_URL;
    const baseUrl = API_BASE_URL.replace(/\/api\/?$/, '');
    const baseAssistantUrl = configuredUrl || `${baseUrl}/assistant/`;
    const assistantUrl = `${baseAssistantUrl}${baseAssistantUrl.includes('?') ? '&' : '?'}start=1`;
    setAssistantOpenError('');
    setAssistantUrl(assistantUrl);
    setAssistantVisible(true);
  }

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

  if (smartRoomBooking) {
    return (
      <View style={styles.root}>
        <ScrollView contentContainerStyle={[styles.bookingsPage, styles.smartRoomPage, { paddingTop: headerHeight + 20 }]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Back to bookings"
            onPress={() => setSmartRoomBooking(null)}
            style={({ pressed }) => [styles.smartRoomBack, pressed && styles.smartRoomBackPressed]}
          >
            <Ionicons name="arrow-back" size={19} color={COLORS.text} />
            <Text style={styles.smartRoomBackText}>Back to bookings</Text>
          </Pressable>

          <View style={styles.smartRoomHeading}>
            <View style={styles.smartRoomHeadingIcon}>
              <Ionicons name="home" size={22} color={COLORS.primaryDark} />
            </View>
            <Text style={styles.smartRoomEyebrow}>IN-ROOM EXPERIENCE</Text>
            <Text style={styles.smartRoomTitle}>Smart room control</Text>
            <Text style={styles.smartRoomSubtitle}>
              {smartRoomBooking.roomNumbers
                ? `Room ${smartRoomBooking.roomNumbers}`
                : `Booking ${smartRoomBooking.code}`}
            </Text>
          </View>

          <Pressable
            accessibilityRole="button"
            onPress={openAssistant}
            style={({ pressed }) => [styles.assistantLaunchButton, pressed && styles.assistantLaunchButtonPressed]}
          >
            <View style={styles.assistantLaunchIcon}>
              <Ionicons name="mic-outline" size={19} color={COLORS.white} />
            </View>
            <View style={styles.assistantLaunchCopy}>
              <Text style={styles.assistantLaunchTitle}>Gọi trợ lý</Text>
              <Text style={styles.assistantLaunchSubtitle}>Mở Gemini Live voice assistant</Text>
            </View>
            <Ionicons name="open-outline" size={17} color={COLORS.white} />
          </Pressable>
          {assistantOpenError ? <Text style={styles.assistantOpenError}>{assistantOpenError}</Text> : null}

          <View style={styles.smartRoomNotice}>
            <Ionicons name="information-circle-outline" size={19} color={COLORS.primaryDark} />
            <Text style={styles.smartRoomNoticeText}>Lighting and curtain controls are not connected yet.</Text>
          </View>

          <Text style={styles.smartRoomSectionTitle}>Air conditioner</Text>
          <AirConditionerControl />

          <Text style={[styles.smartRoomSectionTitle, styles.smartRoomFollowingSection]}>Lights</Text>
          <View style={styles.smartRoomLightGrid}>
            {[
              { label: 'Main light', icon: 'bulb-outline' },
              { label: 'Bedside left', icon: 'bulb-outline' },
              { label: 'Bedside right', icon: 'bulb-outline' },
              { label: 'Ambient light', icon: 'sunny-outline' },
            ].map((device) => <SmartDeviceButton key={device.label} {...device} />)}
          </View>

          <Text style={[styles.smartRoomSectionTitle, styles.smartRoomCurtainHeading]}>Curtains</Text>
          <View style={styles.smartRoomFeatureList}>
            <SmartDeviceButton label="Curtains" icon="albums-outline" wide />
          </View>
        </ScrollView>
        <Modal
          animationType="slide"
          presentationStyle="fullScreen"
          visible={assistantVisible}
          onRequestClose={() => setAssistantVisible(false)}
        >
          <View style={{ flex: 1, backgroundColor: COLORS.bg, paddingTop: insets.top }}>
            <View style={styles.assistantModalHeader}>
              <Text style={styles.assistantModalTitle}>Gemini Live</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close Gemini Live"
                onPress={() => setAssistantVisible(false)}
                style={styles.assistantModalClose}
              >
                <Ionicons name="close" size={23} color={COLORS.text} />
              </Pressable>
            </View>
            {assistantOpenError ? <Text style={styles.assistantModalError}>{assistantOpenError}</Text> : null}
            {assistantUrl ? (
              <WebView
                source={{ uri: assistantUrl }}
                style={{ flex: 1, backgroundColor: COLORS.bg }}
                javaScriptEnabled
                domStorageEnabled
                allowsInlineMediaPlayback
                mediaPlaybackRequiresUserAction={false}
                onError={() => setAssistantOpenError('Không tải được Gemini Live. Vui lòng thử lại.')}
              />
            ) : null}
          </View>
        </Modal>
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
              {checkedIn ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => setSmartRoomBooking(booking)}
                  style={({ pressed }) => [styles.smartRoomOpenButton, pressed && styles.smartRoomOpenButtonPressed]}
                >
                  <Ionicons name="home-outline" size={18} color={COLORS.white} />
                  <Text style={styles.smartRoomOpenButtonText}>Điều khiển phòng thông minh</Text>
                  <Ionicons name="chevron-forward" size={17} color={COLORS.white} />
                </Pressable>
              ) : null}
            </View>
            );
          })
        )}

        <OutlineButton label="Lock again" onPress={() => setUnlocked(false)} style={styles.lockAgainButton} />
      </ScrollView>
    </View>
  );
}

function AirConditionerControl() {
  const [control, setControl] = useState({ power: true, temperature: 21, operationMode: 'cool', fanSpeed: 'medium' });

  function updateControl(patch) {
    setControl((current) => ({ ...current, ...patch }));
  }

  function adjustTemperature(delta) {
    const temperature = Math.min(30, Math.max(16, Math.round((control.temperature + delta) * 2) / 2));
    updateControl({ temperature });
  }

  const modes = [
    { key: 'cool', label: 'Cooling', icon: 'snow-outline' },
    { key: 'heat', label: 'Heating', icon: 'sunny-outline' },
    { key: 'fan', label: 'Breeze', icon: 'leaf-outline' },
  ];
  const fanSpeeds = ['low', 'medium', 'high', 'auto'];
  const modeColors = { cool: '#3578C8', heat: '#D17B35', fan: '#34856C' };
  const modeStyles = { cool: styles.acModeCool, heat: styles.acModeHeat, fan: styles.acModeFan };

  return (
    <View style={styles.acControlCard}>
      <View style={styles.acControlHeader}>
        <View style={styles.acControlTitleGroup}>
          <Text style={styles.acUnitName}>AC Unit 01</Text>
          <View style={styles.acUnitStatusRow}>
            <View style={[styles.acUnitStatusDot, control.power && styles.acUnitStatusDotOn]} />
            <Text style={styles.acUnitStatus}>{control.power ? 'Preview · On' : 'Standby'}</Text>
          </View>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={control.power ? 'Turn air conditioner off' : 'Turn air conditioner on'}
          accessibilityState={{ selected: control.power }}
          onPress={() => updateControl({ power: !control.power })}
          style={[styles.acPowerButton, control.power && styles.acPowerButtonOn]}
        >
          <Ionicons name="power-outline" size={21} color={control.power ? COLORS.white : '#8A929D'} />
        </Pressable>
      </View>

      <View style={[styles.acControlBody, !control.power && styles.acControlBodyOff]}>
        <View style={styles.acTemperatureArea}>
          <View style={styles.acTemperatureDial}>
            <View style={styles.acTemperatureCaption}>
              <Ionicons name="thermometer-outline" size={13} color="#8792A1" />
              <Text style={styles.acTemperatureCaptionText}>TARGET</Text>
            </View>
            <Text style={styles.acTemperatureValue}>{control.temperature.toFixed(1)}</Text>
            <Text style={styles.acTemperatureUnit}>°C</Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Decrease target temperature"
            disabled={!control.power || control.temperature <= 16}
            onPress={() => adjustTemperature(-0.5)}
            style={[styles.acTemperatureButton, styles.acTemperatureButtonLeft]}
          >
            <Ionicons name="remove" size={22} color={control.power ? '#596574' : '#AEB6C0'} />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Increase target temperature"
            disabled={!control.power || control.temperature >= 30}
            onPress={() => adjustTemperature(0.5)}
            style={[styles.acTemperatureButton, styles.acTemperatureButtonRight]}
          >
            <Ionicons name="add" size={22} color={control.power ? '#596574' : '#AEB6C0'} />
          </Pressable>
        </View>

        <View style={styles.acControlSection}>
          <Text style={styles.acControlLabel}>Operation mode</Text>
          <View style={styles.acModeRow}>
            {modes.map((item) => {
              const selected = control.operationMode === item.key;
              return (
                <Pressable
                  key={item.key}
                  accessibilityRole="button"
                  accessibilityState={{ selected, disabled: !control.power }}
                  disabled={!control.power}
                  onPress={() => updateControl({ operationMode: item.key })}
                  style={[styles.acModeButton, selected && styles.acModeButtonSelected, selected && modeStyles[item.key]]}
                >
                  <Ionicons name={item.icon} size={19} color={selected ? modeColors[item.key] : '#8792A1'} />
                  <Text style={[styles.acModeLabel, selected && styles.acModeSelectedLabel]}>{item.label}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View style={styles.acControlSection}>
          <View style={styles.acFanLabelRow}>
            <Text style={styles.acControlLabel}>Fan power</Text>
            <Ionicons name="sync-outline" size={15} color={control.power ? '#9AA4B1' : '#C1C7CE'} />
          </View>
          <View style={styles.acFanSpeedRow}>
            {fanSpeeds.map((speed) => {
              const selected = control.fanSpeed === speed;
              return (
                <Pressable
                  key={speed}
                  accessibilityRole="button"
                  accessibilityState={{ selected, disabled: !control.power }}
                  disabled={!control.power}
                  onPress={() => updateControl({ fanSpeed: speed })}
                  style={[styles.acFanSpeedButton, selected && styles.acFanSpeedButtonSelected]}
                >
                  <Text style={[styles.acFanSpeedLabel, selected && styles.acFanSpeedLabelSelected]}>
                    {speed}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      </View>
      <Text style={styles.acPreviewFootnote}>Preview controls · not connected to room devices</Text>
    </View>
  );
}

function SmartDeviceButton({ label, icon, wide = false }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: true }}
      disabled
      style={[styles.smartDeviceButton, wide && styles.smartDeviceButtonWide]}
    >
      <View style={[styles.smartDeviceIcon, wide && styles.smartDeviceIconWide]}>
        <Ionicons name={icon} size={21} color={COLORS.primaryDark} />
      </View>
      <Text style={styles.smartDeviceLabel}>{label}</Text>
      <Text style={styles.smartDeviceComingSoon}>Soon</Text>
    </Pressable>
  );
}
