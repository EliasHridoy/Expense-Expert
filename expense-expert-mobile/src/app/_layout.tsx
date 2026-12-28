import React, { useEffect, useState } from 'react';
import { Platform, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ThemeProvider, useTheme } from '../theme/ThemeContext';
import { SettingsProvider } from '../context/SettingsContext';
import { ToastProvider } from '../context/ToastContext';
import { AuthProvider, useAuth } from '../context/AuthContext';
import { CategoryProvider } from '../context/CategoryContext';
import { MonthProvider } from '../context/MonthContext';
import { LoadingView } from '../components/LoadingView';
import { UserProfile } from '../models/income.model';
import { subscribeProfile } from '../services/profileService';

const MAX_WEB_WIDTH = 520;

function RootNavigator() {
  const { user, isAuthenticated, isLoading } = useAuth();
  const { isDark, colors } = useTheme();
  const { width } = useWindowDimensions();
  const segments = useSegments();
  const router = useRouter();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [profileLoaded, setProfileLoaded] = useState(false);

  const isWideWeb = Platform.OS === 'web' && width > MAX_WEB_WIDTH;

  const renderWebShell = (content: React.ReactNode) => {
    if (Platform.OS !== 'web') return content;
    return (
      <View
        style={[
          styles.webOuter,
          { backgroundColor: isWideWeb ? colors.surfaceSecondary : colors.background },
        ]}
      >
        <View
          style={[
            styles.webInner,
            { backgroundColor: colors.background },
            isWideWeb && {
              borderLeftWidth: 1,
              borderRightWidth: 1,
              borderColor: colors.border,
            },
          ]}
        >
          {content}
        </View>
      </View>
    );
  };

  useEffect(() => {
    if (!user) {
      setProfile(null);
      setProfileLoaded(false);
      return;
    }
    setProfileLoaded(false);
    return subscribeProfile(user.uid, (p) => {
      setProfile(p);
      setProfileLoaded(true);
    });
  }, [user]);

  useEffect(() => {
    if (isLoading || (isAuthenticated && !profileLoaded)) return;
    const inAuthGroup = segments[0] === '(auth)';
    const inOnboarding = segments[0] === 'onboarding';
    if (!isAuthenticated && !inAuthGroup) {
      router.replace('/(auth)/login');
    } else if (isAuthenticated && profile?.onboardingCompleted === false && !inOnboarding) {
      router.replace('/onboarding');
    } else if (
      isAuthenticated &&
      profile?.onboardingCompleted !== false &&
      (inAuthGroup || inOnboarding)
    ) {
      router.replace('/(tabs)');
    }
  }, [isAuthenticated, isLoading, profileLoaded, profile, segments, router]);

  if (isLoading || (isAuthenticated && !profileLoaded)) {
    return renderWebShell(<LoadingView message="Loading Expense Expert..." />);
  }

  return renderWebShell(
    <>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.background },
        }}
      >
        <Stack.Screen name="(auth)" />
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="onboarding" />
        <Stack.Screen name="previous-loans" />
        <Stack.Screen name="expense/new" options={{ presentation: 'modal' }} />
        <Stack.Screen name="expense/[id]" />
        <Stack.Screen name="expense/[id]/edit" options={{ presentation: 'modal' }} />
        <Stack.Screen name="shopping/index" />
        <Stack.Screen name="shopping/new" />
        <Stack.Screen name="shopping/[id]" />
        <Stack.Screen name="drafts/index" />
        <Stack.Screen name="drafts/new" options={{ presentation: 'modal' }} />
        <Stack.Screen name="drafts/[id]" />
        <Stack.Screen name="drafts/[id]/edit" options={{ presentation: 'modal' }} />
        <Stack.Screen name="savings/account-form" options={{ presentation: 'modal' }} />
        <Stack.Screen name="savings/goal-form" options={{ presentation: 'modal' }} />
        <Stack.Screen name="savings/history" />
      </Stack>
    </>
  );
}

const styles = StyleSheet.create({
  webOuter: {
    flex: 1,
    width: '100%',
    alignItems: 'center',
  },
  webInner: {
    flex: 1,
    width: '100%',
    maxWidth: MAX_WEB_WIDTH,
    overflow: 'hidden',
  },
});

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <SettingsProvider>
          <ToastProvider>
            <AuthProvider>
              <CategoryProvider>
                <MonthProvider>
                  <RootNavigator />
                </MonthProvider>
              </CategoryProvider>
            </AuthProvider>
          </ToastProvider>
        </SettingsProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
