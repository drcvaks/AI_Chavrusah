import { useState } from 'react';
import { Platform, Pressable, Text, View } from 'react-native';
import { colors } from './ui';
import type { DepthMode } from '../domain/models';

const pointer = (disabled: boolean) =>
  Platform.OS === 'web' ? ({ cursor: disabled ? 'not-allowed' : 'pointer', transitionDuration: '140ms' } as const) : {};

export function SectionTitle({ children }: { children: React.ReactNode }) {
  return <Text style={{ color: colors.ink, fontSize: 19, fontWeight: '700', letterSpacing: -0.2 }}>{children}</Text>;
}

export function CheckOption({
  label,
  checked,
  onChange,
  disabled = false,
}: {
  label: string;
  checked: boolean;
  onChange: () => void;
  disabled?: boolean;
}) {
  const [hovered, setHovered] = useState(false);
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={label}
      aria-checked={checked}
      accessibilityState={{ checked, disabled }}
      disabled={disabled}
      onPress={onChange}
      onHoverIn={() => setHovered(true)}
      onHoverOut={() => setHovered(false)}
      style={({ pressed }) => [
        {
          minHeight: 44,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 10,
          paddingVertical: 6,
          paddingHorizontal: 8,
          marginHorizontal: -8,
          borderRadius: 9,
          backgroundColor: !disabled && (pressed || hovered) ? colors.tint : 'transparent',
          opacity: disabled ? 0.5 : 1,
        },
        pointer(disabled) as object,
      ]}
    >
      <View
        style={{
          width: 20,
          height: 20,
          borderWidth: 1.5,
          borderColor: checked ? colors.ink : hovered && !disabled ? colors.ink : colors.lineStrong,
          borderRadius: 6,
          backgroundColor: checked ? colors.ink : colors.white,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Text style={{ color: colors.white, fontSize: 12, fontWeight: '800', lineHeight: 14 }}>
          {checked ? '✓' : ''}
        </Text>
      </View>
      <Text style={{ color: colors.ink, fontSize: 14, fontWeight: '500' }}>{label}</Text>
    </Pressable>
  );
}

export function Choice({
  label,
  selected,
  onPress,
  disabled = false,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  disabled?: boolean;
}) {
  const [hovered, setHovered] = useState(false);
  const bg = disabled
    ? selected ? colors.tintStrong : colors.disabledBg
    : selected
      ? hovered ? colors.inkHover : colors.ink
      : hovered ? colors.tint : colors.white;
  const border = disabled
    ? colors.disabledBorder
    : selected
      ? colors.inkBorder
      : hovered ? '#94A3B8' : colors.lineStrong;
  const textColor = disabled ? colors.disabledText : selected ? colors.white : colors.ink;

  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={label}
      aria-checked={selected}
      aria-disabled={disabled}
      accessibilityState={{ checked: selected, disabled }}
      onPress={onPress}
      disabled={disabled}
      onHoverIn={() => setHovered(true)}
      onHoverOut={() => setHovered(false)}
      style={({ pressed }) => [
        {
          paddingHorizontal: 13,
          paddingVertical: 7,
          minHeight: 34,
          borderRadius: 999,
          borderWidth: 1,
          borderColor: border,
          backgroundColor: pressed && !disabled ? (selected ? colors.inkBorder : colors.tintStrong) : bg,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 5,
          transform: pressed && !disabled ? [{ scale: 0.97 }] : undefined,
        },
        selected && !disabled && Platform.OS === 'web'
          ? ({ boxShadow: '0 1px 4px rgba(19, 42, 62, 0.2)' } as object)
          : {},
        pointer(disabled) as object,
      ]}
    >
      {selected && <Text style={{ color: textColor, fontSize: 11.5, fontWeight: '800' }}>✓</Text>}
      <Text numberOfLines={1} style={{ color: textColor, fontSize: 13, fontWeight: '600' }}>
        {label}
      </Text>
    </Pressable>
  );
}

export function DepthChoice({
  value,
  onChange,
  disabled,
}: {
  value: DepthMode;
  onChange: (value: DepthMode) => void;
  disabled?: boolean;
}) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      <Choice label="Reading" selected={value === 'READING'} onPress={() => onChange('READING')} disabled={disabled} />
      <Choice label="Be’iyun" selected={value === 'BE_IYUN'} onPress={() => onChange('BE_IYUN')} disabled={disabled} />
    </View>
  );
}
