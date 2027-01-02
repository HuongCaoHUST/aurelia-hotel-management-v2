import React from 'react';
import { Text, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import { styles } from '../styles';
import { buildTicketData } from '../utils/ticket';

function BookingQr({ booking, size = 168, caption = 'Scan at reception for express check-in' }) {
  return (
    <View style={styles.qrWrap}>
      <View style={styles.qrBox}>
        <QRCode
          value={buildTicketData(booking)}
          size={size}
          color="#252321"
          backgroundColor="#FFFFFF"
          ecl="M"
        />
      </View>
      <Text style={styles.qrCaption}>{caption}</Text>
    </View>
  );
}

export default BookingQr;
