import React, { useState } from 'react';
import { Alert, Pressable, ScrollView, Switch, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { X } from '@/components/ui/icons';
import { Button, Card, Chip, Input, ScreenContainer } from '@/components/ui';
import { useTheme } from '@/theme/useTheme';
import { useAuth } from '@/features/auth/AuthProvider';
import { useCreateGroup } from '@/features/groups/api';
import { createGroupSchema } from '@/core/validation/schemas';
import type { z } from 'zod';

type FormValues = z.infer<typeof createGroupSchema>;
const GROUP_TYPES = ['trip', 'home', 'couple', 'event', 'other'] as const;
const CURRENCIES = ['INR', 'USD', 'EUR', 'GBP', 'SGD', 'AED'] as const;

export default function CreateGroupScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const { profile } = useAuth();
  const createGroup = useCreateGroup();
  const [submitting, setSubmitting] = useState(false);

  const { control, handleSubmit, formState: { errors } } = useForm<FormValues>({
    resolver: zodResolver(createGroupSchema),
    defaultValues: {
      name: '',
      description: '',
      type: 'trip',
      currency: (profile?.default_currency as FormValues['currency']) ?? 'INR',
      simplifyDebts: true,
    },
  });

  const onSubmit = async (values: FormValues) => {
    setSubmitting(true);
    try {
      const group = await createGroup.mutateAsync(values);
      router.replace({ pathname: '/groups/[groupId]', params: { groupId: group.id } });
    } catch (err) {
      Alert.alert('Could not create group', err instanceof Error ? err.message : 'Try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScreenContainer scroll edges={['top', 'bottom']}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
        <Text style={{ fontSize: 22, fontWeight: '800', color: colors.text }}>New Group</Text>
        <Pressable onPress={() => router.back()} hitSlop={10}>
          <X size={24} color={colors.text} />
        </Pressable>
      </View>

      <Controller
        control={control}
        name="name"
        render={({ field: { onChange, value } }) => (
          <Input
            label="Group name"
            placeholder="e.g. Goa Trip 2027"
            value={value}
            onChangeText={onChange}
            error={errors.name?.message}
          />
        )}
      />

      <Controller
        control={control}
        name="description"
        render={({ field: { onChange, value } }) => (
          <Input
            label="Description (optional)"
            placeholder="Shared expenses for flights, stays, and food"
            value={value ?? ''}
            onChangeText={onChange}
            error={errors.description?.message}
          />
        )}
      />

      <Text style={{ fontSize: 13, fontWeight: '600', color: colors.text, marginBottom: 8 }}>Type</Text>
      <Controller
        control={control}
        name="type"
        render={({ field: { onChange, value } }) => (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 18 }}>
            {GROUP_TYPES.map((t) => (
              <Chip
                key={t}
                label={t.charAt(0).toUpperCase() + t.slice(1)}
                selected={value === t}
                onPress={() => onChange(t)}
              />
            ))}
          </View>
        )}
      />

      <Text style={{ fontSize: 13, fontWeight: '600', color: colors.text, marginBottom: 8 }}>Currency</Text>
      <Controller
        control={control}
        name="currency"
        render={({ field: { onChange, value } }) => (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 18 }}>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {CURRENCIES.map((c) => (
                <Chip key={c} label={c} selected={value === c} onPress={() => onChange(c)} />
              ))}
            </View>
          </ScrollView>
        )}
      />

      <Controller
        control={control}
        name="simplifyDebts"
        render={({ field: { onChange, value } }) => (
          <Card style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24 }}>
            <View style={{ flex: 1, paddingRight: 12 }}>
              <Text style={{ fontSize: 15, fontWeight: '700', color: colors.text }}>Simplify group debts</Text>
              <Text style={{ fontSize: 12, color: colors.textMuted, marginTop: 2 }}>
                Automatically minimizes the number of repayments across members.
              </Text>
            </View>
            <Switch
              value={value}
              onValueChange={onChange}
              trackColor={{ false: colors.border, true: colors.primary }}
              thumbColor="#FFFFFF"
            />
          </Card>
        )}
      />

      <Button title="Create Group" size="lg" loading={submitting} onPress={() => void handleSubmit(onSubmit)()} />
    </ScreenContainer>
  );
}
