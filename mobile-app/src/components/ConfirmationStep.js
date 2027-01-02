import React from 'react';
import { Text, View } from 'react-native';
import {
  adultsLabel,
  childrenLabel,
  formatDisplayDate,
  formatMoney,
  nightsLabel,
} from '../utils/date';
import { styles } from '../styles';
import { OutlineButton } from './ui';
import BookingQr from './BookingQr';

function ConfirmationStep({ guest, code, checkIn, checkOut, nights, adults, children, selectedRooms, total, onNew }) {
  const guestSummary = children > 0
    ? `${adultsLabel(adults)}, ${childrenLabel(children)}`
    : adultsLabel(adults);
  const roomSummary = selectedRooms.map((room) => `${room.qty} × ${room.name}`).join(', ');

  return (
    <View style={styles.confirmCard}>
      <View style={styles.confirmBadge}>
        <Text style={styles.confirmBadgeText}>✓ BOOKING SUCCESSFUL</Text>
      </View>
      <Text style={styles.confirmTitle}>Thank you for choosing Aurelia Hotel!</Text>
      <Text style={styles.confirmSubtitle}>
        Your booking request has been recorded. Detailed confirmation has been sent to your email.
      </Text>

      <View style={styles.codeBox}>
        <Text style={styles.codeLabel}>Your booking confirmation code</Text>
        <Text style={styles.codeValue}>{code}</Text>
      </View>

      <BookingQr booking={{ code, name: guest.name, checkIn, checkOut }} />

      <View style={styles.confirmGrid}>
        <View style={styles.confirmBlock}>
          <Text style={styles.confirmBlockTitle}>Guest information</Text>
          <Text style={styles.confirmLine}><Text style={styles.confirmLineLabel}>Full name: </Text>{guest.name || '—'}</Text>
          <Text style={styles.confirmLine}><Text style={styles.confirmLineLabel}>Contact: </Text>{guest.email || guest.phone ? `${guest.email || ''}${guest.email && guest.phone ? ' · ' : ''}${guest.phone || ''}` : '—'}</Text>
          <Text style={styles.confirmLine}><Text style={styles.confirmLineLabel}>Estimated arrival: </Text>{guest.arrival}</Text>
        </View>

        <View style={styles.confirmBlock}>
          <Text style={styles.confirmBlockTitle}>Stay information</Text>
          <Text style={styles.confirmLine}><Text style={styles.confirmLineLabel}>Dates: </Text>{formatDisplayDate(checkIn)} – {formatDisplayDate(checkOut)} ({nightsLabel(nights)})</Text>
          <Text style={styles.confirmLine}><Text style={styles.confirmLineLabel}>Room type: </Text>{roomSummary || '—'}</Text>
          <Text style={styles.confirmLine}><Text style={styles.confirmLineLabel}>Guests: </Text>{guestSummary}</Text>
          <Text style={styles.confirmLine}><Text style={styles.confirmLineLabel}>Total payment: </Text>{formatMoney(total)}</Text>
        </View>
      </View>

      <Text style={styles.footerContact}>
        Need to change your plans? Contact our 24/7 front desk: <Text style={styles.footerContactStrong}>0203448556</Text>
      </Text>
      <OutlineButton label="Book another room" onPress={onNew} />
    </View>
  );
}


export default ConfirmationStep;
