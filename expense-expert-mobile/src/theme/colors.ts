export interface ThemeColors {
  background: string;
  surface: string;
  surfaceSecondary: string;
  surfaceElevated: string;
  border: string;
  borderSubtle: string;
  text: string;
  textSecondary: string;
  textMuted: string;
  primary: string;
  primaryLight: string;
  primaryText: string;
  success: string;
  successLight: string;
  danger: string;
  dangerLight: string;
  warning: string;
  warningLight: string;
  violet: string;
  violetLight: string;
  tabBarBg: string;
  tabBarBorder: string;
  overlay: string;
  cardShadow: string;
}

export const LIGHT_COLORS: ThemeColors = {
  background: '#F8FAFC',
  surface: '#FFFFFF',
  surfaceSecondary: '#F1F5F9',
  surfaceElevated: '#FFFFFF',
  border: '#E2E8F0',
  borderSubtle: '#F1F5F9',
  text: '#0F172A',
  textSecondary: '#475569',
  textMuted: '#94A3B8',
  primary: '#2563EB',
  primaryLight: '#EFF6FF',
  primaryText: '#1D4ED8',
  success: '#10B981',
  successLight: '#ECFDF5',
  danger: '#EF4444',
  dangerLight: '#FEF2F2',
  warning: '#F59E0B',
  warningLight: '#FFFBEB',
  violet: '#8B5CF6',
  violetLight: '#F5F3FF',
  tabBarBg: '#FFFFFF',
  tabBarBorder: '#E2E8F0',
  overlay: 'rgba(15, 23, 42, 0.5)',
  cardShadow: '#0F172A',
};

export const DARK_COLORS: ThemeColors = {
  background: '#0B1120',
  surface: '#151E32',
  surfaceSecondary: '#1E293B',
  surfaceElevated: '#1E293B',
  border: '#2A364B',
  borderSubtle: '#1E293B',
  text: '#F8FAFC',
  textSecondary: '#CBD5E1',
  textMuted: '#64748B',
  primary: '#3B82F6',
  primaryLight: 'rgba(59, 130, 246, 0.15)',
  primaryText: '#60A5FA',
  success: '#34D399',
  successLight: 'rgba(16, 185, 129, 0.15)',
  danger: '#F87171',
  dangerLight: 'rgba(239, 68, 68, 0.15)',
  warning: '#FBBF24',
  warningLight: 'rgba(245, 158, 11, 0.15)',
  violet: '#A78BFA',
  violetLight: 'rgba(139, 92, 246, 0.15)',
  tabBarBg: '#111827',
  tabBarBorder: '#1E293B',
  overlay: 'rgba(0, 0, 0, 0.7)',
  cardShadow: '#000000',
};

export function getCategoryColors(category: string, isDark: boolean): { bg: string; text: string } {
  const lightMap: Record<string, { bg: string; text: string }> = {
    food: { bg: '#FFEDD5', text: '#9A3412' },
    transport: { bg: '#DBEAFE', text: '#1E40AF' },
    entertainment: { bg: '#F3E8FF', text: '#6B21A8' },
    utilities: { bg: '#FEF9C3', text: '#854D0E' },
    savings: { bg: '#D1FAE5', text: '#065F46' },
    loan_repayment: { bg: '#FEE2E2', text: '#991B1B' },
    other: { bg: '#F1F5F9', text: '#334155' },
  };
  const darkMap: Record<string, { bg: string; text: string }> = {
    food: { bg: 'rgba(249, 115, 22, 0.2)', text: '#FDBA74' },
    transport: { bg: 'rgba(59, 130, 246, 0.2)', text: '#93C5FD' },
    entertainment: { bg: 'rgba(168, 85, 247, 0.2)', text: '#D8B4FE' },
    utilities: { bg: 'rgba(234, 179, 8, 0.2)', text: '#FDE047' },
    savings: { bg: 'rgba(16, 185, 129, 0.2)', text: '#6EE7B7' },
    loan_repayment: { bg: 'rgba(239, 68, 68, 0.2)', text: '#FCA5A5' },
    other: { bg: 'rgba(148, 163, 184, 0.2)', text: '#CBD5E1' },
  };
  const map = isDark ? darkMap : lightMap;
  return map[category] || map.other;
}
