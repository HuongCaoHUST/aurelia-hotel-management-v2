import React from 'react';
import BottomSheet from './BottomSheet';
import Calendar from './Calendar';
import { styles } from '../styles';

function CalendarSheet({ open, onClose, ...calendarProps }) {
  return (
    <BottomSheet open={open} onClose={onClose}>
      <Calendar {...calendarProps} onClose={onClose} style={styles.calendarEmbedded} />
    </BottomSheet>
  );
}

export default CalendarSheet;
