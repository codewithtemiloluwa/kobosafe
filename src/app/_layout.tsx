import React, { Suspense, useEffect } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { Stack, useRouter, useSegments } from 'expo-router';
import { SQLiteProvider } from 'expo-sqlite';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { BudgetStateProvider, useBudgetState } from '@/db/BudgetProvider';
import { migrateDbIfNeeded } from '@/db/repository';
import { DATABASE_NAME } from '@/db/schema';
import { Colors } from '@/theme/tokens';

function LoadingFallback() {
  return (
    <View style={styles.fallback}>
      <ActivityIndicator size="large" color={Colors.primary} />
      <Text style={styles.fallbackText}>Loading KoboSafe...</Text>
    </View>
  );
}

function RootNavigator() {
  const { loading, onboardingCompleted } = useBudgetState();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (loading) {
      return;
    }
    const inOnboarding = segments[0] === 'onboarding';
    if (!onboardingCompleted && !inOnboarding) {
      router.replace('/onboarding');
    } else if (onboardingCompleted && inOnboarding) {
      router.replace('/(tabs)');
    }
  }, [loading, onboardingCompleted, segments, router]);

  if (loading) {
    return <LoadingFallback />;
  }

  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: Colors.surface },
        headerTintColor: Colors.textPrimary,
        headerTitleStyle: { fontWeight: '800' },
        contentStyle: { backgroundColor: Colors.background },
      }}
    >
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen
        name="onboarding"
        options={{ headerShown: false, gestureEnabled: false }}
      />
      <Stack.Screen
        name="add-expense"
        options={{
          presentation: 'modal',
          headerShown: false,
        }}
      />
      <Stack.Screen
        name="edit-transaction/[id]"
        options={{
          presentation: 'modal',
          title: 'Edit Entry',
        }}
      />
      <Stack.Screen
        name="categories"
        options={{
          presentation: 'modal',
          title: 'Expense Categories',
        }}
      />
      <Stack.Screen
        name="privacy"
        options={{
          presentation: 'modal',
          title: 'Offline & Privacy',
        }}
      />
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <Suspense fallback={<LoadingFallback />}>
        <SQLiteProvider databaseName={DATABASE_NAME} onInit={migrateDbIfNeeded} useSuspense>
          <BudgetStateProvider>
            <RootNavigator />
          </BudgetStateProvider>
        </SQLiteProvider>
      </Suspense>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  fallback: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.background,
    gap: 12,
  },
  fallbackText: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.textSecondary,
  },
});
