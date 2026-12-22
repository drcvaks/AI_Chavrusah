import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ActivityIndicator, Modal, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider, useAuth } from '../providers/AuthProvider';
import { configurationError } from '../lib/supabase';
import { signOut } from '../services/auth';
import { Button, Heading, Notice, Screen, colors } from '../components/ui';

function Navigation() {
  const { session, profile, loading, profileVerified, error, refreshProfile } = useAuth();
  if (loading) return <Screen><ActivityIndicator size="large" color={colors.ink} /><Notice>Opening your workspace…</Notice></Screen>;
  if ((error && !profile) || (session && !profile)) return <Screen>
    <Heading>Let’s reconnect</Heading><Notice error>{error ?? 'Your profile is unavailable.'}</Notice>
    <Button title="Try again" onPress={() => { void refreshProfile(); }} />
    {session && <Button title="Sign out" secondary onPress={() => { void signOut().catch(() => refreshProfile()); }} />}
  </Screen>;
  return <View style={{ flex: 1 }}>
    {error && <View style={{ padding: 12, backgroundColor: colors.paper }}>
      <Notice error>Your account details couldn’t be refreshed. Check your connection and try again.</Notice>
      <Button title="Retry account refresh" secondary onPress={() => { void refreshProfile(); }} />
    </View>}
    <Stack screenOptions={{ headerShown: false }}>
    <Stack.Protected guard={!session}><Stack.Screen name="(auth)" /></Stack.Protected>
    <Stack.Protected guard={!!session && !!profile}><Stack.Screen name="(app)" /></Stack.Protected>
    <Stack.Screen name="+not-found" />
    </Stack>
    <Modal transparent visible={!!session&&!!profile&&!profileVerified&&!error} animationType="none"><View style={{flex:1,backgroundColor:'#F7F4EDDD',justifyContent:'center',alignItems:'center'}}><ActivityIndicator size="large" color={colors.ink}/><Notice>Checking your account…</Notice></View></Modal>
  </View>;
}

export default function RootLayout() {
  return <SafeAreaProvider><StatusBar style="dark" />
    {configurationError ? <Screen><Heading>Connect your workspace</Heading><Notice error>{configurationError}</Notice></Screen>
      : <AuthProvider><Navigation /></AuthProvider>}
  </SafeAreaProvider>;
}
