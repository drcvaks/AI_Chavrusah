import { Text, View } from 'react-native';
import { colors } from './ui';

interface IconProps {
  color?: string;
  size?: number;
}

export function BrandLogo({ size = 34 }: { size?: number }) {
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: Math.round(size * 0.28),
        backgroundColor: colors.ink,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1,
        borderColor: '#1F3F5B',
      }}
    >
      {/* Stylized open book */}
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 2 }}>
        <View
          style={{
            width: Math.round(size * 0.26),
            height: Math.round(size * 0.34),
            borderTopLeftRadius: 3,
            borderBottomLeftRadius: 2,
            borderWidth: 1.8,
            borderRightWidth: 0.9,
            borderColor: colors.white,
          }}
        />
        <View
          style={{
            width: Math.round(size * 0.26),
            height: Math.round(size * 0.34),
            borderTopRightRadius: 3,
            borderBottomRightRadius: 2,
            borderWidth: 1.8,
            borderLeftWidth: 0.9,
            borderColor: '#E8B866',
          }}
        />
      </View>
      <View
        style={{
          position: 'absolute',
          bottom: Math.round(size * 0.22),
          width: Math.round(size * 0.12),
          height: 2,
          borderRadius: 1,
          backgroundColor: '#E8B866',
        }}
      />
    </View>
  );
}

export function HomeIcon({ color = colors.muted, size = 18 }: IconProps) {
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <View
        style={{
          width: size * 0.56,
          height: size * 0.56,
          borderTopWidth: 1.8,
          borderLeftWidth: 1.8,
          borderColor: color,
          transform: [{ rotate: '45deg' }, { translateY: size * 0.1 }, { translateX: size * 0.1 }],
          marginBottom: -size * 0.28,
        }}
      />
      <View
        style={{
          width: size * 0.62,
          height: size * 0.44,
          borderWidth: 1.8,
          borderTopWidth: 0,
          borderBottomLeftRadius: 2,
          borderBottomRightRadius: 2,
          borderColor: color,
        }}
      />
    </View>
  );
}

export function BookOpenIcon({ color = colors.muted, size = 18 }: IconProps) {
  const pageW = size * 0.42;
  const pageH = size * 0.64;
  return (
    <View style={{ width: size, height: size, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }}>
      <View
        style={{
          width: pageW,
          height: pageH,
          borderWidth: 1.8,
          borderRightWidth: 0.9,
          borderTopLeftRadius: 2,
          borderBottomLeftRadius: 3,
          borderColor: color,
        }}
      />
      <View
        style={{
          width: pageW,
          height: pageH,
          borderWidth: 1.8,
          borderLeftWidth: 0.9,
          borderTopRightRadius: 2,
          borderBottomRightRadius: 3,
          borderColor: color,
        }}
      />
    </View>
  );
}

export function NotesIcon({ color = colors.muted, size = 18 }: IconProps) {
  return (
    <View
      style={{
        width: size * 0.8,
        height: size * 0.92,
        borderWidth: 1.8,
        borderRadius: 3,
        borderColor: color,
        paddingHorizontal: 3,
        justifyContent: 'center',
        gap: 2.5,
      }}
    >
      <View style={{ height: 1.6, backgroundColor: color, borderRadius: 1, width: '100%' }} />
      <View style={{ height: 1.6, backgroundColor: color, borderRadius: 1, width: '82%' }} />
      <View style={{ height: 1.6, backgroundColor: color, borderRadius: 1, width: '60%' }} />
    </View>
  );
}

export function LayersIcon({ color = colors.muted, size = 18 }: IconProps) {
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center', gap: 2.5 }}>
      <View style={{ width: size * 0.82, height: size * 0.24, borderWidth: 1.7, borderColor: color, borderRadius: 2 }} />
      <View style={{ width: size * 0.82, height: 1.8, backgroundColor: color, borderRadius: 1 }} />
      <View style={{ width: size * 0.82, height: 1.8, backgroundColor: color, borderRadius: 1, opacity: 0.72 }} />
    </View>
  );
}

export function LibraryIcon({ color = colors.muted, size = 18 }: IconProps) {
  return (
    <View style={{ width: size, height: size, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center', gap: 2 }}>
      <View style={{ width: size * 0.2, height: size * 0.78, borderWidth: 1.6, borderColor: color, borderRadius: 1.5 }} />
      <View style={{ width: size * 0.2, height: size * 0.62, borderWidth: 1.6, borderColor: color, borderRadius: 1.5 }} />
      <View
        style={{
          width: size * 0.2,
          height: size * 0.74,
          borderWidth: 1.6,
          borderColor: color,
          borderRadius: 1.5,
          transform: [{ rotate: '-10deg' }, { translateX: 1 }],
        }}
      />
    </View>
  );
}

export function ShieldIcon({ color = colors.muted, size = 18 }: IconProps) {
  return (
    <View
      style={{
        width: size * 0.76,
        height: size * 0.86,
        borderWidth: 1.8,
        borderColor: color,
        borderTopLeftRadius: 3,
        borderTopRightRadius: 3,
        borderBottomLeftRadius: size * 0.42,
        borderBottomRightRadius: size * 0.42,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <View style={{ width: 4, height: 4, borderRadius: 2, backgroundColor: color }} />
    </View>
  );
}

export function SettingsIcon({ color = colors.muted, size = 18 }: IconProps) {
  return (
    <View
      style={{
        width: size * 0.78,
        height: size * 0.78,
        borderRadius: size * 0.26,
        borderWidth: 1.8,
        borderColor: color,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <View
        style={{
          width: size * 0.28,
          height: size * 0.28,
          borderRadius: size,
          borderWidth: 1.6,
          borderColor: color,
        }}
      />
    </View>
  );
}

export function GlyphIcon({ glyph, color = colors.muted, size = 16 }: IconProps & { glyph: string }) {
  return (
    <Text style={{ color, fontSize: size, fontWeight: '700', lineHeight: size + 2, textAlign: 'center' }}>
      {glyph}
    </Text>
  );
}
