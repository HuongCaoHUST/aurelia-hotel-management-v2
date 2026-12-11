import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { styles } from '../styles';
import { Counter } from './ui';

function OccupancyPanel({ adults, children, rooms, setAdults, setChildren, setRooms, onDone, style }) {
  return (
    <View style={[styles.occupancyPanel, style]}>
      <View style={styles.occupancyRow}>
        <View style={styles.occupancyLabel}>
          <Text style={styles.occupancyTitle}>Adults</Text>
          <Text style={styles.occupancyHint}>Ages 18 and above</Text>
        </View>
        <Counter value={adults} min={1} max={20} onChange={setAdults} compact large />
      </View>
      <View style={styles.occupancyRow}>
        <View style={styles.occupancyLabel}>
          <Text style={styles.occupancyTitle}>Children</Text>
          <Text style={styles.occupancyHint}>Ages 0 – 17</Text>
        </View>
        <Counter value={children} min={0} max={10} onChange={setChildren} compact large />
      </View>
      <View style={[styles.occupancyRow, styles.occupancyRowLast]}>
        <View style={styles.occupancyLabel}>
          <Text style={styles.occupancyTitle}>Rooms</Text>
          <Text style={styles.occupancyHint}>Number of rooms</Text>
        </View>
        <Counter value={rooms} min={1} max={10} onChange={setRooms} compact large />
      </View>
      <Pressable onPress={onDone} style={styles.doneButton}>
        <Text style={styles.doneButtonText}>Done</Text>
      </Pressable>
    </View>
  );
}


export default OccupancyPanel;
