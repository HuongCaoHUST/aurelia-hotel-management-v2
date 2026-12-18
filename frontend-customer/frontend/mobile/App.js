import React, { useMemo, useRef, useState } from 'react';
import { requestReservation } from './shared/bookingApi';
import {
  ActivityIndicator,
  Image,
  ImageBackground,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

const API_BASE_URL = (process.env.EXPO_PUBLIC_API_URL || 'http://localhost:4000').replace(/\/$/, '');
const COLORS = {
  navy: '#092F57',
  blue: '#0866D9',
  blueDark: '#064EA8',
  paleBlue: '#EAF3FF',
  ink: '#152A3D',
  muted: '#667789',
  line: '#DCE4EC',
  canvas: '#F3F6FA',
  white: '#FFFFFF',
  gold: '#D9B879',
  green: '#16845B',
  red: '#B42318',
};

const ROOMS = [
  { name: 'Standard Room', price: 119, guests: 2, image: require('./assets/room-standard.webp'), description: 'A calm and comfortable room for a relaxing stay.', badge: 'Great value' },
  { name: 'Deluxe Room', price: 129, guests: 2, image: require('./assets/room-deluxe.webp'), description: 'Extra space and refined details for your trip.', badge: 'Popular choice' },
  { name: 'Premier Room', price: 139, guests: 2, image: require('./assets/room-premier.webp'), description: 'A premium room with a thoughtfully designed interior.', badge: 'Guest favourite' },
  { name: 'Family Suite', price: 149, guests: 4, image: require('./assets/room-standard.webp'), description: 'More space for a memorable family holiday.', badge: 'For families' },
  { name: 'Luxury Suite', price: 179, guests: 2, image: require('./assets/room-deluxe.webp'), description: 'A spacious suite for a special occasion.', badge: 'Extra comfort' },
  { name: 'Presidential Suite', price: 199, guests: 2, image: require('./assets/room-premier.webp'), description: 'Our signature suite for an exceptional stay.', badge: 'Signature stay' },
];

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

function pad(value) {
  return String(value).padStart(2, '0');
}

function getLocalDateString(date = new Date()) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function addDays(dateString, amount) {
  const [year, month, day] = dateString.split('-').map(Number);
  const date = new Date(year, month - 1, day + amount, 12, 0, 0);
  return getLocalDateString(date);
}

function dateFromString(value) {
  const [year, month, day] = value.split('-').map(Number);
  return new Date(year, month - 1, day, 12, 0, 0);
}

function createInitialForm() {
  const today = getLocalDateString();
  return {
    checkIn: today,
    checkOut: addDays(today, 1),
    adults: 1,
    children: 0,
    roomCount: 1,
    roomType: ROOMS[0].name,
    name: '',
    email: '',
    phone: '',
    message: '',
  };
}

function formatDate(value, options = { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) {
  if (!value) return 'Choose date';
  return new Intl.DateTimeFormat('en-GB', options).format(dateFromString(value));
}

function formatMoney(value) {
  return `$${Number(value).toLocaleString('en-US')} USD`;
}

function isValidDateString(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value || '')) return false;
  const date = dateFromString(value);
  return getLocalDateString(date) === value;
}

function Field({ label, value, onChangeText, placeholder, keyboardType = 'default', autoCapitalize = 'none', multiline = false, helperText, ...props }) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor="#91A0AF"
        keyboardType={keyboardType}
        autoCapitalize={autoCapitalize}
        multiline={multiline}
        textAlignVertical={multiline ? 'top' : 'center'}
        style={[styles.input, multiline && styles.multilineInput]}
        {...props}
      />
      {helperText ? <Text style={styles.helperText}>{helperText}</Text> : null}
    </View>
  );
}

function Counter({ label, value, min, max, onChange, compact = false }) {
  return (
    <View style={[styles.counterCard, compact && styles.counterCardCompact]}>
      <Text style={styles.counterLabel}>{label}</Text>
      <View style={styles.counterControls}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Decrease ${label}`}
          disabled={value <= min}
          onPress={() => onChange(Math.max(min, value - 1))}
          style={[styles.counterButton, value <= min && styles.counterButtonDisabled]}
        >
          <Text style={styles.counterButtonText}>−</Text>
        </Pressable>
        <Text style={styles.counterValue}>{value}</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Increase ${label}`}
          disabled={value >= max}
          onPress={() => onChange(Math.min(max, value + 1))}
          style={[styles.counterButton, value >= max && styles.counterButtonDisabled]}
        >
          <Text style={styles.counterButtonText}>+</Text>
        </Pressable>
      </View>
    </View>
  );
}

function DateField({ label, value, onPress, highlighted }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={[styles.dateField, highlighted && styles.dateFieldActive]}>
      <Text style={styles.dateFieldLabel}>{label}</Text>
      <View style={styles.dateValueRow}>
        <Text style={styles.calendarIcon}>▦</Text>
        <Text style={styles.dateValue}>{formatDate(value)}</Text>
      </View>
      <Text style={styles.dateSubValue}>{value}</Text>
    </Pressable>
  );
}

function DateCalendar({ type, selectedDate, minimumDate, month, onMonthChange, onSelect, onClose }) {
  const year = month.getFullYear();
  const monthIndex = month.getMonth();
  const firstWeekday = new Date(year, monthIndex, 1).getDay();
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const minDate = dateFromString(minimumDate);
  const minMonth = new Date(minDate.getFullYear(), minDate.getMonth(), 1);
  const previousMonth = new Date(year, monthIndex - 1, 1);
  const canGoBack = previousMonth >= minMonth;
  const cells = [
    ...Array.from({ length: firstWeekday }, (_, index) => ({ key: `blank-${index}`, blank: true })),
    ...Array.from({ length: daysInMonth }, (_, index) => {
      const day = index + 1;
      const value = `${year}-${pad(monthIndex + 1)}-${pad(day)}`;
      return { key: value, value, day, disabled: value < minimumDate, selected: value === selectedDate };
    }),
  ];

  return (
    <View style={styles.calendarCard}>
      <View style={styles.calendarHeader}>
        <View>
          <Text style={styles.calendarTitle}>{type === 'checkIn' ? 'Check-in date' : 'Check-out date'}</Text>
          <Text style={styles.calendarHint}>Past dates are unavailable</Text>
        </View>
        <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Close calendar" style={styles.calendarClose}>
          <Text style={styles.calendarCloseText}>×</Text>
        </Pressable>
      </View>
      <View style={styles.monthRow}>
        <Pressable disabled={!canGoBack} onPress={() => onMonthChange(previousMonth)} style={[styles.monthArrow, !canGoBack && styles.monthArrowDisabled]}>
          <Text style={styles.monthArrowText}>‹</Text>
        </Pressable>
        <Text style={styles.monthLabel}>{new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric' }).format(month)}</Text>
        <Pressable onPress={() => onMonthChange(new Date(year, monthIndex + 1, 1))} style={styles.monthArrow}>
          <Text style={styles.monthArrowText}>›</Text>
        </Pressable>
      </View>
      <View style={styles.calendarWeekdays}>
        {WEEKDAYS.map((day) => <Text key={day} style={styles.weekday}>{day}</Text>)}
      </View>
      <View style={styles.calendarGrid}>
        {cells.map((cell) => {
          if (cell.blank) return <View key={cell.key} style={styles.calendarDayEmpty} />;
          return (
            <Pressable
              key={cell.key}
              disabled={cell.disabled}
              onPress={() => onSelect(cell.value)}
              style={[styles.calendarDay, cell.selected && styles.calendarDaySelected, cell.disabled && styles.calendarDayDisabled]}
            >
              <Text style={[styles.calendarDayText, cell.selected && styles.calendarDayTextSelected, cell.disabled && styles.calendarDayTextDisabled]}>{cell.day}</Text>
            </Pressable>
          );
        })}
      </View>
      <Text style={styles.calendarFooter}>Select a date to update your stay.</Text>
    </View>
  );
}

function RoomCard({ room, selected, onSelect }) {
  return (
    <View style={[styles.roomCard, selected && styles.roomCardSelected]}>
      <Image source={room.image} style={styles.roomImage} resizeMode="cover" />
      <View style={styles.roomCardBody}>
        <View style={styles.roomBadge}><Text style={styles.roomBadgeText}>{room.badge}</Text></View>
        <Text style={styles.roomName}>{room.name}</Text>
        <Text style={styles.roomMeta}>Up to {room.guests} guests · Free Wi-Fi</Text>
        <Text style={styles.roomDescription}>{room.description}</Text>
        <View style={styles.roomBottom}>
          <View>
            <Text style={styles.roomPrice}>{formatMoney(room.price)}</Text>
            <Text style={styles.perNight}>per night · before taxes</Text>
          </View>
          <Pressable onPress={onSelect} style={[styles.selectRoomButton, selected && styles.selectRoomButtonSelected]}>
            <Text style={[styles.selectRoomText, selected && styles.selectRoomTextSelected]}>{selected ? 'Selected ✓' : 'Choose room'}</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

export default function App() {
  const scrollRef = useRef(null);
  const [form, setForm] = useState(createInitialForm);
  const [reservation, setReservation] = useState(null);
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [activeCalendar, setActiveCalendar] = useState(null);
  const [calendarMonth, setCalendarMonth] = useState(() => dateFromString(getLocalDateString()));
  const [roomsY, setRoomsY] = useState(0);
  const [detailsY, setDetailsY] = useState(0);
  const [searchMessage, setSearchMessage] = useState('');
  const [authScreen, setAuthScreen] = useState(false);
  const [authMode, setAuthMode] = useState('login');
  const [authForm, setAuthForm] = useState({ name: '', email: '', phone: '', password: '' });
  const [authUser, setAuthUser] = useState(null);
  const [authToken, setAuthToken] = useState('');
  const [authError, setAuthError] = useState('');
  const [adminData, setAdminData] = useState(null);
  const [adminRooms, setAdminRooms] = useState([]);
  const [adminLoading, setAdminLoading] = useState(false);

  const selectedRoom = ROOMS.find((room) => room.name === form.roomType) || ROOMS[0];
  const estimatedTotal = useMemo(() => {
    if (!isValidDateString(form.checkIn) || !isValidDateString(form.checkOut)) return null;
    const nights = (Date.parse(`${form.checkOut}T00:00:00`) - Date.parse(`${form.checkIn}T00:00:00`)) / 86400000;
    return nights > 0 ? nights * selectedRoom.price * form.roomCount : null;
  }, [form.checkIn, form.checkOut, form.roomCount, selectedRoom.price]);

  function update(name, value) {
    let nextValue = value;
    if (name === 'phone') nextValue = value.replace(/\D/g, '').slice(0, 10);
    if (name === 'email') nextValue = value.replace(/\s/g, '').slice(0, 160);
    setForm((current) => ({ ...current, [name]: nextValue }));
    setError('');
  }

  function openCalendar(type) {
    const value = type === 'checkIn' ? form.checkIn : form.checkOut;
    setCalendarMonth(value ? dateFromString(value) : dateFromString(getLocalDateString()));
    setActiveCalendar(type);
  }

  function selectDate(value) {
    const today = getLocalDateString();
    if (value < today) return;

    if (activeCalendar === 'checkIn') {
      setForm((current) => ({
        ...current,
        checkIn: value,
        checkOut: current.checkOut <= value ? addDays(value, 1) : current.checkOut,
      }));
    } else {
      const earliestCheckout = addDays(form.checkIn, 1);
      if (value < earliestCheckout) return;
      setForm((current) => ({ ...current, checkOut: value }));
    }

    setActiveCalendar(null);
    setError('');
    setSearchMessage('');
  }

  function handleSearch() {
    const today = getLocalDateString();
    if (!isValidDateString(form.checkIn) || form.checkIn < today) {
      setError('Please choose a check-in date from today onwards.');
      openCalendar('checkIn');
      return;
    }
    if (!isValidDateString(form.checkOut) || form.checkOut <= form.checkIn) {
      setError('Check-out must be at least one day after check-in.');
      openCalendar('checkOut');
      return;
    }
    setError('');
    setSearchMessage(`Showing room options for ${formatDate(form.checkIn, { day: 'numeric', month: 'short' })} – ${formatDate(form.checkOut, { day: 'numeric', month: 'short', year: 'numeric' })}.`);
    scrollRef.current?.scrollTo({ y: Math.max(0, roomsY - 12), animated: true });
  }

  function selectRoom(roomName) {
    update('roomType', roomName);
    scrollRef.current?.scrollTo({ y: Math.max(0, detailsY - 12), animated: true });
  }

  async function submitReservation() {
    setError('');
    const today = getLocalDateString();
    if (!isValidDateString(form.checkIn) || form.checkIn < today) {
      setError('Your check-in date cannot be earlier than today. Please choose a new date.');
      openCalendar('checkIn');
      return;
    }
    if (!isValidDateString(form.checkOut) || form.checkOut <= form.checkIn) {
      setError('Your check-out date must be at least one day after check-in.');
      openCalendar('checkOut');
      return;
    }
    if (!form.name.trim()) {
      setError('Please enter your full name.');
      return;
    }
    if (!/^[A-Z0-9.!#$%&'*+/=?^_`{|}~-]+@gmail\.com$/i.test(form.email.trim())) {
      setError('Email must be a valid Gmail address ending in @gmail.com.');
      return;
    }
    if (!/^0\d{9}$/.test(form.phone)) {
      setError('Phone number must start with 0 and contain exactly 10 digits.');
      return;
    }

    setIsSubmitting(true);
    try {
      const savedReservation = await requestReservation(API_BASE_URL, form, authToken);
      setReservation(savedReservation);
    } catch (submitError) {
      setError(`${submitError.message || 'Could not connect to the booking server.'} API: ${API_BASE_URL}`);
    } finally {
      setIsSubmitting(false);
    }
  }

  async function submitAuth() {
    setAuthError('');
    if (!/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@gmail\.com$/i.test(authForm.email.trim())) return setAuthError('Email must end with @gmail.com.');
    if (authMode === 'register' && authForm.phone && !/^0\d{9}$/.test(authForm.phone)) return setAuthError('Phone must start with 0 and contain exactly 10 digits.');
    if (authForm.password.length < 8) return setAuthError('Password must contain at least 8 characters.');
    try {
      const response = await fetch(`${API_BASE_URL}/api/auth/${authMode === 'register' ? 'register' : 'login'}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(authForm) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Authentication failed.');
      setAuthUser(result.user); setAuthToken(result.token); setAuthScreen(false);
      if (result.user.role === 'ADMIN') loadAdmin(result.token);
    } catch (e) { setAuthError(e.message); }
  }

  async function loadAdmin(token = authToken) {
    setAdminLoading(true); setAuthError('');
    try {
      const headers = { Authorization: `Bearer ${token}` };
      const [response, roomResponse] = await Promise.all([fetch(`${API_BASE_URL}/api/admin/overview`, { headers }), fetch(`${API_BASE_URL}/api/admin/rooms`, { headers })]);
      const result = await response.json(); const roomResult = await roomResponse.json();
      if (!response.ok) throw new Error(result.error || 'Cannot load admin data.');
      if (!roomResponse.ok) throw new Error(roomResult.error || 'Cannot load room status.');
      setAdminData(result); setAdminRooms(roomResult.rooms || []);
    } catch (e) { setAuthError(e.message); }
    finally { setAdminLoading(false); }
  }

  function signOut() { setAuthUser(null); setAuthToken(''); setAdminData(null); setAdminRooms([]); setAuthScreen(false); setAuthError(''); }

  function resetForm() {
    setReservation(null);
    setForm(createInitialForm());
    setError('');
    setSearchMessage('');
    setActiveCalendar(null);
    scrollRef.current?.scrollTo({ y: 0, animated: true });
  }

  if (authScreen) return (
    <SafeAreaView style={styles.safeArea}><ScrollView contentContainerStyle={styles.page}><View style={[styles.content, { paddingTop: 35 }]}>
      <Text style={styles.brand}>AURELIA</Text><Text style={styles.sectionHeading}>{authMode === 'login' ? 'Welcome back' : 'Create your account'}</Text>
      {authMode === 'register' ? <><Field label="FULL NAME" value={authForm.name} onChangeText={v => setAuthForm(p => ({ ...p, name: v }))} placeholder="Your full name"/><Field label="PHONE NUMBER" value={authForm.phone} onChangeText={v => setAuthForm(p => ({ ...p, phone: v.replace(/\D/g,'').slice(0,10) }))} placeholder="0xxxxxxxxx" keyboardType="phone-pad"/></> : null}
      <Field label="GMAIL ADDRESS" value={authForm.email} onChangeText={v => setAuthForm(p => ({ ...p, email: v }))} placeholder="you@gmail.com" keyboardType="email-address"/><Field label="PASSWORD" value={authForm.password} onChangeText={v => setAuthForm(p => ({ ...p, password: v }))} placeholder="At least 8 characters" secureTextEntry/>
      {authError ? <View style={styles.errorBox}><Text style={styles.errorText}>{authError}</Text></View> : null}
      <Pressable style={styles.primaryButton} onPress={submitAuth}><Text style={styles.primaryButtonText}>{authMode === 'login' ? 'SIGN IN' : 'CREATE ACCOUNT'}</Text></Pressable>
      <Pressable onPress={() => { setAuthMode(authMode === 'login' ? 'register' : 'login'); setAuthError(''); }} style={{ padding: 18 }}><Text style={{ color: COLORS.blue, textAlign: 'center' }}>{authMode === 'login' ? 'Create a customer account' : 'Already have an account? Sign in'}</Text></Pressable>
      <Pressable onPress={() => setAuthScreen(false)}><Text style={{ color: COLORS.muted, textAlign: 'center' }}>Back to Aurelia</Text></Pressable>
    </View></ScrollView></SafeAreaView>
  );

  if (authUser?.role === 'ADMIN') return (
    <SafeAreaView style={styles.safeArea}><ScrollView contentContainerStyle={styles.page}><View style={styles.content}>
      <View style={styles.navbar}><View><Text style={styles.brand}>AURELIA</Text><Text style={styles.brandSub}>ADMIN DASHBOARD</Text></View><Pressable onPress={signOut}><Text style={{ color: COLORS.blue, fontWeight: '800' }}>SIGN OUT</Text></Pressable></View>
      <Text style={styles.sectionHeading}>Booking overview</Text><Text style={styles.sectionDescription}>Room availability and customer reservations.</Text>
      <Pressable onPress={() => loadAdmin()} style={styles.primaryButton}><Text style={styles.primaryButtonText}>{adminLoading ? 'LOADING…' : 'REFRESH DATA'}</Text></Pressable>
      {authError ? <View style={styles.errorBox}><Text style={styles.errorText}>{authError}</Text></View> : null}
      {adminData?.rooms?.map(room => <View key={room.roomType} style={styles.detailsCard}><Text style={styles.roomName}>{room.roomType}</Text><Text style={styles.summaryText}>Available: {room.available} · Booked: {room.booked} · Total: {room.total}</Text><Text style={styles.perNight}>${room.nightlyRate} / night</Text></View>)}
      <Text style={styles.sectionHeading}>Room status</Text>
      {adminRooms.map(room => <View key={room.roomCode} style={styles.detailsCard}><Text style={styles.roomName}>{room.roomCode} · {room.roomType}</Text><Text style={[styles.summaryText, { color: room.status === 'BOOKED' ? COLORS.red : COLORS.green }]}>{room.status === 'BOOKED' ? 'BOOKED' : 'AVAILABLE'}</Text>{room.booking ? <Text style={styles.summaryText}>{room.booking.name} · {room.booking.bookingCode}</Text> : null}</View>)}
      <Text style={styles.sectionHeading}>Customer reservations</Text>
      {adminData?.reservations?.map(item => <View key={item.id} style={styles.detailsCard}><Text style={styles.roomName}>{item.bookingCode} · {item.name}</Text><Text style={styles.summaryText}>{item.email} · {item.phone}</Text><Text style={styles.summaryText}>{item.roomType} · {item.roomCount} room(s)</Text><Text style={styles.summaryText}>{item.checkIn} → {item.checkOut}</Text><Text style={styles.totalText}>${item.totalPrice} USD</Text></View>)}
    </View></ScrollView></SafeAreaView>
  );

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView style={styles.safeArea} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView ref={scrollRef} contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
          <View style={styles.content}>
            <View style={styles.navbar}>
              <View>
                <Text style={styles.brand}>AURELIA</Text>
                <Text style={styles.brandSub}>HOTEL · HA LONG</Text>
              </View>
              <Pressable onPress={() => authUser ? (authUser.role === 'ADMIN' ? loadAdmin() : setAuthError(`Signed in as ${authUser.name}`)) : setAuthScreen(true)} style={styles.secureTag}><Text style={styles.secureTagText}>{authUser ? authUser.name.toUpperCase() : 'SIGN IN / REGISTER'}</Text></Pressable>
            </View>

            <ImageBackground source={require('./assets/hero.jpg')} resizeMode="cover" imageStyle={styles.heroImage} style={styles.hero}>
              <View style={styles.heroOverlay} />
              <View style={styles.heroContent}>
                <View style={styles.heroPill}><Text style={styles.heroPillText}>AURELIA HOTEL · HA LONG BAY</Text></View>
                <Text style={styles.heroTitle}>Find a stay worth remembering.</Text>
                <Text style={styles.heroDescription}>Discover your place to unwind. Choose your dates and find the room that feels right.</Text>
              </View>
            </ImageBackground>

            <View style={styles.bookingSearchCard}>
              <View style={styles.searchCardHeading}>
                <View style={styles.searchIconCircle}><Text style={styles.searchIcon}>⌕</Text></View>
                <View style={styles.searchHeadingCopy}>
                  <Text style={styles.searchTitle}>Find your stay</Text>
                  <Text style={styles.searchSubtitle}>Your Ha Long escape starts here.</Text>
                </View>
              </View>

              <View style={styles.destinationField}>
                <Text style={styles.inputIcon}>⌖</Text>
                <View style={styles.destinationCopy}>
                  <Text style={styles.dateFieldLabel}>DESTINATION</Text>
                  <Text style={styles.destinationValue}>Aurelia Hotel, Ha Long</Text>
                </View>
                <Text style={styles.destinationHint}>Vietnam</Text>
              </View>

              <View style={styles.dateRow}>
                <DateField label="CHECK-IN" value={form.checkIn} onPress={() => openCalendar('checkIn')} highlighted={activeCalendar === 'checkIn'} />
                <View style={styles.dateDivider} />
                <DateField label="CHECK-OUT" value={form.checkOut} onPress={() => openCalendar('checkOut')} highlighted={activeCalendar === 'checkOut'} />
              </View>

              {activeCalendar ? (
                <DateCalendar
                  type={activeCalendar}
                  selectedDate={activeCalendar === 'checkIn' ? form.checkIn : form.checkOut}
                  minimumDate={activeCalendar === 'checkIn' ? getLocalDateString() : addDays(form.checkIn, 1)}
                  month={calendarMonth}
                  onMonthChange={setCalendarMonth}
                  onSelect={selectDate}
                  onClose={() => setActiveCalendar(null)}
                />
              ) : null}

              <View style={styles.guestHeadingRow}>
                <Text style={styles.dateFieldLabel}>GUESTS AND ROOMS</Text>
                <Text style={styles.guestSummary}>{form.adults + form.children} guests · {form.roomCount} room(s)</Text>
              </View>
              <View style={styles.guestRow}>
                <View style={styles.guestColumn}><Counter label="Adults" value={form.adults} min={1} max={20} onChange={(value) => update('adults', value)} /></View>
                <View style={styles.guestColumn}><Counter label="Children" value={form.children} min={0} max={20} onChange={(value) => update('children', value)} /></View>
                <View style={styles.guestColumn}><Counter label="Rooms" value={form.roomCount} min={1} max={10} onChange={(value) => update('roomCount', value)} /></View>
              </View>

              {error ? <View style={styles.errorBox}><Text style={styles.errorText}>{error}</Text></View> : null}
              <Pressable onPress={handleSearch} style={styles.searchButton}>
                <Text style={styles.searchButtonText}>Find available rooms</Text>
                <Text style={styles.searchButtonArrow}>→</Text>
              </Pressable>
              <Text style={styles.searchFootnote}>Choose your dates first. You can review room details before confirming.</Text>
            </View>

            <View onLayout={(event) => setRoomsY(event.nativeEvent.layout.y)} style={styles.roomsSection}>
              <View style={styles.sectionHeaderRow}>
                <View style={styles.sectionHeaderCopy}>
                  <Text style={styles.sectionEyebrow}>A ROOM FOR EVERY KIND OF ESCAPE</Text>
                  <Text style={styles.sectionHeading}>Explore our rooms</Text>
                  <Text style={styles.sectionDescription}>{searchMessage || 'Thoughtfully designed spaces for a restful stay.'}</Text>
                </View>
                <View style={styles.roomCountBadge}><Text style={styles.roomCountText}>06 ROOMS</Text></View>
              </View>

              <View style={styles.roomList}>
                {ROOMS.map((room) => (
                  <RoomCard key={room.name} room={room} selected={form.roomType === room.name} onSelect={() => selectRoom(room.name)} />
                ))}
              </View>
            </View>

            <View onLayout={(event) => setDetailsY(event.nativeEvent.layout.y)} style={styles.detailsSection}>
              <View style={styles.detailsHeading}>
                <Text style={styles.sectionEyebrow}>ALMOST THERE</Text>
                <Text style={styles.sectionHeading}>Complete your booking</Text>
                <Text style={styles.sectionDescription}>Add your contact details and review your stay.</Text>
              </View>

              {reservation ? (
                <View style={styles.successCard}>
                  <View style={styles.successIcon}><Text style={styles.successIconText}>✓</Text></View>
                  <Text style={styles.successEyebrow}>RESERVATION SAVED</Text>
                  <Text style={styles.successTitle}>Thank you, {reservation.name}.</Text>
                  <Text style={styles.successDescription}>Your booking details have been saved. Keep your booking code for reference.</Text>
                  <View style={styles.bookingCodeBox}>
                    <Text style={styles.bookingCodeLabel}>YOUR BOOKING CODE</Text>
                    <Text selectable style={styles.bookingCode}>{reservation.bookingCode}</Text>
                  </View>
                  <Text style={styles.summaryText}>{reservation.roomType} · {reservation.nights} night(s) · {reservation.roomCount} room(s)</Text>
                  <Text style={styles.summaryText}>{reservation.checkIn} to {reservation.checkOut}</Text>
                  <Text style={styles.totalText}>Total: {formatMoney(reservation.totalPrice)}</Text>
                  <Pressable onPress={resetForm} style={styles.primaryButton}>
                    <Text style={styles.primaryButtonText}>MAKE ANOTHER RESERVATION</Text>
                  </Pressable>
                </View>
              ) : (
                <View style={styles.detailsCard}>
                  <View style={styles.bookingSummary}>
                    <View style={styles.summaryTopRow}>
                      <Text style={styles.summaryTitle}>Your selection</Text>
                      <Text style={styles.summaryEditHint}>Room and dates</Text>
                    </View>
                    <Text style={styles.summaryRoomName}>{selectedRoom.name}</Text>
                    <Text style={styles.summaryTextLeft}>{formatDate(form.checkIn)} – {formatDate(form.checkOut)}</Text>
                    <Text style={styles.summaryTextLeft}>{form.adults} adult(s), {form.children} child(ren) · {form.roomCount} room(s)</Text>
                    <View style={styles.summaryPriceRow}>
                      <View>
                        <Text style={styles.summaryPriceLabel}>ESTIMATED TOTAL</Text>
                        <Text style={styles.summaryPriceSub}>Taxes and fees may apply</Text>
                      </View>
                      <Text style={styles.summaryPrice}>{estimatedTotal === null ? '—' : formatMoney(estimatedTotal)}</Text>
                    </View>
                  </View>

                  <Text style={styles.formGroupTitle}>Your contact details</Text>
                  <Field label="FULL NAME" value={form.name} onChangeText={(value) => update('name', value)} placeholder="Your full name" autoCapitalize="words" autoComplete="name" />
                  <Field label="EMAIL ADDRESS" value={form.email} onChangeText={(value) => update('email', value)} placeholder="yourname@gmail.com" keyboardType="email-address" autoComplete="email" autoCapitalize="none" maxLength={160} />
                  <Text style={styles.helperText}>Only Gmail addresses ending in @gmail.com are accepted.</Text>
                  <Field label="PHONE NUMBER" value={form.phone} onChangeText={(value) => update('phone', value)} placeholder="0123456789" keyboardType="phone-pad" autoComplete="tel" maxLength={10} />
                  <Text style={styles.helperText}>Enter exactly 10 digits, starting with 0.</Text>
                  <Field label="SPECIAL REQUESTS (OPTIONAL)" value={form.message} onChangeText={(value) => update('message', value)} placeholder="Let us know if you have any requests..." multiline />
                  {error ? <View style={styles.errorBox}><Text style={styles.errorText}>{error}</Text></View> : null}
                  <Pressable onPress={submitReservation} disabled={isSubmitting} style={[styles.primaryButton, isSubmitting && styles.buttonDisabled]}>
                    {isSubmitting ? <ActivityIndicator color="#ffffff" /> : <Text style={styles.primaryButtonText}>CONFIRM RESERVATION  →</Text>}
                  </Pressable>
                  <Text style={styles.formFootnote}>Your reservation is saved only after the booking server confirms it and returns a booking code.</Text>
                </View>
              )}
            </View>

            <View style={styles.footer}>
              <Text style={styles.footerBrand}>AURELIA</Text>
              <Text style={styles.footerText}>A memorable stay begins with a thoughtful welcome.</Text>
              <Text style={styles.footerText}>Ha Long, Quang Ninh · Vietnam</Text>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: COLORS.canvas },
  page: { alignItems: 'center', paddingBottom: 0, backgroundColor: COLORS.canvas },
  content: { width: '100%', maxWidth: 1180, paddingHorizontal: 18 },
  navbar: { minHeight: 74, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  brand: { color: COLORS.navy, fontSize: 25, letterSpacing: 5, fontWeight: '800' },
  brandSub: { color: '#9B7B45', fontSize: 9, letterSpacing: 3, marginTop: 3, fontWeight: '700' },
  secureTag: { backgroundColor: '#E8F1FC', paddingHorizontal: 11, paddingVertical: 8, borderRadius: 30 },
  secureTagText: { color: COLORS.blueDark, fontSize: 9, letterSpacing: 0.8, fontWeight: '800' },
  hero: { minHeight: Platform.OS === 'web' ? 270 : 255, justifyContent: 'center', overflow: 'hidden', borderRadius: 18, backgroundColor: COLORS.navy },
  heroImage: { borderRadius: 18 },
  heroOverlay: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(4, 27, 53, 0.66)' },
  heroContent: { paddingHorizontal: 25, paddingVertical: 34, maxWidth: 720 },
  heroPill: { alignSelf: 'flex-start', borderWidth: 1, borderColor: 'rgba(255,255,255,0.42)', borderRadius: 30, paddingHorizontal: 12, paddingVertical: 7, marginBottom: 14 },
  heroPillText: { color: '#F6DDAE', fontSize: 9, letterSpacing: 1.5, fontWeight: '800' },
  heroTitle: { color: '#FFFFFF', fontSize: Platform.OS === 'web' ? 42 : 32, lineHeight: Platform.OS === 'web' ? 49 : 39, fontWeight: '800', maxWidth: 570 },
  heroDescription: { color: '#E2ECF6', fontSize: 14, lineHeight: 22, marginTop: 10, maxWidth: 480 },
  bookingSearchCard: { backgroundColor: COLORS.white, borderRadius: 16, padding: Platform.OS === 'web' ? 26 : 16, marginTop: -20, borderWidth: 1, borderColor: '#E2EAF2', shadowColor: '#183B5B', shadowOpacity: 0.12, shadowRadius: 18, shadowOffset: { width: 0, height: 8 }, elevation: 5 },
  searchCardHeading: { flexDirection: 'row', alignItems: 'center', marginBottom: 20, gap: 12 },
  searchIconCircle: { width: 44, height: 44, borderRadius: 13, backgroundColor: COLORS.paleBlue, alignItems: 'center', justifyContent: 'center' },
  searchIcon: { color: COLORS.blue, fontSize: 28, lineHeight: 30 },
  searchHeadingCopy: { flex: 1 },
  searchTitle: { color: COLORS.ink, fontSize: 21, fontWeight: '800' },
  searchSubtitle: { color: COLORS.muted, fontSize: 12, marginTop: 3 },
  destinationField: { minHeight: 62, borderWidth: 1, borderColor: COLORS.line, borderRadius: 10, paddingHorizontal: 13, flexDirection: 'row', alignItems: 'center', marginBottom: 11, backgroundColor: '#FBFCFE' },
  inputIcon: { color: COLORS.blue, fontSize: 24, width: 32 },
  destinationCopy: { flex: 1 },
  destinationValue: { color: COLORS.ink, fontSize: 14, fontWeight: '700', marginTop: 4 },
  destinationHint: { color: COLORS.muted, fontSize: 11 },
  dateRow: { flexDirection: 'row', gap: 10 },
  dateField: { flex: 1, minWidth: 0, borderWidth: 1, borderColor: COLORS.line, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 12, minHeight: 88, backgroundColor: '#FFFFFF' },
  dateFieldActive: { borderColor: COLORS.blue, backgroundColor: '#F3F8FF' },
  dateFieldLabel: { color: '#64788D', fontSize: 9, letterSpacing: 1, fontWeight: '800' },
  dateValueRow: { flexDirection: 'row', alignItems: 'center', marginTop: 8, gap: 7 },
  calendarIcon: { color: COLORS.blue, fontSize: 17 },
  dateValue: { color: COLORS.ink, fontSize: 13, fontWeight: '800', flexShrink: 1 },
  dateSubValue: { color: COLORS.muted, fontSize: 10, marginTop: 5 },
  dateDivider: { width: 1, backgroundColor: '#E4EAF1', marginVertical: 10 },
  calendarCard: { borderWidth: 1, borderColor: '#C9D8E9', borderRadius: 12, padding: 13, marginTop: 11, backgroundColor: '#FFFFFF' },
  calendarHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  calendarTitle: { color: COLORS.ink, fontSize: 14, fontWeight: '800' },
  calendarHint: { color: COLORS.muted, fontSize: 10, marginTop: 3 },
  calendarClose: { width: 30, height: 30, borderRadius: 15, backgroundColor: '#EEF3F8', alignItems: 'center', justifyContent: 'center' },
  calendarCloseText: { color: COLORS.ink, fontSize: 22, lineHeight: 25 },
  monthRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 12, marginBottom: 10 },
  monthArrow: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center', backgroundColor: '#EEF4FB', borderRadius: 9 },
  monthArrowDisabled: { opacity: 0.3 },
  monthArrowText: { color: COLORS.blueDark, fontSize: 25, lineHeight: 28 },
  monthLabel: { color: COLORS.ink, fontSize: 14, fontWeight: '800' },
  calendarWeekdays: { flexDirection: 'row' },
  weekday: { width: '14.2857%', textAlign: 'center', color: '#8291A1', fontSize: 10, fontWeight: '800', paddingVertical: 7 },
  calendarGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  calendarDayEmpty: { width: '14.2857%', aspectRatio: 1 },
  calendarDay: { width: '14.2857%', aspectRatio: 1, alignItems: 'center', justifyContent: 'center', borderRadius: 999 },
  calendarDaySelected: { backgroundColor: COLORS.blue },
  calendarDayDisabled: { opacity: 0.32 },
  calendarDayText: { color: COLORS.ink, fontSize: 13, fontWeight: '600' },
  calendarDayTextSelected: { color: '#FFFFFF', fontWeight: '800' },
  calendarDayTextDisabled: { color: '#A6B0BA', textDecorationLine: 'line-through' },
  calendarFooter: { color: COLORS.muted, fontSize: 10, textAlign: 'center', marginTop: 8 },
  guestHeadingRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 18, marginBottom: 9 },
  guestSummary: { color: COLORS.muted, fontSize: 10 },
  guestRow: { flexDirection: 'row', gap: 8 },
  guestColumn: { flex: 1, minWidth: 0 },
  counterCard: { borderWidth: 1, borderColor: COLORS.line, borderRadius: 10, padding: 9, backgroundColor: '#FBFCFE' },
  counterCardCompact: { padding: 7 },
  counterLabel: { color: '#687B8F', fontSize: 10, fontWeight: '700', marginBottom: 8 },
  counterControls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  counterButton: { width: 28, height: 28, borderRadius: 8, backgroundColor: '#EAF2FC', alignItems: 'center', justifyContent: 'center' },
  counterButtonDisabled: { opacity: 0.35 },
  counterButtonText: { color: COLORS.blueDark, fontSize: 18, lineHeight: 22, fontWeight: '700' },
  counterValue: { color: COLORS.ink, fontSize: 14, fontWeight: '800' },
  searchButton: { minHeight: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12, backgroundColor: COLORS.blue, borderRadius: 10, marginTop: 17, paddingHorizontal: 18 },
  searchButtonText: { color: '#FFFFFF', fontSize: 15, fontWeight: '800' },
  searchButtonArrow: { color: '#FFFFFF', fontSize: 20, fontWeight: '700' },
  searchFootnote: { color: '#8391A0', fontSize: 10, lineHeight: 15, textAlign: 'center', marginTop: 10 },
  errorBox: { padding: 12, borderRadius: 9, backgroundColor: '#FFF2F0', borderWidth: 1, borderColor: '#F2C8C2', marginTop: 12 },
  errorText: { color: COLORS.red, fontSize: 12, lineHeight: 18 },
  roomsSection: { paddingTop: 38, paddingBottom: 30 },
  sectionHeaderRow: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', marginBottom: 17, gap: 12 },
  sectionHeaderCopy: { flex: 1 },
  sectionEyebrow: { color: COLORS.blue, fontSize: 9, letterSpacing: 1.4, fontWeight: '800' },
  sectionHeading: { color: COLORS.ink, fontSize: 25, lineHeight: 31, marginTop: 7, fontWeight: '800' },
  sectionDescription: { color: COLORS.muted, fontSize: 12, lineHeight: 19, marginTop: 5 },
  roomCountBadge: { backgroundColor: '#E8F1FC', paddingHorizontal: 10, paddingVertical: 7, borderRadius: 20 },
  roomCountText: { color: COLORS.blueDark, fontSize: 9, fontWeight: '800', letterSpacing: 0.7 },
  roomList: { flexDirection: Platform.OS === 'web' ? 'row' : 'column', flexWrap: 'wrap', justifyContent: 'space-between', gap: 14 },
  roomCard: { width: Platform.OS === 'web' ? '48.5%' : '100%', flexDirection: Platform.OS === 'web' ? 'row' : 'column', backgroundColor: '#FFFFFF', borderRadius: 14, borderWidth: 1, borderColor: '#E0E7EF', overflow: 'hidden', shadowColor: '#1F3B58', shadowOpacity: 0.05, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 2 },
  roomCardSelected: { borderColor: COLORS.blue, borderWidth: 2 },
  roomImage: { width: Platform.OS === 'web' ? 145 : '100%', height: Platform.OS === 'web' ? '100%' : 175, minHeight: Platform.OS === 'web' ? 205 : undefined, backgroundColor: '#DFE6EE' },
  roomCardBody: { flex: 1, padding: 14, minWidth: 0 },
  roomBadge: { alignSelf: 'flex-start', backgroundColor: '#EEF5FF', paddingHorizontal: 8, paddingVertical: 5, borderRadius: 20, marginBottom: 8 },
  roomBadgeText: { color: COLORS.blueDark, fontSize: 9, fontWeight: '800' },
  roomName: { color: COLORS.ink, fontSize: 16, fontWeight: '800' },
  roomMeta: { color: COLORS.muted, fontSize: 10, marginTop: 5 },
  roomDescription: { color: '#718092', fontSize: 11, lineHeight: 17, marginTop: 9 },
  roomBottom: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginTop: 13 },
  roomPrice: { color: COLORS.ink, fontSize: 13, fontWeight: '800' },
  perNight: { color: '#8391A0', fontSize: 9, marginTop: 3 },
  selectRoomButton: { borderWidth: 1, borderColor: COLORS.blue, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 9 },
  selectRoomButtonSelected: { backgroundColor: COLORS.blue, borderColor: COLORS.blue },
  selectRoomText: { color: COLORS.blueDark, fontSize: 10, fontWeight: '800' },
  selectRoomTextSelected: { color: '#FFFFFF' },
  detailsSection: { paddingTop: 25, paddingBottom: 55, width: '100%', maxWidth: 820, alignSelf: 'center' },
  detailsHeading: { alignItems: 'center', marginBottom: 20 },
  detailsCard: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E0E7EF', borderRadius: 14, padding: Platform.OS === 'web' ? 25 : 16 },
  bookingSummary: { backgroundColor: '#F3F7FC', borderWidth: 1, borderColor: '#E1EAF5', padding: 15, borderRadius: 11, marginBottom: 15 },
  summaryTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  summaryTitle: { color: COLORS.ink, fontSize: 14, fontWeight: '800' },
  summaryEditHint: { color: COLORS.blue, fontSize: 10, fontWeight: '700' },
  summaryRoomName: { color: COLORS.ink, fontSize: 16, fontWeight: '800', marginTop: 12 },
  summaryTextLeft: { color: COLORS.muted, fontSize: 11, marginTop: 5 },
  summaryPriceRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderTopWidth: 1, borderTopColor: '#DDE7F1', paddingTop: 12, marginTop: 13, gap: 12 },
  summaryPriceLabel: { color: '#5B7188', fontSize: 9, letterSpacing: 0.8, fontWeight: '800' },
  summaryPriceSub: { color: '#8795A4', fontSize: 9, marginTop: 4 },
  summaryPrice: { color: COLORS.navy, fontSize: 16, fontWeight: '900', textAlign: 'right' },
  formGroupTitle: { color: COLORS.ink, fontSize: 15, fontWeight: '800', marginTop: 7, marginBottom: 15 },
  field: { marginBottom: 13 },
  label: { color: '#5E7184', fontSize: 9, letterSpacing: 0.8, fontWeight: '800', marginBottom: 7 },
  input: { minHeight: 48, width: '100%', borderWidth: 1, borderColor: COLORS.line, borderRadius: 9, paddingHorizontal: 13, paddingVertical: 11, fontSize: 13, color: COLORS.ink, backgroundColor: '#FFFFFF' },
  multilineInput: { minHeight: 88 },
  helperText: { color: '#8391A0', fontSize: 10, marginTop: 5 },
  primaryButton: { minHeight: 52, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.blue, paddingVertical: 15, paddingHorizontal: 18, marginTop: 8, borderRadius: 10 },
  primaryButtonText: { color: '#FFFFFF', fontSize: 12, letterSpacing: 0.5, fontWeight: '800', textAlign: 'center' },
  buttonDisabled: { opacity: 0.65 },
  formFootnote: { color: '#8795A4', fontSize: 10, textAlign: 'center', lineHeight: 16, marginTop: 12 },
  successCard: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#CFE8DC', padding: 24, alignItems: 'center', borderRadius: 14 },
  successIcon: { width: 50, height: 50, borderRadius: 25, backgroundColor: '#E3F5EC', alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  successIconText: { color: COLORS.green, fontSize: 26, fontWeight: '800' },
  successEyebrow: { color: COLORS.green, fontSize: 10, letterSpacing: 1.5, fontWeight: '800' },
  successTitle: { color: COLORS.ink, fontSize: 23, fontWeight: '800', textAlign: 'center', marginTop: 9 },
  successDescription: { color: COLORS.muted, fontSize: 12, lineHeight: 19, textAlign: 'center', marginTop: 8 },
  bookingCodeBox: { marginVertical: 17, padding: 17, backgroundColor: '#F2F7FD', width: '100%', alignItems: 'center', borderRadius: 10 },
  bookingCodeLabel: { color: '#5B7188', fontSize: 9, letterSpacing: 1.5, fontWeight: '800' },
  bookingCode: { color: COLORS.navy, fontSize: 23, letterSpacing: 2, fontWeight: '900', marginTop: 7 },
  summaryText: { color: COLORS.muted, fontSize: 12, marginTop: 5, textAlign: 'center' },
  totalText: { color: COLORS.ink, fontSize: 16, marginTop: 12, fontWeight: '900' },
  footer: { backgroundColor: COLORS.navy, paddingVertical: 32, paddingHorizontal: 20, alignItems: 'center', marginHorizontal: -18, marginTop: 12 },
  footerBrand: { color: '#E7C98F', fontSize: 22, letterSpacing: 5, fontWeight: '800' },
  footerText: { color: '#D9E5F0', fontSize: 11, marginTop: 8, textAlign: 'center' },
});
