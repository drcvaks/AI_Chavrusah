import { useEffect } from 'react';
import { useLocalSearchParams } from 'expo-router';
import { useAuth } from '../../../../providers/AuthProvider';
import { LearningReader } from '../../../../components/LearningReader';
import { rememberLastSession } from '../../../../services/learning/quick-reader';

export default function SefariaSources() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { session } = useAuth();
  useEffect(() => {
    if (session?.user.id && id) void rememberLastSession(session.user.id, id);
  }, [session?.user.id, id]);
  return session ? <LearningReader key={`${session.user.id}:${id}`} actorId={session.user.id} sessionId={id} /> : null;
}
