import React, { useEffect } from 'react';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ThemeProvider, useTheme } from '../theme/ThemeContext';
import { SettingsProvider } from '../context/SettingsContext';
import { ToastProvider } from '../context/ToastContext';
import { AuthProvider, useAuth } from '../context/AuthContext';
import { CategoryProvider } from '../context/CategoryContext';
import { LoadingView } from '../components/LoadingView';

function RootNavigator() {
  const { isAuthenticated, isLoading } = useAuth();
  const { isDark, colors } = useTheme();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (isLoading) return;
    const inAuthGroup = segments[0] === '(auth)';
    if (!isAuthenticated && !inAuthGroup) {
      router.replace('/(auth)/login');
    } else if (isAuthenticated && inAuthGroup) {
      router.replace('/(tabs)');
    }
  }, [isAuthenticated, isLoading, segments, router]);

  if (isLoading) {
    return <LoadingView message="Loading Expense Expert..." />;
  }

  return (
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

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <SettingsProvider>
          <ToastProvider>
            <AuthProvider>
              <CategoryProvider>
                <RootNavigator />
              </CategoryProvider>
            </AuthProvider>
          </ToastProvider>
        </SettingsProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
