import { useContentDimensions } from '../../components/ContentViewport';
import { useCallback, useState } from 'react';
import { router, useFocusEffect } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import { useAuth } from '../../providers/AuthProvider';
import { listSessions } from '../../services/learning';
import { listNotes } from '../../services/notes';
import { listSourceSheets } from '../../services/source-sheets';
import { getLastSessionId, resolveReaderSession } from '../../services/learning/quick-reader';
import { contextLabels, formatTime, type ContextType, type LearningNote, type LearningSession } from '../../domain/learning';
import type { SheetSummary } from '../../domain/source-sheets';
import { Button, Card, colors, CompactButton, Notice, Paragraph, Screen } from '../../components/ui';

export default function Home() {
  const { session, profile, isAdmin } = useAuth();
  const actorId=session?.user.id;
  const { width } = useContentDimensions();
  const wide = width >= 900;

  const [lastSessionId,setLastSessionId]=useState<string|null>(null);
  const [sessions, setSessions] = useState<LearningSession[]>([]);
  const [notes, setNotes] = useState<LearningNote[]>([]);
  const [sheets, setSheets] = useState<SheetSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [opening, setOpening] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      setLoading(true);setError(null);
      void Promise.all([
        listSessions(),
        listNotes(),
        listSourceSheets(),
        actorId?getLastSessionId(actorId):Promise.resolve(null),
      ]).then(([allSessions, allNotes, allSheets, lastId]) => {
        if (active) {
          setLastSessionId(lastId);
          setSessions(allSessions);
          setNotes(allNotes);
          setSheets(allSheets);
          setLoading(false);
        }
      }).catch(failure=>{if(active){setError(failure instanceof Error?failure.message:'Could not load your dashboard.');setLoading(false);}});
      return () => { active = false; };
    }, [actorId]),
  );

  const latestSession = sessions.find(s=>s.id===lastSessionId) ?? sessions.find(s => !s.ended_at) ?? sessions[0] ?? null;

  async function continueLearning() {
    if (!session || opening) return;
    setOpening(true);
    setError(null);
    try {
      const targetId = await resolveReaderSession(session.user.id, profile?.default_depth_mode ?? 'READING');
      router.push({ pathname: '/sessions/[id]/library', params: { id: targetId } });
    } catch {
      setError('Could not open the reading workspace right now. Please try again.');
    } finally {
      setOpening(false);
    }
  }

  return (
    <Screen maxWidth={1120}>
      {/* Hero Banner Card (mySCP-inspired deep navy with warm gold accent) */}
      <View
        style={{
          backgroundColor: colors.ink,
          borderRadius: 16,
          padding: wide ? 28 : 20,
          gap: 16,
          flexDirection: wide ? 'row' : 'column',
          alignItems: wide ? 'center' : 'stretch',
          justifyContent: 'space-between',
        }}
      >
        <View style={{ flex: 1, gap: 10 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <View style={{ backgroundColor: '#E8B866', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 }}>
              <Text style={{ color: colors.ink, fontSize: 11, fontWeight: '800', letterSpacing: 0.4 }}>
                {latestSession ? 'CONTINUE LEARNING' : 'WELCOME'}
              </Text>
            </View>
            <Text style={{ color: '#C6D4E1', fontSize: 12.5, fontWeight: '600' }}>
              {profile?.display_name ?? 'Learner'} · Approved Library
            </Text>
          </View>

          <Text style={{ color: colors.white, fontSize: wide ? 26 : 22, fontWeight: '800', letterSpacing: -0.3 }}>
            {latestSession ? latestSession.title : 'Open your Beis Midrash.'}
          </Text>

          <Text style={{ color: '#CBD8E4', fontSize: 14, lineHeight: 21, maxWidth: 600 }}>
            {latestSession
              ? `${contextLabels[latestSession.context_type as ContextType]} · ${latestSession.depth_mode === 'READING' ? 'Reading' : 'Be’iyun'}${[latestSession.mesechta, latestSession.daf, latestSession.sefer, latestSession.parsha, latestSession.topic].filter(Boolean).length ? ' · ' + [latestSession.mesechta, latestSession.daf, latestSession.sefer, latestSession.parsha, latestSession.topic].filter(Boolean).join(' ') : ''}`
              : 'Browse admin-approved primary texts and commentaries, open multiple tabs side by side, and save your own insights and source sheets.'}
          </Text>

          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, paddingTop: 4 }}>
            <Button title={opening ? 'Opening…' : latestSession ? 'Continue Reading' : 'Open Reader'} variant='gold' disabled={opening} onPress={() => { void continueLearning(); }} />
            <Button accessibilityLabel="Open My Learning" title='My Learning' variant='secondary' onPress={() => router.push('/my-learning')} />
            <Pressable accessibilityRole='button' onPress={() => router.push('/source-sheets')} style={({ pressed }) => ({ minHeight: 44, backgroundColor: pressed ? '#FFFFFF2B' : '#FFFFFF18', borderWidth: 1, borderColor: '#FFFFFF38', paddingHorizontal: 18, paddingVertical: 10, borderRadius: 11, alignItems: 'center', justifyContent: 'center', transform: pressed ? [{ scale: 0.985 }] : undefined })}>
              <Text style={{ color: colors.white, fontSize: 14, fontWeight: '600' }}>Source Sheets</Text>
            </Pressable>
          </View>
        </View>

        {wide && (
          <View
            style={{
              backgroundColor: '#FFFFFF12',
              borderWidth: 1,
              borderColor: '#FFFFFF24',
              borderRadius: 14,
              padding: 18,
              minWidth: 170,
              gap: 4,
            }}
          >
            <Text style={{ fontSize: 10.5, fontWeight: '700', letterSpacing: 1, color: '#C6D4E1', textTransform: 'uppercase' }}>
              Saved Work
            </Text>
            <Text style={{ fontSize: 30, fontWeight: '800', color: colors.white }}>
              {loading ? '–' : sessions.length}
            </Text>
            <Text style={{ fontSize: 12, color: '#CBD8E4' }}>
              learning session{sessions.length === 1 ? '' : 's'}
            </Text>
          </View>
        )}
      </View>

      {error && <Notice error>{error}</Notice>}

      {/* 3 Compact Stat Cards */}
      <View style={{ flexDirection: wide ? 'row' : 'column', gap: 12 }}>
        <StatCard
          label="Learning Sessions"
          value={loading ? '–' : String(sessions.length)}
          hint="Start or resume a session"
          onPress={() => router.push('/my-learning')}
        />
        <StatCard
          label="Personal Notes"
          value={loading ? '–' : String(notes.length)}
          hint="Versioned insights & theses"
          onPress={() => router.push('/my-learning')}
        />
        <StatCard
          label="Source Sheets"
          value={loading ? '–' : String(sheets.length)}
          hint="Printable approved collections"
          onPress={() => router.push('/source-sheets')}
        />
      </View>

      {/* Main 2-Column Content Row */}
      <View style={{ flexDirection: wide ? 'row' : 'column', gap: 16, alignItems: 'flex-start' }}>
        {/* Recent Sessions */}
        <Card style={{ flex: 1, width: wide ? undefined : '100%' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <View>
              <Text style={{ fontSize: 17, fontWeight: '700', color: colors.ink }}>Recent Sessions</Text>
              <Text style={{ fontSize: 12.5, color: colors.muted }}>Jump straight into reading or view notes</Text>
            </View>
            <CompactButton title="+ New" variant="tint" onPress={() => router.push('/sessions/new')} />
          </View>

          {loading ? (
            <Paragraph>Loading sessions…</Paragraph>
          ) : !sessions.length ? (
            <View style={{ paddingVertical: 8, gap: 10 }}>
              <Paragraph>No learning sessions yet. Open the Reader to begin automatically, or create a focused session.</Paragraph>
            </View>
          ) : (
            <View style={{ gap: 8 }}>
              {sessions.slice(0, 4).map(item => (
                <View
                  key={item.id}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10,
                    padding: 12,
                    borderRadius: 11,
                    borderWidth: 1,
                    borderColor: colors.line,
                    backgroundColor: colors.paper,
                  }}
                >
                  <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                    <Text numberOfLines={1} style={{ fontSize: 14, fontWeight: '700', color: colors.ink }}>
                      {item.title}
                    </Text>
                    <Text numberOfLines={1} style={{ fontSize: 12, color: colors.muted }}>
                      {item.depth_mode === 'READING' ? 'Reading' : 'Be’iyun'} · {item.ended_at ? 'Ended' : 'Open'} · {formatTime(item.started_at)}
                    </Text>
                  </View>
                  <View style={{ flexDirection: 'row', gap: 6 }}>
                    <CompactButton
                      title="Read"
                      variant="primary"
                      onPress={() => router.push({ pathname: '/sessions/[id]/library', params: { id: item.id } })}
                    />
                    <CompactButton
                      title="Details"
                      onPress={() => router.push({ pathname: '/sessions/[id]', params: { id: item.id } })}
                    />
                  </View>
                </View>
              ))}
            </View>
          )}
        </Card>

        {/* Right Column: Recent Notes + Admin Quick Card */}
        <View style={{ flex: 1, width: wide ? undefined : '100%', gap: 16 }}>
          <Card>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <View>
                <Text style={{ fontSize: 17, fontWeight: '700', color: colors.ink }}>Recent Notes</Text>
                <Text style={{ fontSize: 12.5, color: colors.muted }}>Your ideas, preserved across versions</Text>
              </View>
              <CompactButton title="+ Note" variant="tint" onPress={() => router.push('/notes/new')} />
            </View>

            {loading ? (
              <Paragraph>Loading notes…</Paragraph>
            ) : !notes.length ? (
              <Paragraph>No notes yet. Capture your thesis or questions as you learn.</Paragraph>
            ) : (
              <View style={{ gap: 8 }}>
                {notes.slice(0, 4).map(note => (
                  <Pressable
                    key={note.id}
                    accessibilityRole="button"
                    onPress={() => router.push({ pathname: '/notes/[id]', params: { id: note.id } })}
                    style={({ pressed }) => ({
                      padding: 12,
                      borderRadius: 11,
                      borderWidth: 1,
                      borderColor: colors.line,
                      backgroundColor: pressed ? colors.tint : colors.paper,
                      gap: 3,
                    })}
                  >
                    <Text numberOfLines={1} style={{ fontSize: 14, fontWeight: '700', color: colors.ink }}>
                      {note.title}
                    </Text>
                    <Text numberOfLines={1} style={{ fontSize: 12, color: colors.muted }}>
                      {note.author_thesis || `Updated ${formatTime(note.updated_at)}`}
                    </Text>
                  </Pressable>
                ))}
              </View>
            )}
          </Card>

          {isAdmin && (
            <Card style={{ backgroundColor: colors.accentSoft, borderColor: colors.accentBorder }}>
              <View style={{ gap: 4 }}>
                <Text style={{ fontSize: 11, fontWeight: '800', letterSpacing: 1, color: colors.accent, textTransform: 'uppercase' }}>
                  Global Admin
                </Text>
                <Text style={{ fontSize: 16, fontWeight: '700', color: colors.ink }}>Source Stewardship</Text>
                <Text style={{ fontSize: 13, color: colors.muted, lineHeight: 19 }}>
                  Approve which Sefaria works and editions learners can access.
                </Text>
              </View>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                <CompactButton title="Open Source Library" variant="primary" onPress={() => router.push('/source-library')} />
                <CompactButton title="Global Policy" onPress={() => router.push('/admin')} />
              </View>
            </Card>
          )}
        </View>
      </View>
    </Screen>
  );
}

function StatCard({ label, value, hint, onPress }: { label: string; value: string; hint: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => ({
        flex: 1,
        backgroundColor: pressed ? colors.tint : colors.white,
        borderRadius: 14,
        borderWidth: 1,
        borderColor: colors.line,
        padding: 18,
        gap: 4,
      })}
    >
      <Text style={{ fontSize: 12.5, fontWeight: '600', color: colors.muted }}>{label}</Text>
      <Text style={{ fontSize: 28, fontWeight: '800', color: colors.ink }}>{value}</Text>
      <Text style={{ fontSize: 12, color: colors.subtle }}>{hint}</Text>
    </Pressable>
  );
}
