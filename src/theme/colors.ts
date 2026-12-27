export const colors = {
  bg: '#F7F8FA',
  surface: '#FFFFFF',
  surfaceAlt: '#F1F5F9',
  surfaceDark: '#0F172A',
  surfaceDarkAlt: '#1E293B',
  border: '#E5E7EB',
  borderSubtle: 'rgba(15, 23, 42, 0.07)',
  text: '#0F172A',
  textMuted: '#475569',
  textSubtle: '#94A3B8',
  primary: '#4F46E5',
  primaryLight: '#6366F1',
  primarySoft: '#EEF2FF',
  success: '#10B981',
  successBg: '#ECFDF5',
  warning: '#F59E0B',
  warningBg: '#FFFBEB',
  danger: '#EF4444',
  dangerBg: '#FEF2F2',
  info: '#0EA5E9',
  infoBg: '#F0F9FF',
};

export const shadows = {
  card: {
    shadowColor: '#0F172A',
    shadowOpacity: 0.05,
    shadowRadius: 10,
    shadowOffset: {width: 0, height: 3},
    elevation: 2,
  },
  elevated: {
    shadowColor: '#0F172A',
    shadowOpacity: 0.1,
    shadowRadius: 16,
    shadowOffset: {width: 0, height: 6},
    elevation: 5,
  },
};

const AVATAR_PALETTE = [
  {bg: '#EEF2FF', fg: '#4F46E5'},
  {bg: '#ECFDF5', fg: '#059669'},
  {bg: '#FFFBEB', fg: '#D97706'},
  {bg: '#F0F9FF', fg: '#0284C7'},
  {bg: '#FDF2F8', fg: '#DB2777'},
  {bg: '#F5F3FF', fg: '#7C3AED'},
];

export function getAppAccent(name: string): {bg: string; fg: string} {
  const str = (name || 'A').trim();
  let hash = 0;
  for (let i = 0; i < str.length; i += 1) {
    hash = str.charCodeAt(i) + ((hash << 5) - hash);
  }
  return AVATAR_PALETTE[Math.abs(hash) % AVATAR_PALETTE.length];
}
