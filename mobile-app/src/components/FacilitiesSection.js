import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Easing, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { FACILITIES } from '../data/facilities';
import { COLORS } from '../theme';
import { styles } from '../styles';

const SLIDE_DURATION = 5000;
const FADE_DURATION = 1500;

const FacilitySlide = React.memo(function FacilitySlide({ facility, opacity }) {
  return (
    <Animated.View style={[StyleSheet.absoluteFill, { opacity }]} pointerEvents="none">
      <Image source={facility.image} style={styles.facilityImage} resizeMode="cover" />
      <LinearGradient
        colors={['rgba(20,18,16,0.82)', 'rgba(20,18,16,0.32)', 'rgba(20,18,16,0)']}
        locations={[0, 0.45, 1]}
        start={{ x: 0, y: 0.5 }}
        end={{ x: 1, y: 0.5 }}
        style={StyleSheet.absoluteFill}
      />
      <View style={styles.facilityCaption}>
        <Text style={styles.facilityCaptionLabel}>Service</Text>
        <Text style={styles.facilityCaptionTitle}>{facility.name}</Text>
      </View>
    </Animated.View>
  );
});

function FacilitiesSection() {
  const [index, setIndex] = useState(0);
  const [opacities] = useState(() =>
    FACILITIES.map((_, slideIndex) => new Animated.Value(slideIndex === 0 ? 1 : 0)),
  );
  const [dotValues] = useState(() =>
    FACILITIES.map((_, dotIndex) => new Animated.Value(dotIndex === 0 ? 1 : 0)),
  );
  const indexRef = useRef(0);

  const goTo = useCallback(
    (next) => {
      const current = indexRef.current;
      if (next === current) {
        return;
      }

      indexRef.current = next;
      setIndex(next);

      opacities.forEach((value, slideIndex) => {
        value.stopAnimation();
        if (slideIndex !== current && slideIndex !== next) {
          value.setValue(0);
        }
      });
      opacities[current].setValue(1);
      opacities[next].setValue(0);

      Animated.parallel([
        Animated.timing(opacities[current], {
          toValue: 0,
          duration: FADE_DURATION,
          easing: Easing.inOut(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(opacities[next], {
          toValue: 1,
          duration: FADE_DURATION,
          easing: Easing.inOut(Easing.cubic),
          useNativeDriver: true,
        }),
      ]).start();
    },
    [opacities],
  );

  useEffect(() => {
    const timer = setInterval(() => {
      goTo((indexRef.current + 1) % FACILITIES.length);
    }, SLIDE_DURATION);

    return () => clearInterval(timer);
  }, [goTo]);

  useEffect(() => {
    return () => opacities.forEach((value) => value.stopAnimation());
  }, [opacities]);

  useEffect(() => {
    Animated.parallel(
      dotValues.map((value, dotIndex) =>
        Animated.timing(value, {
          toValue: dotIndex === index ? 1 : 0,
          duration: 500,
          easing: Easing.inOut(Easing.cubic),
          useNativeDriver: false,
        }),
      ),
    ).start();
  }, [index, dotValues]);

  return (
    <View style={styles.facilitiesSection}>
      <Text style={styles.eyebrow}>Hotel amenities</Text>
      <Text style={styles.facilitiesTitle}>Our Facilities</Text>

      <View style={styles.facilityStage}>
        {FACILITIES.map((facility, slideIndex) => (
          <FacilitySlide key={facility.id} facility={facility} opacity={opacities[slideIndex]} />
        ))}
      </View>

      <View style={styles.facilityDots}>
        {FACILITIES.map((facility, dotIndex) => (
          <Pressable
            key={facility.id}
            accessibilityRole="button"
            accessibilityLabel={facility.name}
            accessibilityState={{ selected: dotIndex === index }}
            onPress={() => goTo(dotIndex)}
            style={styles.facilityDotButton}
          >
            <Animated.View
              style={[
                styles.facilityDot,
                {
                  width: dotValues[dotIndex].interpolate({ inputRange: [0, 1], outputRange: [6, 22] }),
                  backgroundColor: dotValues[dotIndex].interpolate({
                    inputRange: [0, 1],
                    outputRange: [COLORS.border, COLORS.primary],
                  }),
                },
              ]}
            />
          </Pressable>
        ))}
      </View>
    </View>
  );
}

export default FacilitiesSection;
