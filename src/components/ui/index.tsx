import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type PressableProps,
  type StyleProp,
  type TextInputProps,
  type TextProps,
  type ViewProps,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '@/theme/useTheme';
import { formatMoney } from '@/core/money';

/* -------------------------------------------------------------------------- */
/* ScreenContainer                                                            */
/* -------------------------------------------------------------------------- */
interface ScreenContainerProps {
  children: React.ReactNode;
  scroll?: boolean;
  edges?: Array<'top' | 'bottom' | 'left' | 'right'>;
  contentContainerStyle?: StyleProp<ViewStyle>;
  refreshControl?: React.ReactElement<any>;
}

export function ScreenContainer({
  children,
  scroll = false,
  edges = ['top'],
  contentContainerStyle,
  refreshControl,
}: ScreenContainerProps) {
  const { colors } = useTheme();
  return (
    <SafeAreaView edges={edges} style={{ flex: 1, backgroundColor: colors.background }}>
      {scroll ? (
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={[{ padding: 16, paddingBottom: 32 }, contentContainerStyle]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          refreshControl={refreshControl}
        >
          {children}
        </ScrollView>
      ) : (
        <View style={[{ flex: 1, paddingHorizontal: 16 }, contentContainerStyle]}>{children}</View>
      )}
    </SafeAreaView>
  );
}

/* -------------------------------------------------------------------------- */
/* Card                                                                       */
/* -------------------------------------------------------------------------- */
interface CardProps extends ViewProps {
  padded?: boolean;
  variant?: 'default' | 'muted' | 'primary';
}

export function Card({ padded = true, variant = 'default', style, children, ...rest }: CardProps) {
  const { colors, isDark } = useTheme();
  const bg =
    variant === 'primary'
      ? colors.primary
      : variant === 'muted'
        ? colors.surfaceMuted
        : colors.surface;
  const borderColor = variant === 'primary' ? 'transparent' : colors.border;

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: bg,
          borderColor,
          borderWidth: variant === 'primary' ? 0 : StyleSheet.hairlineWidth * 2,
          padding: padded ? 16 : 0,
        },
        !isDark && variant === 'default' && styles.cardShadow,
        style,
      ]}
      {...rest}
    >
      {children}
    </View>
  );
}

/* -------------------------------------------------------------------------- */
/* Button                                                                     */
/* -------------------------------------------------------------------------- */
interface ButtonProps extends Omit<PressableProps, 'style'> {
  title: string;
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
  fullWidth?: boolean;
  leftIcon?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}

export function Button({
  title,
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  fullWidth = true,
  leftIcon,
  style,
  ...rest
}: ButtonProps) {
  const { colors } = useTheme();
  const isDisabled = disabled || loading;

  const height = size === 'sm' ? 38 : size === 'lg' ? 54 : 48;
  const fontSize = size === 'sm' ? 14 : size === 'lg' ? 16 : 15;

  const bg =
    variant === 'primary'
      ? colors.primary
      : variant === 'danger'
        ? colors.negative
        : variant === 'secondary'
          ? colors.primarySoft
          : 'transparent';

  const textColor =
    variant === 'primary' || variant === 'danger'
      ? '#FFFFFF'
      : variant === 'secondary'
        ? colors.primaryText
        : colors.text;

  const borderColor = variant === 'outline' ? colors.border : 'transparent';

  return (
    <Pressable
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      style={({ pressed }) => [
        styles.button,
        {
          height,
          backgroundColor: bg,
          borderColor,
          borderWidth: variant === 'outline' ? 1.5 : 0,
          opacity: isDisabled ? 0.55 : pressed ? 0.86 : 1,
          alignSelf: fullWidth ? 'stretch' : 'flex-start',
          paddingHorizontal: size === 'sm' ? 14 : 20,
        },
        style,
      ]}
      {...rest}
    >
      {loading ? (
        <ActivityIndicator size="small" color={textColor} />
      ) : (
        <View style={styles.buttonContent}>
          {leftIcon ? <View style={{ marginRight: 8 }}>{leftIcon}</View> : null}
          <Text style={{ color: textColor, fontSize, fontWeight: '600' }}>{title}</Text>
        </View>
      )}
    </Pressable>
  );
}

/* -------------------------------------------------------------------------- */
/* Input                                                                      */
/* -------------------------------------------------------------------------- */
interface InputProps extends TextInputProps {
  label?: string;
  error?: string;
  helperText?: string;
  leftAdornment?: React.ReactNode;
  rightAdornment?: React.ReactNode;
}

export function Input({
  label,
  error,
  helperText,
  leftAdornment,
  rightAdornment,
  style,
  ...rest
}: InputProps) {
  const { colors } = useTheme();
  return (
    <View style={{ marginBottom: 14 }}>
      {label ? (
        <Text style={[styles.label, { color: colors.text }]}>{label}</Text>
      ) : null}
      <View
        style={[
          styles.inputWrap,
          {
            backgroundColor: colors.surface,
            borderColor: error ? colors.negative : colors.border,
          },
        ]}
      >
        {leftAdornment ? <View style={{ marginRight: 8 }}>{leftAdornment}</View> : null}
        <TextInput
          placeholderTextColor={colors.textMuted}
          style={[styles.input, { color: colors.text }, style]}
          {...rest}
        />
        {rightAdornment ? <View style={{ marginLeft: 8 }}>{rightAdornment}</View> : null}
      </View>
      {error ? (
        <Text style={[styles.errorText, { color: colors.negative }]}>{error}</Text>
      ) : helperText ? (
        <Text style={[styles.helperText, { color: colors.textMuted }]}>{helperText}</Text>
      ) : null}
    </View>
  );
}

/* -------------------------------------------------------------------------- */
/* MoneyText (tabular figures for aligned fintech numbers)                    */
/* -------------------------------------------------------------------------- */
interface MoneyTextProps extends TextProps {
  amountMinor: number;
  currency?: string;
  colored?: boolean;
  showSign?: boolean;
  compactWhole?: boolean;
  size?: 'sm' | 'md' | 'lg' | 'xl';
}

export function MoneyText({
  amountMinor,
  currency = 'INR',
  colored = false,
  showSign = false,
  compactWhole = false,
  size = 'md',
  style,
  ...rest
}: MoneyTextProps) {
  const { colors } = useTheme();
  const fontSize = size === 'xl' ? 32 : size === 'lg' ? 22 : size === 'sm' ? 13 : 16;
  const color = !colored
    ? colors.text
    : amountMinor > 0
      ? colors.positive
      : amountMinor < 0
        ? colors.negative
        : colors.textMuted;

  return (
    <Text
      style={[
        {
          fontSize,
          fontWeight: size === 'xl' || size === 'lg' ? '700' : '600',
          color,
          fontVariant: ['tabular-nums'],
        },
        style,
      ]}
      {...rest}
    >
      {formatMoney(amountMinor, currency, { showSign, compactWhole })}
    </Text>
  );
}

/* -------------------------------------------------------------------------- */
/* Avatar                                                                     */
/* -------------------------------------------------------------------------- */
const AVATAR_PALETTE = ['#059669', '#0284C7', '#7C3AED', '#D97706', '#E11D48', '#0D9488'];

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function Avatar({ name, size = 40 }: { name: string; size?: number }) {
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  const bg = AVATAR_PALETTE[hash % AVATAR_PALETTE.length];

  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: `${bg}22`,
        borderWidth: 1,
        borderColor: `${bg}44`,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text style={{ color: bg, fontWeight: '700', fontSize: Math.round(size * 0.36) }}>
        {getInitials(name)}
      </Text>
    </View>
  );
}

/* -------------------------------------------------------------------------- */
/* Badge & Chip                                                               */
/* -------------------------------------------------------------------------- */
export function Badge({
  label,
  tone = 'neutral',
}: {
  label: string;
  tone?: 'neutral' | 'positive' | 'negative' | 'warning';
}) {
  const { colors } = useTheme();
  const bg =
    tone === 'positive'
      ? colors.positiveSoft
      : tone === 'negative'
        ? colors.negativeSoft
        : tone === 'warning'
          ? colors.warningSoft
          : colors.surfaceMuted;
  const text =
    tone === 'positive'
      ? colors.positive
      : tone === 'negative'
        ? colors.negative
        : tone === 'warning'
          ? colors.warning
          : colors.textMuted;

  return (
    <View style={[styles.badge, { backgroundColor: bg }]}>
      <Text style={{ color: text, fontSize: 12, fontWeight: '600' }}>{label}</Text>
    </View>
  );
}

export function Chip({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      style={[
        styles.chip,
        {
          backgroundColor: selected ? colors.primary : colors.surface,
          borderColor: selected ? colors.primary : colors.border,
        },
      ]}
    >
      <Text
        style={{
          color: selected ? '#FFFFFF' : colors.text,
          fontSize: 13,
          fontWeight: '600',
        }}
      >
        {label}
      </Text>
    </Pressable>
  );
}

/* -------------------------------------------------------------------------- */
/* SectionHeader & EmptyState                                                 */
/* -------------------------------------------------------------------------- */
export function SectionHeader({
  title,
  actionLabel,
  onAction,
}: {
  title: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  const { colors } = useTheme();
  return (
    <View style={styles.sectionHeader}>
      <Text style={[styles.sectionTitle, { color: colors.text }]}>{title}</Text>
      {actionLabel && onAction ? (
        <Pressable onPress={onAction} hitSlop={8}>
          <Text style={{ color: colors.primary, fontSize: 14, fontWeight: '600' }}>
            {actionLabel}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  actionTitle,
  onAction,
}: {
  icon?: React.ReactNode;
  title: string;
  description: string;
  actionTitle?: string;
  onAction?: () => void;
}) {
  const { colors } = useTheme();
  return (
    <View style={styles.empty}>
      {icon ? (
        <View style={[styles.emptyIcon, { backgroundColor: colors.primarySoft }]}>{icon}</View>
      ) : null}
      <Text style={[styles.emptyTitle, { color: colors.text }]}>{title}</Text>
      <Text style={[styles.emptyDesc, { color: colors.textMuted }]}>{description}</Text>
      {actionTitle && onAction ? (
        <Button
          title={actionTitle}
          onPress={onAction}
          fullWidth={false}
          style={{ marginTop: 16 }}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 18,
  },
  cardShadow: {
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  button: {
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 6,
  },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderRadius: 14,
    paddingHorizontal: 14,
    minHeight: 48,
  },
  input: {
    flex: 1,
    fontSize: 15,
    paddingVertical: 12,
  },
  errorText: {
    fontSize: 12,
    marginTop: 5,
    fontWeight: '500',
  },
  helperText: {
    fontSize: 12,
    marginTop: 5,
  },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    alignSelf: 'flex-start',
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
    marginTop: 8,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '700',
  },
  empty: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
    paddingHorizontal: 24,
  },
  emptyIcon: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: 6,
  },
  emptyDesc: {
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
  },
});
