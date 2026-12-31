import { useState } from 'react';
import { Text, View } from 'react-native';
import type { EditionChoice, ShortlistSnapshot } from '../domain/library';
import { shortlistMatches } from '../domain/reader';
import { editionShortlist } from '../services/library';
import { messageOf } from '../services/auth/controller';
import { colors, CompactButton, Notice, Paragraph } from './ui';

export function EditionShortlist({
  workId,
  editions,
  onReview,
  onLoaded,
}: {
  workId: string;
  editions: EditionChoice[];
  onReview: (family: 'hebrew' | 'english', key: string) => void;
  onLoaded: (keys: string[]) => void;
}) {
  const [open, setOpen] = useState(false);
  const [snapshot, setSnapshot] = useState<ShortlistSnapshot | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function load(refresh = false) {
    setOpen(true);
    setBusy(true);
    setError(null);
    try {
      const result = await editionShortlist(workId, refresh);
      setSnapshot(result);
      onLoaded(shortlistMatches(result, editions).flatMap(e => (e.key ? [e.key] : [])));
    } catch (e) {
      setError(messageOf(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        <CompactButton
          title={open ? 'Hide TorahLM shortlist' : 'TorahLM shortlist'}
          variant={open ? 'tint' : 'outline'}
          disabled={busy}
          onPress={() => { if (snapshot) setOpen(x => !x); else void load(); }}
        />
        {open && (
          <CompactButton
            title={busy ? 'Refreshing…' : 'Refresh shortlist'}
            variant="ghost"
            disabled={busy}
            onPress={() => { void load(true); }}
          />
        )}
      </View>

      {open && (
        <View
          style={{
            backgroundColor: colors.white,
            borderRadius: 12,
            borderWidth: 1,
            borderColor: colors.line,
            padding: 14,
            gap: 10,
          }}
        >
          <View style={{ gap: 2 }}>
            <Text style={{ fontSize: 14, fontWeight: '700', color: colors.ink }}>TorahLM edition shortlist</Text>
            <Text style={{ fontSize: 12.5, color: colors.muted }}>
              Suggested starting point only. Inclusion does not grant permission.
            </Text>
          </View>

          {busy && <Paragraph>Loading edition metadata…</Paragraph>}
          {error && <Notice error>{error}</Notice>}

          {snapshot && (
            <>
              <Text style={{ fontSize: 11.5, color: colors.subtle }}>
                Observed {new Date(snapshot.observed_at).toLocaleString()} · {snapshot.data.source_url}
              </Text>
              {snapshot.data.status === 'NOT_LISTED' ? (
                <Notice>This work is not listed in the current TorahLM metadata.</Notice>
              ) : (
                <View style={{ gap: 8 }}>
                  {shortlistMatches(snapshot, editions).map((candidate, i) => (
                    <View
                      key={i}
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        flexWrap: 'wrap',
                        gap: 10,
                        padding: 10,
                        borderRadius: 9,
                        backgroundColor: colors.paper,
                        borderWidth: 1,
                        borderColor: colors.line,
                      }}
                    >
                      <View style={{ flex: 1, minWidth: 180, gap: 2 }}>
                        <Text style={{ fontSize: 13.5, fontWeight: '700', color: colors.ink }}>{candidate.title}</Text>
                        <Text style={{ fontSize: 12, color: colors.muted }}>
                          {candidate.family} · {candidate.license} ·{' '}
                          {candidate.status === 'MATCHED'
                            ? 'Exact match'
                            : candidate.status === 'AMBIGUOUS'
                              ? 'Ambiguous — review manually'
                              : 'Not in Sefaria metadata'}
                        </Text>
                      </View>
                      {candidate.key && (
                        <CompactButton
                          title="Review in reader"
                          variant="primary"
                          onPress={() => onReview(candidate.family, candidate.key!)}
                        />
                      )}
                    </View>
                  ))}
                </View>
              )}
            </>
          )}
        </View>
      )}
    </View>
  );
}
