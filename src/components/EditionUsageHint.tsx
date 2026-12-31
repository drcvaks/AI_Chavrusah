import { Text, View } from 'react-native';
import type { EditionChoice } from '../domain/library';
import { editionUsageLabel } from '../domain/edition-hints';

export function EditionUsageHint({ edition }: { edition: EditionChoice }) {
  const label = editionUsageLabel(edition);
  if (!label) return null;
  return (
    <View
      style={{
        alignSelf: 'flex-start',
        maxWidth: '100%',
        backgroundColor: '#EBF5EE',
        borderWidth: 1,
        borderColor: '#C8E2CF',
        borderRadius: 999,
        paddingHorizontal: 9,
        paddingVertical: 3,
      }}
    >
      <Text style={{ color: '#1E5B36', fontSize: 11.5, fontWeight: '600', lineHeight: 16 }}>
        {label}
      </Text>
    </View>
  );
}
