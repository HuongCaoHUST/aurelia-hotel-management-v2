import React from 'react';
import { Image, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { formatMoney } from '../utils/date';
import { styles } from '../styles';
import { PrimaryButton } from './ui';

function RoomDetailModal({ room, onClose, onAdd }) {
  if (!room) return null;
  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.modalBackdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <View style={styles.modalCard}>
          <Pressable onPress={onClose} style={styles.modalClose}>
            <Text style={styles.modalCloseText}>×</Text>
          </Pressable>
          <Image source={room.image} style={styles.modalImage} resizeMode="cover" />
          <View style={styles.modalBody}>
            <Text style={styles.roomTag}>{room.tag}</Text>
            <Text style={styles.modalTitle}>{room.name}</Text>
            <Text style={styles.modalDesc}>{room.longDesc}</Text>
            <Text style={styles.modalMeta}>{room.meta.join(' · ')}</Text>
            <View style={styles.perksRow}>
              {room.perks.map((perk) => (
                <View key={perk} style={styles.perkBadge}>
                  <Text style={styles.perkText}>{perk}</Text>
                </View>
              ))}
            </View>
            <Text style={styles.modalPrice}>
              {formatMoney(room.price)} <Text style={styles.modalPriceSmall}>/ night</Text>
            </Text>
            <PrimaryButton
              label="Add this room"
              onPress={() => {
                onAdd();
                onClose();
              }}
              style={styles.modalAddButton}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}


export default RoomDetailModal;
