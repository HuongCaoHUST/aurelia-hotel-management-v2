import React from 'react';
import { ScrollView, useWindowDimensions } from 'react-native';
import BottomSheet from './BottomSheet';
import BookingSummary from './BookingSummary';
import { styles } from '../styles';

function BookingSummarySheet({ open, onClose, ...summaryProps }) {
  const { height } = useWindowDimensions();

  return (
    <BottomSheet open={open} onClose={onClose}>
      <ScrollView
        style={{ maxHeight: Math.min(560, height * 0.72) }}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.bookingSummarySheetContent}
      >
        <BookingSummary {...summaryProps} onClose={onClose} style={styles.bookingSummaryEmbedded} />
      </ScrollView>
    </BottomSheet>
  );
}

export default BookingSummarySheet;
