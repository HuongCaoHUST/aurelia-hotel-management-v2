import React, { useMemo, useRef, useState } from 'react';
import { FlatList, Pressable, Text, View, useWindowDimensions } from 'react-native';
import { formatMonth, nightsBetween, nightsLabel, startOfMonth, todayStr, toDateStr } from '../utils/date';
import { styles } from '../styles';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const INITIAL_MONTHS = 12;
const MORE_MONTHS = 6;
const MONTH_BLOCK_HEIGHT = 396;

function buildMonthCells(monthDate, today) {
  const first = new Date(monthDate.getFullYear(), monthDate.getMonth(), 1, 12, 0, 0);
  const offset = (first.getDay() + 6) % 7;
  const gridStart = new Date(first);
  gridStart.setDate(first.getDate() - offset);
  return Array.from({ length: 42 }, (_, cellIndex) => {
    const date = new Date(gridStart);
    date.setDate(gridStart.getDate() + cellIndex);
    const iso = toDateStr(date);
    return {
      iso,
      day: date.getDate(),
      outside: date.getMonth() !== first.getMonth(),
      disabled: iso < today,
    };
  });
}

function Calendar({ start, end, onSelect, onClose, style }) {
  const today = todayStr();
  const { height: windowHeight } = useWindowDimensions();

  const focusIndex = useMemo(() => {
    const base = startOfMonth(today);
    const focus = start ? startOfMonth(start) : base;
    const diff = (focus.getFullYear() - base.getFullYear()) * 12 + (focus.getMonth() - base.getMonth());
    return Math.max(0, diff);
  }, [start, today]);

  const initialIndex = useRef(focusIndex).current;
  const [monthCount, setMonthCount] = useState(() => Math.max(INITIAL_MONTHS, initialIndex + 6));

  const months = useMemo(() => {
    const now = new Date();
    const base = new Date(now.getFullYear(), now.getMonth(), 1, 12, 0, 0);
    return Array.from({ length: monthCount }, (_, index) => {
      const date = new Date(base.getFullYear(), base.getMonth() + index, 1, 12, 0, 0);
      return {
        key: `${date.getFullYear()}-${date.getMonth()}`,
        date,
        cells: buildMonthCells(date, today),
      };
    });
  }, [monthCount, today]);

  const nights = nightsBetween(start, end);
  const hint = !start ? 'Choose a check-in date' : !end ? 'Now choose a check-out date' : `${nightsLabel(nights)} selected`;
  const listHeight = Math.min(480, Math.max(320, windowHeight * 0.58));

  function renderMonth({ item }) {
    return (
      <View style={styles.monthBlock}>
        <Text style={styles.monthLabel}>{formatMonth(item.date)}</Text>
        <View style={styles.calendarWeekdays}>
          {WEEKDAYS.map((day) => (
            <Text key={day} style={styles.calendarWeekday}>{day}</Text>
          ))}
        </View>
        <View style={styles.calendarGrid}>
          {item.cells.map((cell) => {
            const isStart = cell.iso === start;
            const isEnd = cell.iso === end;
            const inRange = Boolean(start && end && cell.iso > start && cell.iso < end);
            return (
              <Pressable
                key={cell.iso}
                disabled={cell.disabled}
                onPress={() => onSelect(cell.iso)}
                style={[
                  styles.calendarDay,
                  cell.outside && styles.calendarDayOutside,
                  cell.disabled && styles.calendarDayDisabled,
                  inRange && styles.calendarDayInRange,
                  cell.iso === today && styles.calendarDayToday,
                  (isStart || isEnd) && styles.calendarDaySelected,
                ]}
              >
                <Text
                  style={[
                    styles.calendarDayText,
                    inRange && styles.calendarDayTextInRange,
                    (isStart || isEnd) && styles.calendarDayTextSelected,
                  ]}
                >
                  {cell.day}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.calendar, style]}>
      <View style={styles.calendarTopRow}>
        <Text style={styles.calendarTitle}>Select date</Text>
        <Pressable onPress={onClose} style={styles.calendarClose}>
          <Text style={styles.calendarCloseText}>×</Text>
        </Pressable>
      </View>

      <FlatList
        data={months}
        keyExtractor={(item) => item.key}
        renderItem={renderMonth}
        style={{ height: listHeight }}
        initialScrollIndex={initialIndex}
        getItemLayout={(_, index) => ({
          length: MONTH_BLOCK_HEIGHT,
          offset: MONTH_BLOCK_HEIGHT * index,
          index,
        })}
        onEndReached={() => setMonthCount((count) => count + MORE_MONTHS)}
        onEndReachedThreshold={0.8}
        snapToInterval={MONTH_BLOCK_HEIGHT}
        decelerationRate="fast"
        initialNumToRender={2}
        maxToRenderPerBatch={3}
        windowSize={5}
        showsVerticalScrollIndicator
      />

      <Text style={styles.calendarHint}>{hint}</Text>
    </View>
  );
}

export default Calendar;
