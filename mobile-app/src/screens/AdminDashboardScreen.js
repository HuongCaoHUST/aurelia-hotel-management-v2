import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AdminHeader from '../components/AdminHeader';
import { fetchDashboard } from '../api/admin';
import { formatMoney } from '../utils/date';
import { styles } from '../styles';

function StatCard({ label, value }) {
  return (
    <View style={styles.statCard}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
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
        <View style={styles.statGrid}>
          <StatCard label="Occupancy" value={`${summary?.occupancyRate ?? 0}%`} />
          <StatCard label="Rooms" value={`${summary?.occupiedRooms ?? 0}/${summary?.totalRooms ?? 0}`} />
          <StatCard label="Arrivals today" value={`${summary?.arrivalsToday ?? 0}`} />
          <StatCard label="Revenue today" value={formatMoney(summary?.revenueToday)} />
          <StatCard label="Revenue this month" value={formatMoney(summary?.revenueMonth)} />
          <StatCard label="Open tasks" value={`${summary?.openTasks ?? 0}`} />
        </View>
      )}
    </ScrollView>
  );
}

export default AdminDashboardScreen;
