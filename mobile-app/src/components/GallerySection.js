import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Easing, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { GALLERY } from '../data/gallery';
import { styles } from '../styles';

const FADE_DURATION = 500;
const TOTAL = String(GALLERY.length).padStart(2, '0');

function GallerySlide({ item, position, opacity }) {
  return (
    <Animated.View style={[StyleSheet.absoluteFill, { opacity }]} pointerEvents="none">
      <Image source={item.image} style={styles.galleryHeroImage} resizeMode="cover" />
      <LinearGradient
        colors={[
          'rgba(20,18,16,0.35)',
          'rgba(20,18,16,0)',
          'rgba(20,18,16,0.2)',
          'rgba(20,18,16,0.86)',
        ]}
        locations={[0, 0.25, 0.55, 1]}
        style={StyleSheet.absoluteFill}
      />
      <Text style={styles.galleryHeroCounter}>
        {String(position + 1).padStart(2, '0')} / {TOTAL}
      </Text>
      <View style={styles.galleryHeroCaption}>
        <Text style={styles.galleryHeroEyebrow}>Aurelia moments</Text>
        <Text style={styles.galleryHeroTitle}>{item.title}</Text>
        <Text style={styles.galleryHeroSubtitle}>{item.subtitle}</Text>
      </View>
    </Animated.View>
  );
}

function GallerySection() {
  const [index, setIndex] = useState(0);
  const [opacities] = useState(() =>
    GALLERY.map((_, slideIndex) => new Animated.Value(slideIndex === 0 ? 1 : 0)),
  );
  const indexRef = useRef(0);

  const select = useCallback(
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
    return () => opacities.forEach((value) => value.stopAnimation());
  }, [opacities]);

  return (
    <View style={styles.gallerySection}>
      <Text style={styles.eyebrow}>Gallery</Text>
      <Text style={styles.galleryTitle}>The Aurelia experience</Text>

      <View style={styles.galleryHero}>
        {GALLERY.map((item, slideIndex) => (
          <GallerySlide
            key={item.id}
            item={item}
            position={slideIndex}
            opacity={opacities[slideIndex]}
          />
        ))}
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.galleryThumbs}
        contentContainerStyle={styles.galleryThumbsContent}
      >
        {GALLERY.map((item, thumbIndex) => (
          <Pressable
            key={item.id}
            accessibilityRole="button"
            accessibilityLabel={item.title}
            accessibilityState={{ selected: thumbIndex === index }}
            onPress={() => select(thumbIndex)}
            style={[styles.galleryThumb, thumbIndex === index && styles.galleryThumbActive]}
          >
            <Image
              source={item.image}
              style={[styles.galleryThumbImage, thumbIndex !== index && styles.galleryThumbImageDim]}
              resizeMode="cover"
            />
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

export default GallerySection;
