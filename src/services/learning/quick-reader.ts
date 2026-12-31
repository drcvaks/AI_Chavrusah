import AsyncStorage from '@react-native-async-storage/async-storage';
import { createLearningSession, listSessions } from './index';
import type { DepthMode } from '../../domain/models';

const LAST_SESSION_PREFIX = 'last-reader-session:v1:';

export async function rememberLastSession(userId: string, sessionId: string) {
  try {
    await AsyncStorage.setItem(`${LAST_SESSION_PREFIX}${userId}`, sessionId);
  } catch {
    // Device-local convenience only; ignore storage failures.
  }
}

export async function getLastSessionId(userId: string): Promise<string | null> {
  try {
    return await AsyncStorage.getItem(`${LAST_SESSION_PREFIX}${userId}`);
  } catch {
    return null;
  }
}

/**
 * Resolves the session to open when a learner taps "Beis Midrash" / "Read".
 * Reuses their last opened session if it still exists, otherwise their latest
 * open session, otherwise creates a starter "Personal Learning" session.
 * All reads and writes go through the user's authenticated Supabase client.
 */
export async function resolveReaderSession(userId: string, defaultDepth: DepthMode = 'READING'): Promise<string> {
  const [sessions, lastId] = await Promise.all([listSessions(), getLastSessionId(userId)]);
  if (lastId && sessions.some(s => s.id === lastId)) return lastId;
  const open = sessions.find(s => !s.ended_at);
  if (open) return open.id;
  if (sessions[0]) return sessions[0].id;
  const created = await createLearningSession(userId, {
    title: 'Personal Learning',
    depth_mode: defaultDepth,
    context_type: 'OTHER',
    mesechta: '',
    daf: '',
    sefer: '',
    parsha: '',
    topic: '',
  });
  await rememberLastSession(userId, created.id);
  return created.id;
}
