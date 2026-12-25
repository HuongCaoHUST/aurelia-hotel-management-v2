import React from 'react';
import { Pressable, Text, View } from 'react-native';
import BottomSheet from './BottomSheet';
import OccupancyPanel from './OccupancyPanel';
import { styles } from '../styles';

function OccupancySheet({ open, onClose, ...panelProps }) {
  return (
    <BottomSheet open={open} onClose={onClose}>
      <View style={styles.calendarTopRow}>
        <Text style={styles.calendarTitle}>Guests & Rooms</Text>
        <Pressable onPress={onClose} style={styles.calendarClose}>
          <Text style={styles.calendarCloseText}>×</Text>
        </Pressable>
      </View>
      <OccupancyPanel {...panelProps} onDone={onClose} style={styles.occupancyPanelEmbedded} />
    </BottomSheet>
  );
}

export default OccupancySheet;
