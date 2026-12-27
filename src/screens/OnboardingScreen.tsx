import React, {useState} from 'react';
import {
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {colors, shadows} from '../theme/colors';
import {LaunchIllustration} from '../components/LaunchIllustration';

interface OnboardingScreenProps {
  onDone: () => void;
}

const SLIDES = [
  {
    badge: 'FOR DEVELOPERS',
    title: 'Launch & Track Beta Tests',
    body: 'Create a test campaign from your Play Store link, share a 6-character invite code, and monitor every tester’s daily progress in real time.',
    accentBg: colors.primarySoft,
    accentFg: colors.primary,
    symbol: 'TS',
  },
  {
    badge: 'FOR TESTERS',
    title: 'Stay Consistent Every Day',
    body: 'See which apps still need testing today, track your daily minutes automatically, and send bug or idea notes directly to the developer.',
    accentBg: colors.successBg,
    accentFg: colors.success,
    symbol: '✓',
  },
  {
    badge: 'PRIVACY & CALL-SAFE',
    title: 'Calls & Essentials Stay Open',
    body: 'Phone calls, SMS, emergency dialer, and Android Settings are never blocked. Test Sync uses Usage Access only—no AccessibilityService.',
    accentBg: colors.infoBg,
    accentFg: colors.info,
    symbol: '★',
  },
];

export const OnboardingScreen: React.FC<OnboardingScreenProps> = ({onDone}) => {
  const [index, setIndex] = useState(0);
  const slide = SLIDES[index];
  const isLast = index === SLIDES.length - 1;

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <View style={styles.topRow}>
        <Text style={styles.brand}>Test Sync</Text>
        {!isLast && (
          <TouchableOpacity onPress={onDone} style={styles.skipBtn}>
            <Text style={styles.skipText}>Skip</Text>
          </TouchableOpacity>
        )}
      </View>

      <View style={styles.center}>
        {index === 0 ? (
          <View style={{marginBottom: 18}}>
            <LaunchIllustration />
          </View>
        ) : (
          <View style={[styles.iconCircle, {backgroundColor: slide.accentBg}]}>
            <Text style={[styles.iconSymbol, {color: slide.accentFg}]}>
              {slide.symbol}
            </Text>
          </View>
        )}

        <View style={[styles.badgePill, {backgroundColor: slide.accentBg}]}>
          <Text style={[styles.badgeText, {color: slide.accentFg}]}>
            {slide.badge}
          </Text>
        </View>

        <Text style={styles.title}>{slide.title}</Text>
        <Text style={styles.body}>{slide.body}</Text>
      </View>

      <View style={styles.footer}>
        <View style={styles.dotsRow}>
          {SLIDES.map((_, i) => (
            <View
              key={i}
              style={[
                styles.dot,
                i === index && styles.dotActive,
              ]}
            />
          ))}
        </View>

        <TouchableOpacity
          style={styles.primaryBtn}
          activeOpacity={0.85}
          onPress={() => {
            if (isLast) {
              onDone();
            } else {
              setIndex(i => i + 1);
            }
          }}>
          <Text style={styles.primaryBtnText}>
            {isLast ? 'Get Started' : 'Next →'}
          </Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: {flex: 1, backgroundColor: colors.bg, paddingHorizontal: 24, paddingVertical: 16},
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  brand: {color: colors.text, fontSize: 18, fontWeight: '800'},
  skipBtn: {paddingHorizontal: 10, paddingVertical: 6},
  skipText: {color: colors.textMuted, fontSize: 14, fontWeight: '600'},
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 8,
  },
  iconCircle: {
    width: 92,
    height: 92,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 22,
    ...shadows.card,
  },
  iconSymbol: {fontSize: 34, fontWeight: '800'},
  badgePill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
    marginBottom: 12,
  },
  badgeText: {fontSize: 11, fontWeight: '800', letterSpacing: 0.7},
  title: {
    color: colors.text,
    fontSize: 24,
    fontWeight: '800',
    textAlign: 'center',
    marginBottom: 12,
  },
  body: {
    color: colors.textMuted,
    fontSize: 14.5,
    lineHeight: 22,
    textAlign: 'center',
    maxWidth: 320,
  },
  footer: {paddingBottom: 12},
  dotsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
    marginBottom: 20,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.border,
  },
  dotActive: {
    width: 22,
    backgroundColor: colors.primary,
  },
  primaryBtn: {
    backgroundColor: colors.primary,
    borderRadius: 12,
    paddingVertical: 15,
    alignItems: 'center',
    ...shadows.card,
  },
  primaryBtnText: {color: '#FFFFFF', fontSize: 15.5, fontWeight: '700'},
});
