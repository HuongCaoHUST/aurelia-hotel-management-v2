import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { formatDisplayDate, formatMonth, nightsBetween, nightsLabel, todayStr, toDateStr } from '../utils/date';
import { styles } from '../styles';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function Calendar({ start, end, month, onMonthChange, onSelect, onClose }) {
  const today = todayStr();
  const first = new Date(month.getFullYear(), month.getMonth(), 1, 12, 0, 0);
  const offset = (first.getDay() + 6) % 7;
  const gridStart = new Date(first);
  gridStart.setDate(first.getDate() - offset);
  const cells = Array.from({ length: 42 }, (_, cellIndex) => {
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
  const nights = nightsBetween(start, end);
  const hint = !start ? 'Choose a check-in date' : !end ? 'Now choose a check-out date' : `${nightsLabel(nights)} selected`;

  return (
    <View style={styles.calendar}>
      <View style={styles.calendarTopRow}>
        <View style={styles.calendarSummary}>
          <View>
            <Text style={styles.calendarSmall}>Check-in</Text>
            <Text style={styles.calendarValue}>{start ? formatDisplayDate(start) : 'Select date'}</Text>
          </View>
          <Text style={styles.calendarArrow}>→</Text>
          <View>
            <Text style={styles.calendarSmall}>Check-out</Text>
            <Text style={styles.calendarValue}>{end ? formatDisplayDate(end) : 'Select date'}</Text>
          </View>
        </View>
        <Pressable onPress={onClose} style={styles.calendarClose}>
          <Text style={styles.calendarCloseText}>×</Text>
        </Pressable>
      </View>

      <View style={styles.calendarHead}>
        <Pressable onPress={() => onMonthChange(new Date(month.getFullYear(), month.getMonth() - 1, 1, 12))} style={styles.calendarNav}>
          <Text style={styles.calendarNavText}>‹</Text>
        </Pressable>
        <Text style={styles.calendarMonth}>{formatMonth(month)}</Text>
        <Pressable onPress={() => onMonthChange(new Date(month.getFullYear(), month.getMonth() + 1, 1, 12))} style={styles.calendarNav}>
          <Text style={styles.calendarNavText}>›</Text>
        </Pressable>
      </View>

      <View style={styles.calendarWeekdays}>
        {WEEKDAYS.map((day) => (
          <Text key={day} style={styles.calendarWeekday}>{day}</Text>
        ))}
      </View>

      <View style={styles.calendarGrid}>
        {cells.map((cell) => {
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
      <Text style={styles.calendarHint}>{hint}</Text>
    </View>
  );
}


export default Calendar;
