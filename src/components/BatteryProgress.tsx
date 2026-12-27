import React from 'react';
import {StyleSheet, Text, View} from 'react-native';
import {colors} from '../theme/colors';

interface BatteryProgressProps {
  percentage: number;
  label?: string;
}

export const BatteryProgress: React.FC<BatteryProgressProps> = ({
  percentage,
  label,
}) => {
  const pct = Math.max(0, Math.min(100, Math.round(percentage)));
  const fillColor =
    pct >= 75 ? colors.success : pct >= 31 ? colors.warning : colors.danger;

  return (
    <View style={styles.wrap}>
      <View style={styles.batteryRow}>
        <View style={[styles.shell, {borderColor: fillColor}]}>
          <View
            style={[
              styles.fill,
              {
                width: `${Math.max(pct, pct > 0 ? 6 : 0)}%`,
                backgroundColor: fillColor,
              },
            ]}
          />
        </View>
        <View style={[styles.nub, {backgroundColor: fillColor}]} />
      </View>
      <Text style={[styles.pctText, {color: fillColor}]}>
        {label ? `${pct}% • ${label}` : `${pct}%`}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 7,
  },
  batteryRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  shell: {
    width: 44,
    height: 16,
    borderRadius: 4,
    borderWidth: 1.5,
    padding: 2,
    backgroundColor: colors.surface,
    justifyContent: 'center',
  },
  fill: {
    height: '100%',
    borderRadius: 2,
  },
  nub: {
    width: 3,
    height: 7,
    borderTopRightRadius: 2,
    borderBottomRightRadius: 2,
    marginLeft: 1,
  },
  pctText: {
    fontSize: 11.5,
    fontWeight: '800',
  },
});
