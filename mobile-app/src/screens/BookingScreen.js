import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  KeyboardAvoidingView,
  PanResponder,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import IntroBanner from '../components/IntroBanner';
import CalendarSheet from '../components/CalendarSheet';
import OccupancySheet from '../components/OccupancySheet';
import RoomCard from '../components/RoomCard';
import RoomDetailModal from '../components/RoomDetailModal';
import BookingSummarySheet from '../components/BookingSummarySheet';
import FacilitiesSection from '../components/FacilitiesSection';
import GallerySection from '../components/GallerySection';
import GuestStep from '../components/GuestStep';
import ConfirmationStep from '../components/ConfirmationStep';
import ChatWidget from '../components/ChatWidget';
import { PrimaryButton } from '../components/ui';
import { INITIAL_GUEST } from '../data/rooms';
import { createReservation, mapAvailability, searchAvailability } from '../api/booking';
import { saveBooking } from '../storage/bookings';
import {
  adultsLabel,
  childrenLabel,
  formatDisplayDate,
  formatMoney,
  guestsLabel,
  INITIAL_CHECKIN,
  INITIAL_CHECKOUT,
  nightsBetween,
  nightsLabel,
  roomsLabel,
} from '../utils/date';
import { COLORS } from '../theme';
import { styles } from '../styles';

export default function BookingScreen() {
  const insets = useSafeAreaInsets();
  const headerHeight = 56 + insets.top;
  const { width } = useWindowDimensions();
  const transition = useRef(new Animated.Value(0)).current;

  const [view, setView] = useState('search');

  const [step, setStep] = useState(1);
  const [checkIn, setCheckIn] = useState(INITIAL_CHECKIN);
  const [checkOut, setCheckOut] = useState(INITIAL_CHECKOUT);
  const [adults, setAdults] = useState(2);
  const [children, setChildren] = useState(0);
  const [desiredRooms, setDesiredRooms] = useState(1);
  const [counts, setCounts] = useState({});
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [calStart, setCalStart] = useState(INITIAL_CHECKIN);
  const [calEnd, setCalEnd] = useState(INITIAL_CHECKOUT);
  const [occupancyOpen, setOccupancyOpen] = useState(false);
  const [guest, setGuest] = useState(INITIAL_GUEST);
  const [bookingCode, setBookingCode] = useState('');
  const [bookingTotal, setBookingTotal] = useState(0);
  const [error, setError] = useState('');
  const [modalRoom, setModalRoom] = useState(null);
  const [summaryOpen, setSummaryOpen] = useState(false);
  const [roomTypes, setRoomTypes] = useState([]);
  const [searching, setSearching] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const nights = Math.max(1, nightsBetween(checkIn, checkOut));
  const guests = adults + children;

  const selectedRooms = useMemo(
    () =>
      roomTypes
        .filter((room) => (counts[room.id] || 0) > 0)
        .map((room) => ({ ...room, qty: counts[room.id] })),
    [roomTypes, counts],
  );
  const totalRooms = selectedRooms.reduce((sum, room) => sum + room.qty, 0);
  const totalCapacity = selectedRooms.reduce((sum, room) => sum + room.qty * room.capacity, 0);
  const total = selectedRooms.reduce((sum, room) => sum + room.qty * room.price * nights, 0);

  const displayStart = calendarOpen ? calStart : checkIn;
  const displayEnd = calendarOpen ? calEnd : checkOut;

  const headerTitle = step === 1 ? 'Available rooms' : step === 2 ? 'Guest details' : 'Booking confirmed';
  const roomsTranslateX = transition.interpolate({ inputRange: [0, 1], outputRange: [width, 0] });
  const searchTranslateX = transition.interpolate({ inputRange: [0, 1], outputRange: [0, -width * 0.24] });

  function changeQty(roomId, qty) {
    setCounts((current) => ({ ...current, [roomId]: qty }));
    setError('');
  }

  function toggleCalendar() {
    if (calendarOpen) {
      setCalendarOpen(false);
      return;
    }
    setCalStart(checkIn);
    setCalEnd(checkOut);
    setCalendarOpen(true);
    setOccupancyOpen(false);
  }

  function pickDate(iso) {
    let start = calStart;
    let end = calEnd;

    if (!start || end) {
      start = iso;
      end = '';
    } else if (iso <= start) {
      start = iso;
      end = '';
    } else {
      end = iso;
    }

    setCalStart(start);
    setCalEnd(end);

    if (start && end) {
      setCheckIn(start);
      setCheckOut(end);
      setCalendarOpen(false);
      setError('');
    }
  }

  function showRooms() {
    setError('');
    setOccupancyOpen(false);
    setCalendarOpen(false);
    setStep(1);
    setView('rooms');
    transition.stopAnimation();
    Animated.timing(transition, {
      toValue: 1,
      duration: 340,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }

  async function handleSearch() {
    if (searching) {
      return;
    }

    setError('');
    setOccupancyOpen(false);
    setCalendarOpen(false);
    setSearching(true);

    try {
      const availability = await searchAvailability({ checkIn, checkOut, guests });
      const rooms = mapAvailability(availability || []);

      if (rooms.length === 0) {
        setError('No rooms are available for these dates. Please try different dates.');
        return;
      }

      setRoomTypes(rooms);
      setCounts({});
      setBookingCode('');
      setBookingTotal(0);
      showRooms();
    } catch (requestError) {
      setError(requestError.message || 'Unable to check availability right now.');
    } finally {
      setSearching(false);
    }
  }

  const showSearch = useCallback(() => {
    setError('');
    transition.stopAnimation();
    Animated.timing(transition, {
      toValue: 0,
      duration: 280,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished) {
        setCounts({});
        setGuest(INITIAL_GUEST);
        setBookingCode('');
        setBookingTotal(0);
        setRoomTypes([]);
        setCalendarOpen(false);
        setOccupancyOpen(false);
        setSummaryOpen(false);
        setModalRoom(null);
        setSearching(false);
        setSubmitting(false);
        setStep(1);
        setView('search');
      }
    });
  }, [transition]);

  const settleRooms = useCallback(() => {
    Animated.timing(transition, {
      toValue: 1,
      duration: 240,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [transition]);

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, gesture) =>
          view === 'rooms' &&
          step === 1 &&
          gesture.x0 <= 36 &&
          gesture.dx > 10 &&
          Math.abs(gesture.dx) > Math.abs(gesture.dy),
        onPanResponderGrant: () => {
          transition.stopAnimation();
        },
        onPanResponderMove: (_, gesture) => {
          const next = Math.min(1, Math.max(0, 1 - gesture.dx / width));
          transition.setValue(next);
        },
        onPanResponderRelease: (_, gesture) => {
          const shouldClose = gesture.dx > width * 0.22 || gesture.vx > 0.4;
          if (shouldClose) {
            showSearch();
          } else {
            settleRooms();
          }
        },
        onPanResponderTerminate: () => settleRooms(),
        onPanResponderTerminationRequest: () => false,
      }),
    [view, step, width, transition, showSearch, settleRooms],
  );

  function handleRoomsBack() {
    if (step === 2) {
      setStep(1);
      return;
    }
    showSearch();
  }

  function handleContinue() {
    if (totalRooms === 0) {
      setError('Please select at least 1 room from the list above.');
      return;
    }
    if (totalCapacity < guests) {
      setError(
        `The selected rooms fit ${guestsLabel(totalCapacity)}, ${guestsLabel(guests - totalCapacity)} short of your group. Please add more rooms.`,
      );
      return;
    }
    setError('');
    setSummaryOpen(false);
    setStep(2);
  }

  async function handleComplete() {
    if (submitting) {
      return;
    }

    const fullName = guest.name.trim();
    const email = guest.email.trim();
    const phone = guest.phone.trim();

    if (!fullName || !email || !phone) {
      setError('Please enter your full name, email address and phone number.');
      return;
    }

    setError('');
    setSubmitting(true);

    try {
      const reservation = await createReservation({
        fullName,
        email,
        phone,
        arrivalTime: guest.arrival,
        specialRequests: guest.note.trim(),
        checkInDate: checkIn,
        checkOutDate: checkOut,
        adultCount: adults,
        childCount: children,
        rooms: selectedRooms.map((room) => ({
          roomTypeId: room.roomTypeId,
          quantity: room.qty,
        })),
      });

      setBookingCode(reservation.reservationCode || '');
      setBookingTotal(
        reservation.totalAmount != null ? Number(reservation.totalAmount) : total,
      );

      await saveBooking({
        code: reservation.reservationCode || '',
        name: fullName,
        email,
        phone,
        checkIn,
        checkOut,
        nights,
        adults,
        children,
        arrival: guest.arrival,
        rooms: selectedRooms.map((room) => ({ name: room.name, qty: room.qty })),
        total: reservation.totalAmount != null ? Number(reservation.totalAmount) : total,
        status: reservation.status || 'PENDING',
        createdAt: new Date().toISOString(),
      });

      setStep(3);
    } catch (requestError) {
      setError(requestError.message || 'Unable to complete your booking.');
    } finally {
      setSubmitting(false);
    }
  }

  function resetBooking() {
    showSearch();
  }

  return (
    <View style={styles.root}>
      <KeyboardAvoidingView
        style={styles.root}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.screenStack}>
          <Animated.View
            style={[styles.screenLayer, { transform: [{ translateX: searchTranslateX }] }]}
            pointerEvents={view === 'search' ? 'auto' : 'none'}
            accessibilityElementsHidden={view !== 'search'}
            importantForAccessibility={view === 'search' ? 'auto' : 'no-hide-descendants'}
          >
          <ScrollView
            contentContainerStyle={[styles.page, { paddingBottom: 24 }]}
            keyboardShouldPersistTaps="handled"
          >
            <IntroBanner />

            <View style={styles.bookingSection}>
              <View style={styles.container}>
                <View style={styles.searchPanel}>
                  <View style={styles.searchField}>
                    <Text style={styles.searchLabel}>Stay dates</Text>
                    <Pressable
                      onPress={toggleCalendar}
                      style={[styles.datesTrigger, calendarOpen && styles.inputFocused]}
                    >
                      <View style={styles.datesRow}>
                        <View style={styles.datePart}>
                          <Text style={styles.dateSmall}>Check-in</Text>
                          <Text style={styles.dateBig}>
                            {displayStart ? formatDisplayDate(displayStart) : 'Select date'}
                          </Text>
                        </View>
                        <Text style={styles.dateArrow}>→</Text>
                        <View style={styles.datePart}>
                          <Text style={styles.dateSmall}>Check-out</Text>
                          <Text style={styles.dateBig}>
                            {displayEnd ? formatDisplayDate(displayEnd) : 'Select date'}
                          </Text>
                        </View>
                      </View>
                    </Pressable>
                  </View>

                  <View style={styles.searchField}>
                    <Text style={styles.searchLabel}>Guests & Rooms</Text>
                    <Pressable
                      onPress={() => {
                        setOccupancyOpen((current) => !current);
                        setCalendarOpen(false);
                      }}
                      style={[styles.occupancyTrigger, occupancyOpen && styles.inputFocused]}
                    >
                      <Text style={styles.occupancyText}>
                        {adultsLabel(adults)} · {childrenLabel(children)} · {roomsLabel(desiredRooms)}
                      </Text>
                      <Text style={styles.caret}>▼</Text>
                    </Pressable>
                  </View>

                  {error ? <Text style={styles.errorText}>{error}</Text> : null}

                  <PrimaryButton
                    label={searching ? 'Checking availability...' : 'Check availability'}
                    onPress={handleSearch}
                    disabled={searching}
                    style={styles.searchButton}
                  />
                </View>

                <FacilitiesSection />
                <GallerySection />
                <ChatWidget />
              </View>
            </View>
          </ScrollView>
          </Animated.View>

          <Animated.View
            style={[styles.screenLayer, styles.screenLayerRooms, { transform: [{ translateX: roomsTranslateX }] }]}
            pointerEvents={view === 'rooms' ? 'auto' : 'none'}
            accessibilityElementsHidden={view !== 'rooms'}
            importantForAccessibility={view === 'rooms' ? 'auto' : 'no-hide-descendants'}
            {...panResponder.panHandlers}
          >
          <ScrollView
            key={`rooms-${step}`}
            contentContainerStyle={[
              styles.roomsPage,
              { paddingTop: headerHeight + 8, paddingBottom: step === 1 ? 118 : 24 },
            ]}
            keyboardShouldPersistTaps="handled"
          >
            <View style={styles.roomsHeader}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Go back"
                onPress={handleRoomsBack}
                style={styles.roomsBackButton}
              >
                <Ionicons name="chevron-back" size={20} color={COLORS.primaryDark} />
              </Pressable>
              <View style={styles.roomsHeaderText}>
                <Text style={styles.roomsHeaderTitle}>{headerTitle}</Text>
                <Text style={styles.roomsHeaderMeta}>
                  {formatDisplayDate(checkIn)} – {formatDisplayDate(checkOut)} · {nightsLabel(nights)} ·{' '}
                  {adultsLabel(adults)}, {childrenLabel(children)}
                </Text>
              </View>
            </View>

            <View style={styles.container}>
              {step === 1 ? (
                <>
                  <View style={styles.roomsStep}>
                    <Text style={styles.resultsTitle}>Choose the room that suits you</Text>
                    <Text style={styles.resultsInfo}>
                      {formatDisplayDate(checkIn)} – {formatDisplayDate(checkOut)} ({nightsLabel(nights)}) ·{' '}
                      {adultsLabel(adults)}, {childrenLabel(children)}
                    </Text>

                    {roomTypes.map((room) => (
                      <RoomCard
                        key={room.id}
                        room={room}
                        qty={counts[room.id] || 0}
                        nights={nights}
                        guests={guests}
                        onChange={(qty) => changeQty(room.id, qty)}
                        onDetails={() => setModalRoom(room)}
                      />
                    ))}
                  </View>
                </>
              ) : null}

              {step === 2 ? (
                <GuestStep
                  guest={guest}
                  setGuest={setGuest}
                  onBack={() => setStep(1)}
                  onComplete={handleComplete}
                  error={error}
                  submitting={submitting}
                />
              ) : null}

              {step === 3 ? (
                <ConfirmationStep
                  guest={guest}
                  code={bookingCode}
                  checkIn={checkIn}
                  checkOut={checkOut}
                  nights={nights}
                  adults={adults}
                  children={children}
                  selectedRooms={selectedRooms}
                  total={bookingTotal || total}
                  onNew={resetBooking}
                />
              ) : null}
            </View>
          </ScrollView>

          {step === 1 ? (
            <View style={styles.bookingBubbleWrap} pointerEvents="box-none">
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="View booking details"
                onPress={() => setSummaryOpen(true)}
                style={({ pressed }) => [styles.bookingBubble, pressed && styles.bookingBubblePressed]}
              >
                <View style={styles.bookingBubbleInfo}>
                  <Text style={styles.bookingBubbleLabel}>
                    {totalRooms > 0 ? `Total for ${nightsLabel(nights)}` : 'Your stay'}
                  </Text>
                  <Text style={styles.bookingBubblePrice}>
                    {formatMoney(total)}
                    {totalRooms > 0 ? (
                      <Text style={styles.bookingBubbleRooms}>  ·  {roomsLabel(totalRooms)}</Text>
                    ) : null}
                  </Text>
                </View>
                <View style={styles.bookingBubbleAction}>
                  <Text style={styles.bookingBubbleActionText}>Details</Text>
                  <Ionicons name="chevron-up" size={16} color={COLORS.white} />
                </View>
              </Pressable>
            </View>
          ) : null}
          </Animated.View>
        </View>
      </KeyboardAvoidingView>

      <CalendarSheet
        open={calendarOpen}
        start={calStart}
        end={calEnd}
        onSelect={pickDate}
        onClose={() => setCalendarOpen(false)}
      />

      <OccupancySheet
        open={occupancyOpen}
        adults={adults}
        children={children}
        rooms={desiredRooms}
        setAdults={setAdults}
        setChildren={setChildren}
        setRooms={setDesiredRooms}
        onClose={() => setOccupancyOpen(false)}
      />

      <BookingSummarySheet
        open={summaryOpen}
        onClose={() => setSummaryOpen(false)}
        checkIn={checkIn}
        checkOut={checkOut}
        nights={nights}
        adults={adults}
        children={children}
        selectedRooms={selectedRooms}
        totalRooms={totalRooms}
        totalCapacity={totalCapacity}
        total={total}
        error={error}
        onContinue={handleContinue}
      />

      <RoomDetailModal
        room={modalRoom}
        onClose={() => setModalRoom(null)}
        onAdd={() => {
          if (modalRoom) {
            changeQty(modalRoom.id, Math.min(modalRoom.stock, (counts[modalRoom.id] || 0) + 1));
          }
        }}
      />
    </View>
  );
}
