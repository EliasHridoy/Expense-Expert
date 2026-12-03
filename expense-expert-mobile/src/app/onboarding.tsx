import React, { useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { ScreenContainer } from '../components';
import { PreviousLoansManager } from '../components/loans/PreviousLoansManager';
import { useAuth } from '../context/AuthContext';
import { CURRENCY_OPTIONS, useSettings } from '../context/SettingsContext';
import { useToast } from '../context/ToastContext';
import { useTheme } from '../theme/ThemeContext';
import { completeOnboarding } from '../services/profileService';
import { selectionTap, successNotification } from '../utils/haptics';

export default function OnboardingScreen() {
  const { user } = useAuth();
  const { colors } = useTheme();
  const { currencySymbol, setCurrencySymbol } = useSettings();
  const { showToast } = useToast();
  const router = useRouter();
  const [isFinishing, setIsFinishing] = useState(false);

  const handleFinish = async () => {
    if (!user || isFinishing) return;
    setIsFinishing(true);
    try {
      await completeOnboarding(user.uid);
      successNotification();
      router.replace('/(tabs)');
    } catch {
      showToast('Failed to complete setup', 'error');
      setIsFinishing(false);
    }
  };

  return (
    <ScreenContainer edges={['top', 'bottom']}>
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.title, { color: colors.text }]}>
            Welcome to Expense Expert
          </Text>
          <Text style={[styles.subtitle, { color: colors.textMuted }]}>
            Set your currency & any pre-existing loans
          </Text>
        </View>
        <TouchableOpacity
          onPress={handleFinish}
          disabled={isFinishing}
          style={[styles.skipBtn, { backgroundColor: colors.surfaceSecondary }]}
        >
          <Text style={[styles.skipText, { color: colors.textSecondary }]}>Skip</Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.sectionTitle, { color: colors.text }]}>
            Currency Symbol
          </Text>
          <View style={styles.currencyRow}>
            {CURRENCY_OPTIONS.map((opt) => {
              const active = currencySymbol === opt.value;
              return (
                <TouchableOpacity
                  key={opt.label}
                  onPress={() => {
                    selectionTap();
                    setCurrencySymbol(opt.value);
                  }}
                  style={[
                    styles.currencyChip,
                    {
                      backgroundColor: active
                        ? colors.primaryLight
                        : colors.surfaceSecondary,
                      borderColor: active ? colors.primary : colors.border,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.currencyText,
                      { color: active ? colors.primaryText : colors.text },
                    ]}
                  >
                    {opt.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.sectionTitle, { color: colors.text, marginBottom: 10 }]}>
            Previous Loans (Optional)
          </Text>
          <PreviousLoansManager />
        </View>
      </ScrollView>

      <View
        style={[
          styles.footer,
          { backgroundColor: colors.background, borderTopColor: colors.border },
        ]}
      >
        <TouchableOpacity
          onPress={handleFinish}
          disabled={isFinishing}
          style={[
            styles.continueBtn,
            { backgroundColor: colors.primary, opacity: isFinishing ? 0.6 : 1 },
          ]}
        >
          <Text style={styles.continueText}>
            {isFinishing ? 'Finishing...' : 'Continue to Dashboard'}
          </Text>
        </TouchableOpacity>
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 10,
    gap: 12,
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
  },
  subtitle: {
    fontSize: 13,
    marginTop: 2,
  },
  skipBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
  },
  skipText: {
    fontSize: 13,
    fontWeight: '700',
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 32,
    gap: 16,
  },
  card: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 16,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 10,
  },
  currencyRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  currencyChip: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  currencyText: {
    fontSize: 13,
    fontWeight: '600',
  },
  footer: {
    padding: 16,
    borderTopWidth: 1,
  },
  continueBtn: {
    borderRadius: 16,
    paddingVertical: 15,
    alignItems: 'center',
  },
  continueText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
  },
});
