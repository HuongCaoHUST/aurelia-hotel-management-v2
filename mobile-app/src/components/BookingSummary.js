import React from 'react';
import { Pressable, Text, View } from 'react-native';
import {
  adultsLabel,
  childrenLabel,
  formatDisplayDate,
  formatMoney,
  guestsLabel,
  nightsLabel,
  roomsLabel,
} from '../utils/date';
import { styles } from '../styles';
import { PrimaryButton } from './ui';

function SummaryRow({ label, value }) {
  return (
    <View style={styles.summaryRow}>
      <Text style={styles.summaryRowLabel}>{label}</Text>
      <Text style={styles.summaryRowValue}>{value}</Text>
    </View>
  );
}

function BookingSummary({
  checkIn,
  checkOut,
  nights,
  adults,
  children,
  selectedRooms,
  totalRooms,
  totalCapacity,
  total,
  error,
  onContinue,
  onClose,
  style,
}) {
  const guests = adults + children;
  const guestSummary = children > 0
    ? `${adultsLabel(adults)}, ${childrenLabel(children)}`
    : adultsLabel(adults);

  return (
    <View style={[styles.summaryCard, style]}>
      <View style={styles.summaryHeader}>
        <Text style={styles.summaryTitle}>Your booking details</Text>
        {onClose ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close booking details"
            onPress={onClose}
            style={styles.summaryClose}
          >
            <Text style={styles.summaryCloseText}>×</Text>
          </Pressable>
        ) : null}
      </View>

      <View style={styles.summaryDates}>
        <View style={styles.summaryDateBox}>
          <Text style={styles.summaryDateLabel}>Check-in</Text>
          <Text style={styles.summaryDateValue}>{formatDisplayDate(checkIn)}</Text>
          <Text style={styles.summaryDateHint}>From 14:00</Text>
        </View>
        <View style={styles.summaryDateBox}>
          <Text style={styles.summaryDateLabel}>Check-out</Text>
          <Text style={styles.summaryDateValue}>{formatDisplayDate(checkOut)}</Text>
          <Text style={styles.summaryDateHint}>Before 12:00</Text>
        </View>
      </View>

      <SummaryRow label="Total stay" value={nightsLabel(nights)} />
      <SummaryRow label="Guests" value={guestSummary} />
      <SummaryRow label="Rooms selected" value={roomsLabel(totalRooms)} />

      <View style={styles.divider} />

      <View style={styles.selectedHeader}>
        <Text style={styles.selectedHeaderText}>Selected rooms</Text>
      </View>
      {selectedRooms.length === 0 ? (
        <Text style={styles.emptyRooms}>Please select at least 1 room from the list above.</Text>
      ) : (
        selectedRooms.map((room) => (
          <View key={room.id} style={styles.selectedRow}>
            <Text style={styles.selectedName}>{room.qty} × {room.name}</Text>
            <Text style={styles.selectedPrice}>{formatMoney(room.qty * room.price * nights)}</Text>
          </View>
        ))
      )}

      <View style={styles.totalRow}>
        <Text style={styles.totalLabel}>Total</Text>
        <Text style={styles.totalValue}>{formatMoney(total)}</Text>
      </View>
      <Text style={styles.summaryNote}>
        Includes VAT and service charges. Pay directly at the hotel upon check-in.
      </Text>

      {totalRooms > 0 && totalCapacity < guests ? (
        <View style={styles.warningBox}>
          <Text style={styles.warningText}>
            The selected rooms fit {guestsLabel(totalCapacity)}, {guestsLabel(guests - totalCapacity)} short
            of your group. Please add more rooms.
          </Text>
        </View>
      ) : null}

      {error ? <Text style={styles.errorText}>{error}</Text> : null}

      <PrimaryButton
        label="Continue"
        onPress={onContinue}
        disabled={totalRooms === 0 || totalCapacity < guests}
      />
    </View>
  );
}


export default BookingSummary;
