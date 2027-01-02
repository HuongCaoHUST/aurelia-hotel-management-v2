import React, { useEffect, useState } from 'react';
import { Image, Text, View } from 'react-native';
import { fetchAvatarDataUri } from '../api/admin';
import { styles } from '../styles';

function initialsOf(name) {
  return (
    String(name || '')
      .split(/\s+/)
      .filter(Boolean)
      .map((part) => part[0])
      .join('')
      .slice(0, 2)
      .toUpperCase() || '?'
  );
}

function StaffAvatar({ name, size = 44, style }) {
  const [uri, setUri] = useState(null);

  useEffect(() => {
    let active = true;
    fetchAvatarDataUri()
      .then((dataUri) => {
        if (active && dataUri) setUri(dataUri);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const dim = { width: size, height: size, borderRadius: size / 2 };

  if (uri) {
    return <Image source={{ uri }} style={[dim, styles.avatarImage, style]} />;
  }

  return (
    <View style={[styles.avatarFallback, dim, style]}>
      <Text style={[styles.avatarInitials, { fontSize: Math.max(12, size * 0.36) }]}>
        {initialsOf(name)}
      </Text>
    </View>
  );
}

export default StaffAvatar;
