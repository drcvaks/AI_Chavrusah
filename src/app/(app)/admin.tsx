import { useContentDimensions } from '../../components/ContentViewport';
import { Redirect, router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useAuth } from '../../providers/AuthProvider';
import { getSourcePolicies, saveSourcePolicy } from '../../services/sources';
import { sourceScopes, sourceStates, type PolicyConfiguration, type SourceRule, type SourceScope, type SourceState } from '../../domain/sources';
import { messageOf } from '../../services/auth/controller';
import { Choice, SectionTitle } from '../../components/learning-ui';
import { Button, Card, colors, CompactButton, Field, Notice, Paragraph, Screen } from '../../components/ui';

export default function Admin() {
  const { isAdmin, keepAdminScreen } = useAuth();
  const { width } = useContentDimensions();
  const wide = width >= 920;

  const [configuration, setConfiguration] = useState<PolicyConfiguration | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [scope, setScope] = useState<SourceScope>('WORK');
  const [key, setKey] = useState('');
  const [state, setState] = useState<SourceState>('APPROVED');
  const [reason, setReason] = useState('');
  const [showDevTools, setShowDevTools] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [reload, setReload] = useState(0);

  useFocusEffect(
    useCallback(() => {
      if (!isAdmin) return;
      let active = true;
      void getSourcePolicies()
        .then(data => { if (active) setConfiguration(data); })
        .catch(failure => { if (active) setError(messageOf(failure)); });
      return () => { active = false; };
      // A reload token intentionally refreshes the server revision without clearing a draft.
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isAdmin, reload]),
  );

  function edit(rule: SourceRule) {
    setEditing(rule.id);
    setScope(rule.scope_type as SourceScope);
    setKey(rule.scope_key);
    setState(rule.state as SourceState);
    setReason(rule.reason);
    setNotice(null);
  }

  function reset() {
    setEditing(null);
    setScope('WORK');
    setKey('');
    setState('APPROVED');
    setReason('');
  }

  async function save(retire = false) {
    if (!configuration) return;
    setBusy(true); setError(null); setNotice(null);
    try {
      await saveSourcePolicy(editing, configuration.revision, scope, key, retire ? null : state, reason);
      setConfiguration(await getSourcePolicies());
      reset();
      setNotice(retire ? 'Rule retired. Its audit history is preserved.' : 'Global source policy saved.');
    } catch (failure) {
      setError(messageOf(failure));
    } finally {
      setBusy(false);
    }
  }

  if (!keepAdminScreen) return <Redirect href="/" />;

  return (
    <Screen maxWidth={1120}>
      {/* Top Action Bar */}
      <Card style={{ padding: 16 }}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <View style={{ flex: 1, minWidth: 220, gap: 3 }}>
            <Text style={{ fontSize: 18, fontWeight: '800', color: colors.ink }}>Global Source Policy</Text>
            <Text style={{ fontSize: 13, color: colors.muted, lineHeight: 19 }}>
              Any matching EXCLUDED rule wins. Otherwise: version → work → author → category. No rule means deny.
            </Text>
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            <Button title="Open Source Library" variant="gold" onPress={() => router.push('/source-library')} />
            <CompactButton title="Reload policies" disabled={busy} onPress={() => { setError(null); setReload(v => v + 1); }} />
          </View>
        </View>
      </Card>

      {notice && <Notice>{notice}</Notice>}
      {error && <Notice error>{error}</Notice>}

      {/* 2-Column Split: Form | Active Rules */}
      <View style={{ flexDirection: wide ? 'row' : 'column', gap: 16, alignItems: 'flex-start' }}>
        {/* Left: Create / Edit Rule */}
        <Card style={{ width: wide ? 400 : '100%', padding: 18, gap: 14 }}>
          <SectionTitle>{editing ? 'Edit rule' : 'Create policy rule'}</SectionTitle>

          <View style={{ gap: 6 }}>
            <Text style={{ fontSize: 12.5, fontWeight: '600', color: colors.muted }}>Scope type</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {sourceScopes.map(value => (
                <Choice key={value} label={value} selected={scope === value} disabled={busy || !!editing} onPress={() => setScope(value)} />
              ))}
            </View>
          </View>

          <Field
            label="Scope key"
            value={key}
            onChangeText={setKey}
            maxLength={300}
            autoCapitalize="none"
            editable={!busy && !editing}
            placeholder="e.g. work or category key"
          />

          <View style={{ gap: 6 }}>
            <Text style={{ fontSize: 12.5, fontWeight: '600', color: colors.muted }}>Policy state</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {sourceStates.map(value => (
                <Choice key={value} label={value} selected={state === value} disabled={busy} onPress={() => setState(value)} />
              ))}
            </View>
          </View>

          <Field label="Reason (optional)" value={reason} onChangeText={setReason} editable={!busy} placeholder="Audit note for this rule…" />

          <View style={{ gap: 8 }}>
            <Button title={busy ? 'Saving…' : editing ? 'Save replacement rule' : 'Save policy rule'} disabled={busy || !configuration} onPress={() => { void save(); }} />
            {editing && (
              <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
                <CompactButton title="Retire rule" variant="danger" disabled={busy} onPress={() => { void save(true); }} />
                <CompactButton title="Cancel" disabled={busy} onPress={reset} />
              </View>
            )}
          </View>

          <Text style={{ fontSize: 12, color: colors.subtle, lineHeight: 17 }}>
            Retiring preserves audit history. Remaining rules or default denial apply.
          </Text>
        </Card>

        {/* Right: Active Global Rules */}
        <View style={{ flex: 1, width: wide ? undefined : '100%', gap: 12 }}>
          <SectionTitle>Active global rules ({configuration?.rules.length ?? 0})</SectionTitle>
          {!configuration?.rules.length ? (
            <Card style={{ padding: 18 }}>
              <Paragraph>No explicit global rules yet. Use Source Library to approve real works and editions.</Paragraph>
            </Card>
          ) : (
            <View style={{ gap: 10 }}>
              {configuration.rules.map(rule => (
                <Card key={rule.id} style={{ padding: 15, gap: 8 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                    <Text style={{ fontSize: 15, fontWeight: '700', color: colors.ink, flex: 1 }}>{rule.scope_key}</Text>
                    <RuleBadge state={rule.state} />
                  </View>
                  <Text style={{ fontSize: 12.5, color: colors.muted }}>
                    {rule.scope_type} · Rev {rule.revision} · {rule.admin_display_name}
                  </Text>
                  <Text style={{ fontSize: 13, color: rule.reason ? colors.ink : colors.subtle }}>
                    {rule.reason || 'No reason recorded.'}
                  </Text>
                  <View style={{ flexDirection: 'row' }}>
                    <CompactButton title="Edit rule" disabled={busy} onPress={() => edit(rule)} />
                  </View>
                </Card>
              ))}
            </View>
          )}
        </View>
      </View>

      {/* Collapsible Developer / Testing Reference */}
      <Card style={{ padding: 14, gap: 10 }}>
        <Pressable
          accessibilityRole="button"
          onPress={() => setShowDevTools(x => !x)}
          style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}
        >
          <Text style={{ fontSize: 13.5, fontWeight: '700', color: colors.muted }}>
            {showDevTools ? '▾' : '▸'} Developer testing fixtures (mock keys)
          </Text>
          <Text style={{ fontSize: 11.5, color: colors.subtle }}>Synthetic test data</Text>
        </Pressable>
        {showDevTools && (
          <View style={{ gap: 6, paddingTop: 4, borderTopWidth: 1, borderColor: colors.line }}>
            <Paragraph>Synthetic fixtures only — not Torah sources.</Paragraph>
            <Text selectable style={{ fontSize: 12.5, color: colors.ink, lineHeight: 20 }}>
              Work keys: mock:work-a, mock:work-b, mock:work-c{'\n'}
              Category keys: mock, mock/reading, mock/commentary{'\n'}
              Author keys: mock:author-a, mock:author-b, mock:author-c{'\n'}
              Version keys: mock:edition-a, mock:edition-b, mock:edition-c
            </Text>
          </View>
        )}
      </Card>
    </Screen>
  );
}

function RuleBadge({ state }: { state: string }) {
  const palette =
    state === 'APPROVED'
      ? { bg: '#EBF5EE', border: '#C8E2CF', text: '#1E5B36' }
      : state === 'ON_REQUEST'
        ? { bg: colors.accentSoft, border: colors.accentBorder, text: colors.accent }
        : { bg: colors.dangerSoft, border: colors.dangerBorder, text: colors.error };
  return (
    <View style={{ backgroundColor: palette.bg, borderWidth: 1, borderColor: palette.border, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3 }}>
      <Text style={{ color: palette.text, fontSize: 11, fontWeight: '800', letterSpacing: 0.4 }}>{state}</Text>
    </View>
  );
}
