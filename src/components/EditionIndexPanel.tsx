import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import type { EditionIndexStatus } from '../domain/library';
import { editionIndexStatus, requestEditionIndex } from '../services/library';
import { messageOf } from '../services/auth/controller';
import { colors, CompactButton, Notice } from './ui';

export function EditionIndexPanel() {
  const [status, setStatus] = useState<EditionIndexStatus | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const load = () => {
      void editionIndexStatus()
        .then(s => { if (active) setStatus(s); })
        .catch(e => { if (active) setError(messageOf(e)); });
    };
    load();
    const timer = setInterval(load, 15000);
    return () => { active = false; clearInterval(timer); };
  }, []);

  const refreshing = status ? status.queued + status.running : 0;

  return (
    <View
      style={{
        paddingHorizontal: 14,
        paddingVertical: 9,
        borderWidth: 1,
        borderColor: colors.line,
        backgroundColor: colors.white,
        borderRadius: 11,
        gap: 10,
        flexDirection: 'row',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'space-between',
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8, flex: 1, minWidth: 220 }}>
        <View
          style={{
            width: 8,
            height: 8,
            borderRadius: 4,
            backgroundColor: status?.failed ? colors.error : refreshing ? colors.gold : '#2B8A56',
          }}
        />
        <Text style={{ color: colors.ink, fontSize: 12.5, fontWeight: '600' }}>
          Shared edition index
        </Text>
        <Text style={{ color: colors.muted, fontSize: 12.5 }}>
          {status
            ? `${status.indexed} / ${status.total} indexed${refreshing ? ` · ${refreshing} refreshing` : ''}${status.failed ? ` · ${status.failed} need retry` : ''}`
            : 'Loading status…'}
        </Text>
      </View>

      <CompactButton
        title={busy ? 'Updating…' : 'Update index'}
        variant="ghost"
        disabled={busy}
        onPress={() => {
          setBusy(true);
          setError(null);
          void requestEditionIndex()
            .then(setStatus)
            .catch(e => setError(messageOf(e)))
            .finally(() => setBusy(false));
        }}
      />
      {error && (
        <View style={{ width: '100%' }}>
          <Notice error>{error}</Notice>
        </View>
      )}
    </View>
  );
}
