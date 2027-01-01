import React, { useState } from 'react';
import { RefreshControl, StyleSheet, Text, View } from 'react-native';
import { BarChart3 } from '@/components/ui/icons';
import { Card, Chip, EmptyState, MoneyText, ScreenContainer, SectionHeader } from '@/components/ui';
import { useTheme } from '@/theme/useTheme';
import { CATEGORY_COLORS } from '@/theme/tokens';
import { useSpendingAnalytics, type AnalyticsRange } from '@/features/analytics/api';

const RANGES: Array<{ key: AnalyticsRange; label: string }> = [
  { key: '1m', label: '1M' },
  { key: '3m', label: '3M' },
  { key: '6m', label: '6M' },
  { key: '1y', label: '1Y' },
];

export default function AnalyticsScreen() {
  const { colors, isDark } = useTheme();
  const [range, setRange] = useState<AnalyticsRange>('3m');
  const [mode, setMode] = useState<'share' | 'paid'>('share');
  const { data, isRefetching, refetch } = useSpendingAnalytics(range);

  const totalMinor = mode === 'share' ? (data?.total_share_minor ?? 0) : (data?.total_paid_minor ?? 0);
  const categories = data?.by_category ?? [];
  const months = data?.by_month ?? [];
  const maxMonth = Math.max(
    1,
    ...months.map((m) => (mode === 'share' ? m.share_minor : m.paid_minor)),
  );

  return (
    <ScreenContainer
      scroll
      refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => void refetch()} tintColor={colors.primary} />}
    >
      <Text style={{ fontSize: 28, fontWeight: '800', color: colors.text, marginTop: 6 }}>
        Analytics
      </Text>
      <Text style={{ fontSize: 13, color: colors.textMuted, marginTop: 4, marginBottom: 14 }}>
        Settlements are excluded from spending totals for true expense insights.
      </Text>

      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 16 }}>
        <View style={{ flexDirection: 'row', gap: 6 }}>
          {RANGES.map((r) => (
            <Chip key={r.key} label={r.label} selected={range === r.key} onPress={() => setRange(r.key)} />
          ))}
        </View>
        <View style={{ flexDirection: 'row', gap: 6 }}>
          <Chip label="My Share" selected={mode === 'share'} onPress={() => setMode('share')} />
          <Chip label="Paid" selected={mode === 'paid'} onPress={() => setMode('paid')} />
        </View>
      </View>

      <Card variant="primary" style={{ marginBottom: 18 }}>
        <Text style={{ color: '#D1FAE5', fontSize: 13, fontWeight: '600' }}>
          {mode === 'share' ? 'Total consumption share' : 'Total paid out of pocket'}
        </Text>
        <MoneyText amountMinor={totalMinor} size="xl" style={{ color: '#FFFFFF', marginTop: 6 }} />
        <Text style={{ color: '#ECFDF5', fontSize: 12, marginTop: 4 }}>
          Across {data?.expense_count ?? 0} shared expense{(data?.expense_count ?? 0) === 1 ? '' : 's'}
        </Text>
      </Card>

      {totalMinor === 0 ? (
        <Card>
          <EmptyState
            icon={<BarChart3 size={26} color={colors.primary} />}
            title="No spending data yet"
            description="Add a few shared expenses to unlock monthly trends and category breakdowns."
          />
        </Card>
      ) : (
        <>
          <SectionHeader title="Monthly Trend" />
          <Card style={{ marginBottom: 18 }}>
            <View style={styles.chartRow}>
              {months.map((m) => {
                const value = mode === 'share' ? m.share_minor : m.paid_minor;
                const heightPct = Math.max(8, Math.round((value / maxMonth) * 100));
                return (
                  <View key={m.month_key} style={styles.barCol}>
                    <View style={styles.barTrack}>
                      <View
                        style={{
                          width: '68%',
                          height: `${heightPct}%`,
                          borderRadius: 8,
                          backgroundColor: colors.primary,
                        }}
                      />
                    </View>
                    <Text style={{ fontSize: 11, color: colors.textMuted, marginTop: 6 }}>
                      {m.month_key.slice(5)}
                    </Text>
                  </View>
                );
              })}
            </View>
          </Card>

          <SectionHeader title="By Category" />
          <Card style={{ gap: 14, marginBottom: 18 }}>
            {categories.map((cat) => {
              const value = mode === 'share' ? cat.share_minor : cat.paid_minor;
              const pct = totalMinor > 0 ? Math.round((value / totalMinor) * 100) : 0;
              const token = CATEGORY_COLORS[cat.color_token] ?? CATEGORY_COLORS.slate;
              const barColor = isDark ? token.dark : token.light;
              return (
                <View key={cat.category_name}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 }}>
                    <Text style={{ fontSize: 14, fontWeight: '600', color: colors.text }}>
                      {cat.category_name}
                    </Text>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      <Text style={{ fontSize: 12, color: colors.textMuted }}>{pct}%</Text>
                      <MoneyText amountMinor={value} size="sm" />
                    </View>
                  </View>
                  <View style={[styles.progressBg, { backgroundColor: colors.surfaceMuted }]}>
                    <View
                      style={{
                        width: `${Math.max(2, pct)}%`,
                        height: 8,
                        borderRadius: 4,
                        backgroundColor: barColor,
                      }}
                    />
                  </View>
                </View>
              );
            })}
          </Card>

          <SectionHeader title="By Group" />
          <View style={{ gap: 10 }}>
            {(data?.by_group ?? []).map((g) => {
              const value = mode === 'share' ? g.share_minor : g.paid_minor;
              return (
                <Card key={g.group_id} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Text style={{ fontSize: 15, fontWeight: '600', color: colors.text }}>{g.group_name}</Text>
                  <MoneyText amountMinor={value} />
                </Card>
              );
            })}
          </View>
        </>
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  chartRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-around',
    height: 140,
    paddingTop: 8,
  },
  barCol: {
    flex: 1,
    alignItems: 'center',
    height: '100%',
  },
  barTrack: {
    flex: 1,
    width: '100%',
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  progressBg: {
    height: 8,
    borderRadius: 4,
    overflow: 'hidden',
  },
});
