import React, { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { styles } from '../styles';

function Counter({ value, min, max, onChange, compact = false, large = false }) {
  return (
    <View style={[styles.counter, compact && styles.counterCompact, large && styles.counterLarge]}>
      <Pressable
        accessibilityRole="button"
        disabled={value <= min}
        onPress={() => onChange(Math.max(min, value - 1))}
        style={[styles.counterButton, large && styles.counterButtonLarge, value <= min && styles.counterButtonDisabled]}
      >
        <Text style={[styles.counterButtonText, large && styles.counterButtonTextLarge]}>−</Text>
      </Pressable>
      <Text style={[styles.counterValue, large && styles.counterValueLarge]}>{value}</Text>
      <Pressable
        accessibilityRole="button"
        disabled={value >= max}
        onPress={() => onChange(Math.min(max, value + 1))}
        style={[styles.counterButton, large && styles.counterButtonLarge, value >= max && styles.counterButtonDisabled]}
      >
        <Text style={[styles.counterButtonText, large && styles.counterButtonTextLarge]}>+</Text>
      </Pressable>
    </View>
  );
}

function Field({ label, value, onChangeText, placeholder, multiline = false, ...rest }) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor="#A69D94"
        multiline={multiline}
        textAlignVertical={multiline ? 'top' : 'center'}
        style={[styles.input, multiline && styles.inputMultiline]}
        {...rest}
      />
    </View>
  );
}

function SelectField({ label, value, options, onChange }) {
  const [open, setOpen] = useState(false);
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <Pressable onPress={() => setOpen((current) => !current)} style={styles.inputLike}>
        <Text style={styles.inputText} numberOfLines={1}>{value}</Text>
        <Text style={styles.caret}>▼</Text>
      </Pressable>
      {open ? (
        <View style={styles.selectMenu}>
          {options.map((option) => (
            <Pressable
              key={option}
              onPress={() => {
                onChange(option);
                setOpen(false);
              }}
              style={[styles.selectOption, option === value && styles.selectOptionActive]}
            >
              <Text style={[styles.selectOptionText, option === value && styles.selectOptionTextActive]}>
                {option}
              </Text>
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
}

function PrimaryButton({ label, onPress, disabled = false, style }) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.primaryButton,
        disabled && styles.buttonDisabled,
        pressed && !disabled && styles.buttonPressed,
        style,
      ]}
    >
      <Text style={styles.primaryButtonText}>{label}</Text>
    </Pressable>
  );
}

function OutlineButton({ label, onPress, style }) {
  return (
    <Pressable onPress={onPress} style={[styles.outlineButton, style]}>
      <Text style={styles.outlineButtonText}>{label}</Text>
    </Pressable>
  );
}


export { Counter, Field, SelectField, PrimaryButton, OutlineButton };
