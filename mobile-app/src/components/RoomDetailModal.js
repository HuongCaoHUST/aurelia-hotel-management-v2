import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Image,
  Modal,
  PanResponder,
  Pressable,
  ScrollView,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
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
  const { width } = useWindowDimensions();
  const [visible, setVisible] = useState(false);
  const [shownRoom, setShownRoom] = useState(room);
  const visibleRef = useRef(false);
  const progress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (room) {
      setShownRoom(room);
      if (!visibleRef.current) {
        visibleRef.current = true;
        setVisible(true);
        progress.stopAnimation();
        progress.setValue(0);
        Animated.timing(progress, {
          toValue: 1,
          duration: 320,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }).start();
      }
      return;
    }

    if (visibleRef.current) {
      Animated.timing(progress, {
        toValue: 0,
        duration: 260,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start(({ finished }) => {
        if (finished) {
          visibleRef.current = false;
          setVisible(false);
        }
      });
    }
  }, [room, progress]);

  const restore = useCallback(() => {
    Animated.timing(progress, {
      toValue: 1,
      duration: 240,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [progress]);

  const panResponder = useMemo(() => {
    const shouldStart = (_, gesture) =>
      visibleRef.current &&
      gesture.dx > 12 &&
      Math.abs(gesture.dx) > Math.abs(gesture.dy) * 1.4;

    return PanResponder.create({
      onMoveShouldSetPanResponder: shouldStart,
      onMoveShouldSetPanResponderCapture: shouldStart,
      onPanResponderGrant: () => progress.stopAnimation(),
      onPanResponderMove: (_, gesture) => {
        const next = Math.min(1, Math.max(0, 1 - gesture.dx / width));
        progress.setValue(next);
      },
      onPanResponderRelease: (_, gesture) => {
        const shouldClose = gesture.dx > width * 0.12 || gesture.vx > 0.25;
        if (shouldClose) {
          onClose();
        } else {
          restore();
        }
      },
      onPanResponderTerminate: restore,
      onPanResponderTerminationRequest: () => false,
      onShouldBlockNativeResponder: () => true,
    });
  }, [width, progress, onClose, restore]);

  const displayRoom = room || shownRoom;

  if (!displayRoom) {
    return null;
  }

  const translateX = progress.interpolate({ inputRange: [0, 1], outputRange: [width, 0] });

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <View style={styles.detailModalRoot}>
        <Animated.View
          style={[styles.detailRoot, styles.detailPage, { transform: [{ translateX }] }]}
          {...panResponder.panHandlers}
        >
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
        </Animated.View>
      </View>
    </Modal>
  );
}

export default RoomDetailModal;
