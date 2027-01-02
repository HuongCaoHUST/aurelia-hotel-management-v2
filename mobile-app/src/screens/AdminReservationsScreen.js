import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AdminHeader from '../components/AdminHeader';
import { cancelReservation, confirmReservation, fetchReservations } from '../api/admin';
import { reservationStatusMeta } from '../utils/reservationStatus';
import { formatDisplayDate, formatMoney } from '../utils/date';
import { COLORS } from '../theme';
import { styles } from '../styles';

const STATUS_FILTERS = [
  { key: '', label: 'All' },
  { key: 'PENDING', label: 'Pending' },
  { key: 'CONFIRMED', label: 'Confirmed' },
  { key: 'CHECKED_IN', label: 'Checked in' },
];

function AdminReservationsScreen({ session, onLogout }) {
  const insets = useSafeAreaInsets();
  const headerHeight = 56 + insets.top;

  const [reservations, setReservations] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [actioningId, setActioningId] = useState(null);

  const user = session?.user || {};
  const canManage = (user.permissions || []).includes('RESERVATION_MANAGE');

  const load = useCallback(async (asRefresh = false) => {
    if (asRefresh) setRefreshing(true);
    else setLoading(true);
    setError('');
    try {
      setReservations((await fetchReservations(statusFilter ? { status: statusFilter } : {})) || []);
    } catch (err) {
      setError(err.message || 'Unable to load reservations.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    load();
  }, [load]);

  async function handleAction(id, action) {
    setActioningId(id);
    setError('');
    try {
      if (action === 'confirm') await confirmReservation(id);
      else await cancelReservation(id);
      await load();
    } catch (err) {
      setError(err.message || 'Action failed.');
    } finally {
      setActioningId(null);
    }
  }

  return (
    <ScrollView
      contentContainerStyle={[styles.adminPage, { paddingTop: headerHeight + 28 }]}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(true)} />}
    >
      <AdminHeader session={session} onLogout={onLogout} />

      <Text style={styles.sectionTitle}>Reservations</Text>

      <View style={styles.filterRow}>
        {STATUS_FILTERS.map((filter) => (
          <Pressable
            key={filter.key}
            onPress={() => setStatusFilter(filter.key)}
            style={[styles.filterChip, statusFilter === filter.key && styles.filterChipActive]}
          >
            <Text style={[styles.filterChipText, statusFilter === filter.key && styles.filterChipTextActive]}>
              {filter.label}
            </Text>
          </Pressable>
        ))}
      </View>

      {error ? <Text style={styles.errorText}>{error}</Text> : null}

      {loading ? (
        <Text style={styles.adminLoading}>Loading reservations…</Text>
      ) : reservations.length === 0 ? (
        <View style={styles.adminEmpty}>
          <Ionicons name="calendar-outline" size={30} color={COLORS.muted} />
          <Text style={styles.adminEmptyText}>No reservations found.</Text>
        </View>
      ) : (
        reservations.map((reservation) => {
          const meta = reservationStatusMeta(reservation.status);
          return (
            <View key={reservation.id} style={styles.reservationCard}>
              <View style={styles.reservationHeader}>
                <Text style={styles.reservationCode}>{reservation.reservationCode}</Text>
                <View style={[styles.statusBadge, { backgroundColor: meta.bg }]}>
                  <Text style={[styles.statusBadgeText, { color: meta.fg }]}>{meta.label}</Text>
                </View>
              </View>

              <Text style={styles.reservationGuest}>{reservation.guestName || 'Guest'}</Text>
              <Text style={styles.reservationMeta}>
                {formatDisplayDate(reservation.checkInDate)} – {formatDisplayDate(reservation.checkOutDate)}
              </Text>
              <Text style={styles.reservationTotal}>{formatMoney(reservation.totalAmount)}</Text>

              {canManage && reservation.status === 'PENDING' ? (
                <View style={styles.reservationActions}>
                  <Pressable
                    disabled={actioningId === reservation.id}
                    onPress={() => handleAction(reservation.id, 'cancel')}
                    style={[styles.actionButton, styles.actionButtonDanger, actioningId === reservation.id && styles.actionButtonDisabled]}
                  >
                    <Text style={styles.actionButtonDangerText}>Cancel</Text>
                  </Pressable>
                  <Pressable
                    disabled={actioningId === reservation.id}
                    onPress={() => handleAction(reservation.id, 'confirm')}
                    style={[styles.actionButton, styles.actionButtonPrimary, actioningId === reservation.id && styles.actionButtonDisabled]}
                  >
                    <Text style={styles.actionButtonPrimaryText}>Confirm</Text>
                  </Pressable>
                </View>
              ) : null}
            </View>
          );
        })
      )}
    </ScrollView>
  );
}

export default AdminReservationsScreen;
