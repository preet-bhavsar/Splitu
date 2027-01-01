import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { ArrowRight, ShieldCheck, Split, Wallet } from '@/components/ui/icons';
import { Button, Card, ScreenContainer } from '@/components/ui';
import { useTheme } from '@/theme/useTheme';
import { useAuth } from '@/features/auth/AuthProvider';

export default function WelcomeScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const { configured } = useAuth();

  return (
    <ScreenContainer
      edges={['top', 'bottom']}
      contentContainerStyle={{ justifyContent: 'space-between', paddingVertical: 24 }}
    >
      <View style={{ marginTop: 28 }}>
        <View style={[styles.brandMark, { backgroundColor: colors.primary }]}>
          <Wallet size={28} color="#FFFFFF" />
        </View>
        <Text style={[styles.title, { color: colors.text }]}>Splittu</Text>
        <Text style={[styles.subtitle, { color: colors.textMuted }]}>
          Split bills with precision. Track every rupee, simplify group debts, and settle smoothly with UPI.
        </Text>

        <View style={{ marginTop: 32, gap: 12 }}>
          <Card variant="muted" style={styles.featureRow}>
            <Split size={20} color={colors.primary} />
            <View style={{ flex: 1 }}>
              <Text style={[styles.featureTitle, { color: colors.text }]}>Exact 4-way splits</Text>
              <Text style={[styles.featureDesc, { color: colors.textMuted }]}>
                Equal, exact amounts, percentages, or shares — zero rounding drift.
              </Text>
            </View>
          </Card>
          <Card variant="muted" style={styles.featureRow}>
            <ShieldCheck size={20} color={colors.primary} />
            <View style={{ flex: 1 }}>
              <Text style={[styles.featureTitle, { color: colors.text }]}>Trusted settlements</Text>
              <Text style={[styles.featureDesc, { color: colors.textMuted }]}>
                UPI deep links, QR codes, partial payments, and confirmation tracking.
              </Text>
            </View>
          </Card>
        </View>

        {!configured ? (
          <Card style={{ marginTop: 20, borderColor: colors.warning, backgroundColor: colors.warningSoft }}>
            <Text style={{ color: colors.warning, fontWeight: '700', fontSize: 13 }}>
              Firebase Setup Needed
            </Text>
            <Text style={{ color: colors.text, fontSize: 12, marginTop: 4, lineHeight: 18 }}>
              Copy .env.example to .env.local and add your EXPO_PUBLIC_FIREBASE_* config values to enable live auth and sync.
            </Text>
          </Card>
        ) : null}
      </View>

      <View style={{ gap: 12 }}>
        <Button
          title="Get Started"
          size="lg"
          leftIcon={<ArrowRight size={18} color="#FFFFFF" />}
          onPress={() => router.push('/(auth)/register')}
        />
        <Button
          title="I already have an account"
          variant="outline"
          size="lg"
          onPress={() => router.push('/(auth)/login')}
        />
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  brandMark: {
    width: 56,
    height: 56,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 18,
  },
  title: {
    fontSize: 38,
    fontWeight: '800',
    letterSpacing: -1,
  },
  subtitle: {
    fontSize: 16,
    lineHeight: 24,
    marginTop: 10,
  },
  featureRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  featureTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  featureDesc: {
    fontSize: 13,
    marginTop: 2,
    lineHeight: 18,
  },
});
