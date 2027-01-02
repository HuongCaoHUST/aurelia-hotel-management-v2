import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AdminHeader from '../components/AdminHeader';
import { fetchDashboard } from '../api/admin';
import { reservationStatusMeta } from '../utils/reservationStatus';
import { formatMoney } from '../utils/date';
import { COLORS, withAlpha } from '../theme';
import { styles } from '../styles';

const TONES = {
  wine: '#A7625D',
  emerald: '#4F7D72',
  navy: '#3E6B96',
  copper: '#B97D66',
  teal: '#4F7D72',
  blue: '#3E6B96',
  rose: '#A7625D',
  gold: '#C79A3B',
};

const ACTIVITY_ICONS = {
  teal: 'checkmark-circle',
  blue: 'person',
  rose: 'alert-circle',
  gold: 'notifications',
};

function formatActivityTime(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function StatCard({ label, value, detail, icon, tone }) {
  return (
    <View style={styles.statCard}>
      <View style={[styles.statIcon, { backgroundColor: withAlpha(tone, 0.14) }]}>
        <Ionicons name={icon} size={18} color={tone} />
      </View>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statDetail}>{detail}</Text>
    </View>
  );
}

function AdminDashboardScreen({ session, onLogout }) {
  const insets = useSafeAreaInsets();
  const headerHeight = 56 + insets.top;

  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async (asRefresh = false) => {
    if (asRefresh) setRefreshing(true);
    else setLoading(true);
    setError('');
    try {
      setSummary((await fetchDashboard()) || {});
    } catch (err) {
      setError(err.message || 'Unable to load dashboard.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const stats = [
    {
      label: "Today's arrivals",
      value: `${summary?.arrivalsToday ?? 0}`,
      detail: `${summary?.stillToCheckIn ?? 0} still to check in`,
      icon: 'calendar',
      tone: TONES.wine,
    },
    {
      label: 'Occupancy rate',
      value: `${summary?.occupancyRate ?? 0}%`,
      detail: `${summary?.occupiedRooms ?? 0} of ${summary?.totalRooms ?? 0} rooms occupied`,
      icon: 'stats-chart',
      tone: TONES.emerald,
    },
    {
      label: 'Rooms available',
      value: `${summary?.availableRooms ?? 0}`,
      detail: `of ${summary?.totalRooms ?? 0} rooms`,
      icon: 'bed',
      tone: TONES.navy,
    },
    {
      label: 'Open tasks',
      value: `${summary?.openTasks ?? 0}`,
      detail: 'Housekeeping & maintenance',
      icon: 'checkmark-done',
      tone: TONES.copper,
    },
  ];

  const occupancyWeek = summary?.occupancyWeek || [];
  const recentActivity = summary?.recentActivity || [];
  const arrivals = summary?.arrivalsTodayList || [];

  return (
    <ScrollView
      contentContainerStyle={[styles.adminPage, { paddingTop: headerHeight + 28 }]}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(true)} />}
    >
      <AdminHeader session={session} onLogout={onLogout} />

      {error ? <Text style={styles.errorText}>{error}</Text> : null}

      {loading ? (
        <Text style={styles.adminLoading}>Loading dashboard…</Text>
      ) : (
        <>
          <View style={styles.statGrid}>
            {stats.map((stat) => (
              <StatCard key={stat.label} {...stat} />
            ))}
          </View>

          <View style={styles.panel}>
            <View style={styles.panelHeader}>
              <View>
                <Text style={styles.panelEyebrow}>Performance</Text>
                <Text style={styles.panelTitle}>Occupancy overview</Text>
              </View>
              <View style={styles.revenueBlock}>
                <Text style={styles.revenueToday}>Today {formatMoney(summary?.revenueToday)}</Text>
                <Text style={styles.revenueMonth}>This month {formatMoney(summary?.revenueMonth)}</Text>
              </View>
            </View>

            {occupancyWeek.length ? (
              <View style={styles.chartBars}>
                {occupancyWeek.map((point) => (
                  <View key={point.date} style={styles.barColumn}>
                    <Text style={styles.barValue}>{point.rate}%</Text>
                    <View style={styles.barTrack}>
                      <View style={[styles.barFill, { height: `${point.rate}%`, backgroundColor: COLORS.primary }]} />
                    </View>
                    <Text style={styles.barLabel}>{point.label}</Text>
                  </View>
                ))}
              </View>
            ) : (
              <Text style={styles.adminEmptyText}>No occupancy data.</Text>
            )}
          </View>

          <View style={styles.panel}>
            <View style={styles.panelHeader}>
              <View>
                <Text style={styles.panelEyebrow}>Live updates</Text>
                <Text style={styles.panelTitle}>Recent activity</Text>
              </View>
            </View>

            {recentActivity.length ? (
              recentActivity.map((activity) => {
                const tone = TONES[activity.tone] || TONES.gold;
                const icon = ACTIVITY_ICONS[activity.tone] || 'notifications';
                return (
                  <View key={activity.id} style={styles.activityItem}>
                    <View style={[styles.activityIcon, { backgroundColor: withAlpha(tone, 0.14) }]}>
                      <Ionicons name={icon} size={14} color={tone} />
                    </View>
                    <View style={styles.activityCopy}>
                      <Text style={styles.activityTitle}>{activity.title}</Text>
                      {activity.detail ? <Text style={styles.activityDetail}>{activity.detail}</Text> : null}
                    </View>
                    <Text style={styles.activityTime}>{formatActivityTime(activity.time)}</Text>
                  </View>
                );
              })
            ) : (
              <Text style={styles.adminEmptyText}>No recent activity.</Text>
            )}
          </View>

          <View style={styles.panel}>
            <View style={styles.panelHeader}>
              <View>
                <Text style={styles.panelEyebrow}>Front desk</Text>
                <Text style={styles.panelTitle}>Today’s arrivals</Text>
              </View>
            </View>

            {arrivals.length ? (
              arrivals.map((arrival) => {
                const meta = reservationStatusMeta(arrival.status);
                return (
                  <View key={arrival.id} style={styles.arrivalItem}>
                    <View style={styles.arrivalAvatar}>
                      <Text style={styles.arrivalAvatarText}>{arrival.initials}</Text>
                    </View>
                    <View style={styles.arrivalCopy}>
                      <Text style={styles.arrivalName}>{arrival.guestName}</Text>
                      <Text style={styles.arrivalCode}>{arrival.reservationCode}</Text>
                      <Text style={styles.arrivalMeta}>
                        {arrival.roomNumbers} · {arrival.nights} night{arrival.nights === 1 ? '' : 's'} · {arrival.guests} guest{arrival.guests === 1 ? '' : 's'}
                      </Text>
                    </View>
                    <View style={[styles.statusBadge, { backgroundColor: meta.bg }]}>
                      <Text style={[styles.statusBadgeText, { color: meta.fg }]}>{meta.label}</Text>
                    </View>
                  </View>
                );
              })
            ) : (
              <Text style={styles.adminEmptyText}>No arrivals scheduled for today.</Text>
            )}
          </View>
        </>
      )}
    </ScrollView>
  );
}

export default AdminDashboardScreen;
