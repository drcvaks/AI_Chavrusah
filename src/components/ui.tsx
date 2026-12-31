import { useState, type PropsWithChildren } from 'react';
import {
  Platform,
  useWindowDimensions,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export const colors = {
  paper: '#F5F7FA',
  surface: '#FFFFFF',
  sidebar: '#F8FAFC',
  tint: '#EEF3F8',
  tintStrong: '#DCE6F0',
  ink: '#132A3E',
  inkHover: '#1B3A54',
  inkBorder: '#0F2233',
  muted: '#5A6B7C',
  subtle: '#8A99A8',
  line: '#E2E8F0',
  lineStrong: '#CBD5E1',
  white: '#FFFFFF',
  gold: '#E8B866',
  goldHover: '#DFAC54',
  accent: '#A67328',
  accentSoft: '#FDF6E7',
  accentBorder: '#EBD3A0',
  error: '#A83232',
  dangerSoft: '#FEF2F2',
  dangerHover: '#FDE4E4',
  dangerBorder: '#F2C6C6',
  disabledBg: '#EEF1F5',
  disabledBorder: '#E2E7EE',
  disabledText: '#94A3B8',
};

const webCursor = (disabled: boolean): ViewStyle =>
  Platform.OS === 'web'
    ? ({ cursor: disabled ? 'not-allowed' : 'pointer', transitionDuration: '140ms' } as unknown as ViewStyle)
    : {};

const shadowSm: ViewStyle = Platform.select({
  web: { boxShadow: '0 1px 2px rgba(15, 23, 42, 0.06)' } as unknown as ViewStyle,
  default: { shadowColor: '#0F172A', shadowOpacity: 0.06, shadowRadius: 3, shadowOffset: { width: 0, height: 1 }, elevation: 1 },
});

const shadowPrimary: ViewStyle = Platform.select({
  web: { boxShadow: '0 2px 6px rgba(19, 42, 62, 0.18), inset 0 1px 0 rgba(255, 255, 255, 0.12)' } as unknown as ViewStyle,
  default: { shadowColor: '#132A3E', shadowOpacity: 0.18, shadowRadius: 4, shadowOffset: { width: 0, height: 2 }, elevation: 2 },
});

const shadowGold: ViewStyle = Platform.select({
  web: { boxShadow: '0 2px 6px rgba(166, 115, 40, 0.24), inset 0 1px 0 rgba(255, 255, 255, 0.35)' } as unknown as ViewStyle,
  default: { shadowColor: '#A67328', shadowOpacity: 0.22, shadowRadius: 4, shadowOffset: { width: 0, height: 2 }, elevation: 2 },
});

export type ButtonVariant = 'primary' | 'secondary' | 'gold' | 'outline' | 'tint' | 'ghost' | 'danger';

export function Screen({ children, maxWidth = 640 }: PropsWithChildren<{ maxWidth?: number }>) {
  return (
    <SafeAreaView style={styles.safe} edges={['left', 'right', 'bottom']}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={[styles.content, { maxWidth }]}>{children}</View>
      </ScrollView>
    </SafeAreaView>
  );
}

export function Heading({ children }: PropsWithChildren) { return <Text style={styles.heading}>{children}</Text>; }
export function Paragraph({ children }: PropsWithChildren) { return <Text style={styles.paragraph}>{children}</Text>; }
export function Eyebrow({ children }: PropsWithChildren) { return <Text style={styles.eyebrow}>{children}</Text>; }
export function Card({ children, style }: PropsWithChildren<{ style?: ViewStyle }>) { return <View style={[styles.card, style]}>{children}</View>; }
export function Notice({ children, error = false }: PropsWithChildren<{ error?: boolean }>) {
  return <Text accessibilityRole="alert" style={[styles.notice, error && { color: colors.error }]}>{children}</Text>;
}

function resolveButtonVisuals(variant: ButtonVariant, hovered: boolean, pressed: boolean, disabled: boolean): { container: ViewStyle; textColor: string } {
  if (disabled) {
    if (variant === 'ghost') return { container: { backgroundColor: 'transparent', borderColor: 'transparent' }, textColor: colors.disabledText };
    return {
      container: { backgroundColor: colors.disabledBg, borderColor: colors.disabledBorder, borderWidth: 1 },
      textColor: colors.disabledText,
    };
  }
  switch (variant) {
    case 'primary':
      return {
        container: {
          backgroundColor: pressed ? colors.inkBorder : hovered ? colors.inkHover : colors.ink,
          borderColor: colors.inkBorder,
          borderWidth: 1,
          ...shadowPrimary,
        },
        textColor: colors.white,
      };
    case 'gold':
      return {
        container: {
          backgroundColor: pressed ? '#D4A044' : hovered ? colors.goldHover : colors.gold,
          borderColor: '#D4A044',
          borderWidth: 1,
          ...shadowGold,
        },
        textColor: colors.ink,
      };
    case 'tint':
      return {
        container: {
          backgroundColor: pressed ? '#CFDCE9' : hovered ? colors.tintStrong : colors.tint,
          borderColor: hovered ? '#C2D1E0' : colors.tintStrong,
          borderWidth: 1,
        },
        textColor: colors.ink,
      };
    case 'ghost':
      return {
        container: {
          backgroundColor: pressed ? colors.tintStrong : hovered ? colors.tint : 'transparent',
          borderColor: 'transparent',
          borderWidth: 1,
        },
        textColor: colors.ink,
      };
    case 'danger':
      return {
        container: {
          backgroundColor: pressed ? '#FBD4D4' : hovered ? colors.dangerHover : colors.dangerSoft,
          borderColor: colors.dangerBorder,
          borderWidth: 1,
        },
        textColor: colors.error,
      };
    case 'secondary':
    case 'outline':
    default:
      return {
        container: {
          backgroundColor: pressed ? colors.tint : hovered ? '#F8FAFC' : colors.white,
          borderColor: hovered ? '#94A3B8' : colors.lineStrong,
          borderWidth: 1,
          ...shadowSm,
        },
        textColor: colors.ink,
      };
  }
}

export function Button({
  title,
  accessibilityLabel,
  onPress,
  disabled = false,
  secondary = false,
  variant,
  style,
}: {
  title: string;
  accessibilityLabel?: string;
  onPress: () => void;
  disabled?: boolean;
  secondary?: boolean;
  variant?: ButtonVariant;
  style?: ViewStyle;
}) {
  const [hovered, setHovered] = useState(false);
  const resolvedVariant: ButtonVariant = variant ?? (secondary ? 'secondary' : 'primary');

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      aria-disabled={disabled}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      onHoverIn={() => setHovered(true)}
      onHoverOut={() => setHovered(false)}
      style={({ pressed }) => {
        const visuals = resolveButtonVisuals(resolvedVariant, hovered, pressed, disabled);
        return [
          styles.button,
          visuals.container,
          pressed && !disabled && { transform: [{ scale: 0.985 }] },
          webCursor(disabled),
          style,
        ];
      }}
    >
      {({ pressed }) => {
        const visuals = resolveButtonVisuals(resolvedVariant, hovered, pressed, disabled);
        return <Text numberOfLines={1} style={[styles.buttonLabel, { color: visuals.textColor }]}>{title}</Text>;
      }}
    </Pressable>
  );
}

export function CompactButton({
  title,
  accessibilityLabel,
  onPress,
  disabled = false,
  active = false,
  variant = 'outline',
  style,
}: {
  title: string;
  accessibilityLabel?: string;
  onPress: () => void;
  disabled?: boolean;
  active?: boolean;
  variant?: ButtonVariant;
  style?: ViewStyle;
}) {
  const [hovered, setHovered] = useState(false);
  const resolvedVariant: ButtonVariant = active ? 'primary' : variant;
  const {width}=useWindowDimensions();
  const touch=Platform.OS!=='web'||width<820;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      aria-disabled={disabled}
      accessibilityState={{ disabled, selected: active }}
      disabled={disabled}
      onPress={onPress}
      onHoverIn={() => setHovered(true)}
      onHoverOut={() => setHovered(false)}
      style={({ pressed }) => {
        const visuals = resolveButtonVisuals(resolvedVariant, hovered, pressed, disabled);
        return [
          styles.compactButton,
          visuals.container,
          pressed && !disabled && { transform: [{ scale: 0.975 }] },
          webCursor(disabled),
          style,
          touch&&{minHeight:44},
        ];
      }}
    >
      {({ pressed }) => {
        const visuals = resolveButtonVisuals(resolvedVariant, hovered, pressed, disabled);
        return <Text numberOfLines={1} style={[styles.compactLabel, { color: visuals.textColor }]}>{title}</Text>;
      }}
    </Pressable>
  );
}

export function Field({ label, ...props }: TextInputProps & { label: string }) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput accessibilityLabel={label} placeholderTextColor={colors.subtle} {...props} style={[styles.input, props.style]} />
    </View>
  );
}

export const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.paper },
  scroll: { flexGrow: 1, padding: 24, paddingTop: 30 },
  content: { width: '100%', maxWidth: 640, alignSelf: 'center', gap: 18 },
  eyebrow: { fontSize: 11, letterSpacing: 1.6, fontWeight: '700', color: colors.accent },
  heading: { fontSize: 28, lineHeight: 35, fontWeight: '800', color: colors.ink, letterSpacing: -0.3 },
  paragraph: { fontSize: 15, lineHeight: 24, color: colors.muted },
  card: { backgroundColor: colors.white, padding: 20, borderRadius: 14, borderWidth: 1, borderColor: colors.line, gap: 14, ...shadowSm },
  notice: { fontSize: 14, lineHeight: 21, color: colors.ink },
  button: {
    minHeight: 44,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
    paddingVertical: 10,
    flexDirection: 'row',
    gap: 8,
  },
  buttonLabel: { fontSize: 14, fontWeight: '600', letterSpacing: 0.1 },
  compactButton: {
    minHeight: 34,
    borderRadius: 9,
    paddingHorizontal: 12,
    paddingVertical: 6,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 6,
  },
  compactLabel: { fontSize: 13, fontWeight: '600', letterSpacing: 0.05 },
  field: { gap: 6 },
  label: { fontSize: 13, fontWeight: '600', color: colors.ink },
  input: {
    borderWidth: 1,
    borderColor: colors.lineStrong,
    backgroundColor: colors.white,
    borderRadius: 10,
    paddingHorizontal: 13,
    paddingVertical: 10,
    fontSize: 15,
    color: colors.ink,
  },
});
