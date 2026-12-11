import React, { useMemo, useRef, useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AppHeader from '../components/AppHeader';
import IntroBanner from '../components/IntroBanner';
import Calendar from '../components/Calendar';
import OccupancyPanel from '../components/OccupancyPanel';
import RoomCard from '../components/RoomCard';
import RoomDetailModal from '../components/RoomDetailModal';
import BookingSummary from '../components/BookingSummary';
import GuestStep from '../components/GuestStep';
import ConfirmationStep from '../components/ConfirmationStep';
import { PrimaryButton } from '../components/ui';
import { INITIAL_GUEST, ROOMS } from '../data/rooms';
import {
  adultsLabel,
  childrenLabel,
  formatDisplayDate,
  guestsLabel,
  INITIAL_CHECKIN,
  INITIAL_CHECKOUT,
  nightsBetween,
  nightsLabel,
  roomsLabel,
  startOfMonth,
} from '../utils/date';
import { styles } from '../styles';

export default function BookingScreen() {
  const insets = useSafeAreaInsets();
  const headerHeight = 56 + insets.top;
  const scrollRef = useRef(null);

  const [reservationY, setReservationY] = useState(0);
  const [roomsY, setRoomsY] = useState(0);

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
  const [calMonth, setCalMonth] = useState(startOfMonth(INITIAL_CHECKIN));
  const [occupancyOpen, setOccupancyOpen] = useState(false);
  const [guest, setGuest] = useState(INITIAL_GUEST);
  const [bookingCode, setBookingCode] = useState('');
  const [error, setError] = useState('');
  const [modalRoom, setModalRoom] = useState(null);

  const nights = Math.max(1, nightsBetween(checkIn, checkOut));
  const guests = adults + children;

  const selectedRooms = useMemo(
    () => ROOMS.filter((room) => (counts[room.id] || 0) > 0).map((room) => ({ ...room, qty: counts[room.id] })),
    [counts],
  );
  const totalRooms = selectedRooms.reduce((sum, room) => sum + room.qty, 0);
  const totalCapacity = selectedRooms.reduce((sum, room) => sum + room.qty * room.capacity, 0);
  const total = selectedRooms.reduce((sum, room) => sum + room.qty * room.price * nights, 0);

  const displayStart = calendarOpen ? calStart : checkIn;
  const displayEnd = calendarOpen ? calEnd : checkOut;
  const displayNights = calendarOpen ? nightsBetween(calStart, calEnd) : nights;
  const nightsText = calendarOpen
    ? calEnd
      ? nightsLabel(displayNights)
      : calStart
        ? 'Pick check-out'
        : 'Pick check-in'
    : nightsLabel(nights);

  function scrollTo(y) {
    scrollRef.current?.scrollTo({ y: Math.max(0, y), animated: true });
  }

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
    setCalMonth(startOfMonth(checkIn));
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

  function handleSearch() {
    setError('');
    setOccupancyOpen(false);
    setCalendarOpen(false);
    if (step !== 1) {
      setStep(1);
    }
    scrollTo(reservationY + roomsY - headerHeight - 12);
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
    setStep(2);
    scrollTo(reservationY - headerHeight);
  }

  function handleComplete() {
    const code = `AUR-${Math.floor(100000 + Math.random() * 900000)}`;
    setBookingCode(code);
    setStep(3);
    setError('');
    scrollTo(reservationY - headerHeight);
  }

  function resetBooking() {
    setCounts({});
    setGuest(INITIAL_GUEST);
    setBookingCode('');
    setError('');
    setCalendarOpen(false);
    setOccupancyOpen(false);
    setStep(1);
    scrollTo(reservationY - headerHeight);
  }

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <AppHeader topInset={insets.top} />
      <KeyboardAvoidingView
        style={styles.root}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          ref={scrollRef}
          contentContainerStyle={[styles.page, { paddingBottom: insets.bottom + 24 }]}
          keyboardShouldPersistTaps="handled"
        >
          <IntroBanner />

          <View
            style={styles.bookingSection}
            onLayout={(event) => setReservationY(event.nativeEvent.layout.y)}
          >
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
                        <Text style={styles.dateBig}>{displayStart ? formatDisplayDate(displayStart) : 'Select date'}</Text>
                      </View>
                      <Text style={styles.dateArrow}>→</Text>
                      <View style={styles.datePart}>
                        <Text style={styles.dateSmall}>Check-out</Text>
                        <Text style={styles.dateBig}>{displayEnd ? formatDisplayDate(displayEnd) : 'Select date'}</Text>
                      </View>
                    </View>
                    <Text style={styles.nightsChip}>{nightsText}</Text>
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
                  {occupancyOpen ? (
                    <OccupancyPanel
                      adults={adults}
                      children={children}
                      rooms={desiredRooms}
                      setAdults={setAdults}
                      setChildren={setChildren}
                      setRooms={setDesiredRooms}
                      onDone={() => setOccupancyOpen(false)}
                    />
                  ) : null}
                </View>

                {calendarOpen ? (
                  <Calendar
                    start={calStart}
                    end={calEnd}
                    month={calMonth}
                    onMonthChange={setCalMonth}
                    onSelect={pickDate}
                    onClose={() => setCalendarOpen(false)}
                  />
                ) : null}

                {error ? <Text style={styles.errorText}>{error}</Text> : null}

                <PrimaryButton
                  label="Check availability"
                  onPress={handleSearch}
                  style={styles.searchButton}
                />
              </View>

              {step === 1 ? (
                <>
                  <View
                    style={styles.roomsStep}
                    onLayout={(event) => setRoomsY(event.nativeEvent.layout.y)}
                  >
                    <Text style={styles.resultsTitle}>Choose the room that suits you</Text>
                    <Text style={styles.resultsInfo}>
                      {formatDisplayDate(checkIn)} – {formatDisplayDate(checkOut)} ({nightsLabel(nights)}) ·{' '}
                      {adultsLabel(adults)}, {childrenLabel(children)}
                    </Text>

                    {ROOMS.map((room) => (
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

                  <BookingSummary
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
                </>
              ) : null}

              {step === 2 ? (
                <GuestStep
                  guest={guest}
                  setGuest={setGuest}
                  onBack={() => {
                    setStep(1);
                    scrollTo(reservationY + roomsY - headerHeight - 12);
                  }}
                  onComplete={handleComplete}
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
                  total={total}
                  onNew={resetBooking}
                />
              ) : null}
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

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
