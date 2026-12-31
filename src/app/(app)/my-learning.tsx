import { useContentDimensions } from '../../components/ContentViewport';
import { useCallback, useState } from 'react';
import { router, useFocusEffect } from 'expo-router';
import { Text, View } from 'react-native';
import { listNotes } from '../../services/notes';
import { listSessions } from '../../services/learning';
import { requireSupabase } from '../../lib/supabase';
import { facetLabels, facetTypes, formatTime, type LearningNote, type LearningSession, type NoteFacet } from '../../domain/learning';
import type { FacetType } from '../../domain/models';
import { messageOf } from '../../services/auth/controller';
import { Button, Card, colors, CompactButton, Field, Notice, Paragraph, Screen } from '../../components/ui';
import { Choice, SectionTitle } from '../../components/learning-ui';

export default function MyLearning() {
  const { width } = useContentDimensions();
  const wide = width >= 920;

  const [sessions, setSessions] = useState<LearningSession[]>([]);
  const [notes, setNotes] = useState<LearningNote[]>([]);
  const [facets, setFacets] = useState<(NoteFacet & { note_id: string })[]>([]);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('');
  const [filterType, setFilterType] = useState<FacetType>('DOMAIN');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      setLoading(true);
      setError(null);
      void Promise.all([
        listSessions(),
        listNotes(),
        requireSupabase().from('note_facets').select('*'),
      ])
        .then(([allSessions, allNotes, allFacets]) => {
          if (allFacets.error) throw allFacets.error;
          if (active) {
            setSessions(allSessions);
            setNotes(allNotes);
            setFacets(allFacets.data as (NoteFacet & { note_id: string })[]);
          }
        })
        .catch(failure => { if (active) setError(messageOf(failure)); })
        .finally(() => { if (active) setLoading(false); });
      return () => { active = false; };
      // A retry token intentionally restarts the focused request.
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [retry]),
  );

  const query = search.trim().toLowerCase();
  const facetQuery = filter.trim().toLowerCase();
  const visibleNotes = notes.filter(
    note =>
      (!query || `${note.title} ${note.author_thesis}`.toLowerCase().includes(query)) &&
      (!facetQuery ||
        facets.some(
          facet =>
            facet.note_id === note.id &&
            facet.facet_type === filterType &&
            facet.facet_value.toLowerCase().includes(facetQuery),
        )),
  );

  return (
    <Screen maxWidth={1120}>
      {/* Compact Action Bar */}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <View>
          <Text style={{ fontSize: 22, fontWeight: '800', color: colors.ink }}>Return to your ideas.</Text>
          <Text style={{ fontSize: 13, color: colors.muted }}>
            {sessions.length} session{sessions.length === 1 ? '' : 's'} · {notes.length} note{notes.length === 1 ? '' : 's'}
          </Text>
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          <CompactButton title="+ New session" variant="primary" onPress={() => router.push('/sessions/new')} />
          <CompactButton title="+ New note" variant="outline" onPress={() => router.push('/notes/new')} />
          <CompactButton title="Source sheets" variant="tint" onPress={() => router.push('/source-sheets')} />
        </View>
      </View>

      {loading ? (
        <Paragraph>Loading your library…</Paragraph>
      ) : (
        <View style={{ flexDirection: wide ? 'row' : 'column', gap: 18, alignItems: 'flex-start' }}>
          {/* Sessions Column */}
          <View style={{ flex: 1, width: wide ? undefined : '100%', gap: 12 }}>
            <SectionTitle>Sessions ({sessions.length})</SectionTitle>
            {sessions.map(item => (
              <Card key={item.id} style={{ padding: 16, gap: 10 }}>
                <View style={{ gap: 3 }}>
                  <Text style={{ fontSize: 16, fontWeight: '700', color: colors.ink }}>{item.title}</Text>
                  <Text style={{ fontSize: 13, color: colors.muted }}>
                    {[item.mesechta, item.daf, item.topic].filter(Boolean).join(' · ') || 'Open learning'}
                  </Text>
                  <Text style={{ fontSize: 12, color: colors.subtle }}>
                    {item.depth_mode === 'READING' ? 'Reading' : 'Be’iyun'} · {item.ended_at ? 'Ended' : 'Open'}
                  </Text>
                </View>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                  <CompactButton
                    title="Read sources"
                    variant="primary"
                    onPress={() => router.push({ pathname: '/sessions/[id]/library', params: { id: item.id } })}
                  />
                  <CompactButton
                    title="Open session"
                    onPress={() => router.push({ pathname: '/sessions/[id]', params: { id: item.id } })}
                  />
                </View>
              </Card>
            ))}
            {!sessions.length && <Paragraph>No learning sessions yet.</Paragraph>}
          </View>

          {/* Notes Column */}
          <View style={{ flex: 1.2, width: wide ? undefined : '100%', gap: 12 }}>
            <SectionTitle>Notes ({visibleNotes.length})</SectionTitle>
            <Card style={{ padding: 16, gap: 10 }}>
              <Field label="Search title or thesis" value={search} onChangeText={setSearch} />
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                {facetTypes.map(type => (
                  <Choice key={type} label={facetLabels[type]} selected={filterType === type} onPress={() => setFilterType(type)} />
                ))}
              </View>
              <Field label="Filter by facet value" value={filter} onChangeText={setFilter} placeholder="For example: Halacha" />
            </Card>

            {visibleNotes.map(note => (
              <Card key={note.id} style={{ padding: 16, gap: 8 }}>
                <Text style={{ fontSize: 16, fontWeight: '700', color: colors.ink }}>{note.title}</Text>
                {!!note.author_thesis && <Paragraph>{note.author_thesis}</Paragraph>}
                <Text style={{ fontSize: 12, color: colors.subtle }}>
                  {note.author_display_name} · updated {formatTime(note.updated_at)}
                </Text>
                <View style={{ flexDirection: 'row' }}>
                  <CompactButton
                    title="Open note"
                    onPress={() => router.push({ pathname: '/notes/[id]', params: { id: note.id } })}
                  />
                </View>
              </Card>
            ))}
            {!visibleNotes.length && (
              <Paragraph>{notes.length ? 'No notes match this search.' : 'No notes yet. Start with a session or write a topic note.'}</Paragraph>
            )}
          </View>
        </View>
      )}

      {error && (
        <>
          <Notice error>{error}</Notice>
          <Button title="Try again" onPress={() => setRetry(value => value + 1)} />
        </>
      )}
    </Screen>
  );
}
