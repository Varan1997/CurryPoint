import React from 'react';
import { View, ActivityIndicator, Text, StyleSheet } from 'react-native';
import { SIZES } from '../../constants/theme';
import { useTheme } from '../../utils/theme';

export default function LoadingScreen({ message = 'Loading…' }) {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  return (
    <View style={styles.container}>
      <ActivityIndicator size="large" color={colors.primary} />
      <Text style={styles.text}>{message}</Text>
    </View>
  );
}

const makeStyles = (colors) => StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background },
  text:      { marginTop: 16, fontSize: SIZES.base, color: colors.textLight },
});