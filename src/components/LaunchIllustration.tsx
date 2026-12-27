import React, {useEffect, useRef} from 'react';
import {Animated, Easing, StyleSheet, Text, View} from 'react-native';
import {colors, shadows} from '../theme/colors';

interface LaunchIllustrationProps {
  dark?: boolean;
}

const TESTER_COUNT = 12;
const ORBIT_RADIUS = 68;
const CONTAINER_SIZE = 180;
const CENTER = CONTAINER_SIZE / 2;

export const LaunchIllustration: React.FC<LaunchIllustrationProps> = ({
  dark = false,
}) => {
  const spinAnim = useRef(new Animated.Value(0)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    const spinLoop = Animated.loop(
      Animated.timing(spinAnim, {
        toValue: 1,
        duration: 24000,
        easing: Easing.linear,
        useNativeDriver: true,
      }),
    );

    const pulseLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.12,
          duration: 1400,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 1400,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ]),
    );

    spinLoop.start();
    pulseLoop.start();
    return () => {
      spinLoop.stop();
      pulseLoop.stop();
    };
  }, [spinAnim, pulseAnim]);

  const spin = spinAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  const counterSpin = spinAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '-360deg'],
  });

  return (
    <View style={styles.container}>
      {/* Subtle orbit ring */}
      <View
        style={[
          styles.orbitRing,
          {
            borderColor: dark
              ? 'rgba(255,255,255,0.22)'
              : 'rgba(79,70,229,0.2)',
          },
        ]}
      />

      {/* Pulsing halo behind developer hub */}
      <Animated.View
        style={[
          styles.centerHalo,
          {
            backgroundColor: dark
              ? 'rgba(255,255,255,0.14)'
              : 'rgba(79,70,229,0.12)',
            transform: [{scale: pulseAnim}],
          },
        ]}
      />

      {/* 12 Testers orbiting in 12 directions */}
      <Animated.View
        style={[styles.orbitLayer, {transform: [{rotate: spin}]}]}>
        {Array.from({length: TESTER_COUNT}).map((_, i) => {
          const angleRad = (i * 30 * Math.PI) / 180;
          const x = CENTER + ORBIT_RADIUS * Math.cos(angleRad) - 12;
          const y = CENTER + ORBIT_RADIUS * Math.sin(angleRad) - 12;
          const isChecked = i % 2 === 0;
          return (
            <Animated.View
              key={i}
              style={[
                styles.testerNode,
                {
                  left: x,
                  top: y,
                  backgroundColor: dark
                    ? '#FFFFFF'
                    : isChecked
                    ? colors.successBg
                    : colors.surface,
                  borderColor: dark
                    ? 'rgba(255,255,255,0.5)'
                    : isChecked
                    ? colors.success
                    : colors.primary,
                  transform: [{rotate: counterSpin}],
                },
              ]}>
              <Text
                style={[
                  styles.testerNodeText,
                  {
                    color: dark
                      ? colors.primary
                      : isChecked
                      ? colors.success
                      : colors.primary,
                  },
                ]}>
                {isChecked ? '✓' : 'T'}
              </Text>
            </Animated.View>
          );
        })}
      </Animated.View>

      {/* Center Developer Hub */}
      <View
        style={[
          styles.devCenter,
          {
            backgroundColor: dark ? '#FFFFFF' : colors.primary,
          },
        ]}>
        <Text
          style={[
            styles.devCodeText,
            {color: dark ? colors.primary : '#FFFFFF'},
          ]}>
          {'</>'}
        </Text>
        <Text
          style={[
            styles.devLabel,
            {color: dark ? colors.primary : 'rgba(255,255,255,0.9)'},
          ]}>
          DEV
        </Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    width: CONTAINER_SIZE,
    height: CONTAINER_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  orbitRing: {
    position: 'absolute',
    width: ORBIT_RADIUS * 2,
    height: ORBIT_RADIUS * 2,
    borderRadius: ORBIT_RADIUS,
    borderWidth: 1.5,
    borderStyle: 'dashed',
  },
  centerHalo: {
    position: 'absolute',
    width: 82,
    height: 82,
    borderRadius: 41,
  },
  orbitLayer: {
    position: 'absolute',
    width: CONTAINER_SIZE,
    height: CONTAINER_SIZE,
  },
  testerNode: {
    position: 'absolute',
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.card,
  },
  testerNodeText: {fontSize: 11, fontWeight: '800'},
  devCenter: {
    width: 62,
    height: 62,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.elevated,
  },
  devCodeText: {fontSize: 17, fontWeight: '800', letterSpacing: -0.5},
  devLabel: {fontSize: 9, fontWeight: '800', letterSpacing: 1, marginTop: 1},
});
