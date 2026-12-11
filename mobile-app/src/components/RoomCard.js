import React from 'react';
import { Image, Pressable, Text, View } from 'react-native';
import { formatMoney, guestsLabel, nightsLabel, roomsLabel } from '../utils/date';
import { styles } from '../styles';
import { Counter } from './ui';

function RoomCard({ room, qty, nights, guests, onChange, onDetails }) {
  const selected = qty > 0;
  const needed = Math.ceil(guests / room.capacity);
  const showCapacityHint = guests > room.capacity;

  return (
    <View style={[styles.roomCard, selected && styles.roomCardSelected]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`View details for ${room.name}`}
        onPress={onDetails}
        style={styles.roomMedia}
      >
        <Image source={room.image} style={styles.roomImage} resizeMode="cover" />
      </Pressable>

      <View style={styles.roomContent}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`View details for ${room.name}`}
          onPress={onDetails}
        >
          <Text style={styles.roomTag}>{room.tag}</Text>
          <Text style={styles.roomName}>{room.name}</Text>
          <Text style={styles.roomDesc}>{room.desc}</Text>
          <Text style={styles.roomMeta}>{room.meta.join(' · ')}</Text>

          <View style={styles.perksRow}>
            {room.perks.map((perk) => (
              <View key={perk} style={styles.perkBadge}>
                <Text style={styles.perkText}>{perk}</Text>
              </View>
            ))}
          </View>
        </Pressable>

        {showCapacityHint ? (
          <Text style={styles.capacityHint}>
            Each room fits up to {room.capacity} guests — your group of {guestsLabel(guests)} needs at
            least {roomsLabel(needed)} of this type (or a mix of room types).
          </Text>
        ) : null}

        <Pressable onPress={onDetails}>
          <Text style={styles.roomDetailLink}>View room details</Text>
        </Pressable>

        <View style={styles.roomFooter}>
          <View style={styles.roomPriceBlock}>
            <Text style={styles.stayLabel}>Total for {nightsLabel(nights)}</Text>
            <Text style={styles.roomPrice}>{formatMoney(room.price * nights)}</Text>
            <Text style={styles.nightRate}>{formatMoney(room.price)} / night</Text>
          </View>
          <View style={styles.qtyBlock}>
            <Text style={styles.qtyLabel}>Select quantity</Text>
            <Counter value={qty} min={0} max={room.stock} onChange={onChange} compact />
          </View>
        </View>
      </View>
    </View>
  );
}


export default RoomCard;
