import React, { useEffect, useState } from 'react';
import { Image, Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { formatMoney } from '../utils/date';
import { COLORS } from '../theme';
import { styles } from '../styles';
import { PrimaryButton } from './ui';

const FACT_ICONS = ['people-outline', 'bed-outline', 'expand-outline'];
const ROOM_FACILITIES = [
  'Free Wi-Fi',
  'Air conditioning',
  'Flat-screen TV',
  'Private bathroom',
  'Minibar',
  'Room service',
];

function RoomDetailModal({ room, onClose, onAdd }) {
  const insets = useSafeAreaInsets();
  const [shownRoom, setShownRoom] = useState(room);

  useEffect(() => {
    if (room) {
      setShownRoom(room);
    }
  }, [room]);

  const displayRoom = room || shownRoom;

  if (!displayRoom) {
    return null;
  }

  return (
    <Modal
      visible={Boolean(room)}
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={onClose}
    >
      <View style={styles.detailRoot}>
        <ScrollView
          style={styles.detailScroll}
          contentContainerStyle={styles.detailContent}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.detailHero}>
            <Image source={displayRoom.image} style={styles.detailHeroImage} resizeMode="cover" />
            <LinearGradient
              colors={['rgba(20, 18, 16, 0.5)', 'rgba(20, 18, 16, 0)']}
              style={[styles.detailHeroFade, { height: insets.top + 80 }]}
              pointerEvents="none"
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Go back"
              onPress={onClose}
              style={[styles.detailBack, { top: insets.top + 8 }]}
            >
              <Ionicons name="chevron-back" size={22} color={COLORS.white} />
            </Pressable>
          </View>

          <View style={styles.detailBody}>
            <Text style={styles.roomTag}>{displayRoom.tag}</Text>
            <Text style={styles.detailTitle}>{displayRoom.name}</Text>
            <Text style={styles.detailDesc}>{displayRoom.longDesc}</Text>

            <View style={styles.detailFactsCard}>
              {displayRoom.meta.map((fact, index) => (
                <View key={fact} style={styles.modalFactRow}>
                  <Ionicons
                    name={FACT_ICONS[index] || 'checkmark-outline'}
                    size={18}
                    color={COLORS.primaryDark}
                  />
                  <Text style={styles.modalFactText}>{fact}</Text>
                </View>
              ))}
            </View>

            <View style={styles.perksRow}>
              {displayRoom.perks.map((perk) => (
                <View key={perk} style={styles.perkBadge}>
                  <Text style={styles.perkText}>{perk}</Text>
                </View>
              ))}
            </View>

            <Text style={styles.modalSectionTitle}>Room facilities</Text>
            <View style={styles.detailFacilityGrid}>
              {ROOM_FACILITIES.map((facility) => (
                <View key={facility} style={styles.detailFacilityItem}>
                  <Ionicons name="checkmark-circle" size={16} color={COLORS.primary} />
                  <Text style={styles.modalAmenityText}>{facility}</Text>
                </View>
              ))}
            </View>
          </View>
        </ScrollView>

        <View style={[styles.detailFooter, { paddingBottom: insets.bottom + 12 }]}>
          <View style={styles.modalFooterPriceBlock}>
            <Text style={styles.modalFooterPrice}>{formatMoney(displayRoom.price)}</Text>
            <Text style={styles.modalFooterNote}>per night</Text>
          </View>
          <PrimaryButton
            label="Add this room"
            onPress={() => {
              onAdd();
              onClose();
            }}
            style={styles.modalFooterButton}
          />
        </View>
      </View>
    </Modal>
  );
}

export default RoomDetailModal;
