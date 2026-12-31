import { Stack } from 'expo-router';
import { useAuth } from '../../providers/AuthProvider';
import { AppShell } from '../../components/AppShell';

export default function WorkspaceLayout() {
  const { session, keepAdminScreen } = useAuth();
  return (
    <AppShell key={session?.user.id}>
      <Stack screenOptions={{ headerShown: false, animation: 'fade' }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="my-learning" />
        <Stack.Screen name="settings" />
        <Stack.Screen name="source-sheets" />
        <Stack.Screen name="sessions/new" />
        <Stack.Screen name="sessions/[id]" />
        <Stack.Screen name="sessions/[id]/sources" />
        <Stack.Screen name="sessions/[id]/library" />
        <Stack.Screen name="notes/new" />
        <Stack.Screen name="notes/[id]" />
        <Stack.Screen name="notes/[id]/edit" />
        <Stack.Screen name="notes/[id]/history" />
        <Stack.Protected guard={keepAdminScreen}>
          <Stack.Screen name="admin" />
          <Stack.Screen name="source-library" />
        </Stack.Protected>
      </Stack>
    </AppShell>
  );
}
