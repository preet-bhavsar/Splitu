import React, { useState } from 'react';
import { Alert, ScrollView, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button, Chip, Input, ScreenContainer } from '@/components/ui';
import { useTheme } from '@/theme/useTheme';
import { useAuth } from '@/features/auth/AuthProvider';
import { profileSetupSchema } from '@/core/validation/schemas';
import { doc, updateDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import type { z } from 'zod';

type SetupForm = z.infer<typeof profileSetupSchema>;
const CURRENCY_OPTIONS = ['INR', 'USD', 'EUR', 'GBP', 'SGD', 'AED'] as const;

export default function SetupProfileScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const { user, profile, refreshProfile } = useAuth();
  const [saving, setSaving] = useState(false);

  const { control, handleSubmit, formState: { errors } } = useForm<SetupForm>({
    resolver: zodResolver(profileSetupSchema),
    defaultValues: {
      displayName: profile?.display_name ?? '',
      defaultCurrency: (profile?.default_currency as SetupForm['defaultCurrency']) ?? 'INR',
      upiId: profile?.upi_id ?? '',
    },
  });

  const onSave = async (values: SetupForm) => {
    if (!user) return;
    setSaving(true);
    try {
      if (!db) throw new Error('Firebase not configured.');
      await updateDoc(doc(db, 'users', user.id), {
        name: values.displayName,
        currency: values.defaultCurrency,
        upiId: values.upiId ? values.upiId : null,
        onboardingCompleted: true,
        updatedAt: new Date().toISOString(),
      });
      await refreshProfile();
      router.replace('/');
    } catch (err) {
      Alert.alert('Could not save profile', err instanceof Error ? err.message : 'Try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScreenContainer scroll edges={['top', 'bottom']}>
      <Text style={{ fontSize: 28, fontWeight: '800', color: colors.text, marginTop: 12 }}>
        Set up your profile
      </Text>
      <Text style={{ fontSize: 15, color: colors.textMuted, marginTop: 6, marginBottom: 24 }}>
        Add your display name and optional UPI ID so friends can pay you easily.
      </Text>

      <Controller
        control={control}
        name="displayName"
        render={({ field: { onChange, value } }) => (
          <Input
            label="Display name"
            placeholder="How friends see you"
            value={value}
            onChangeText={onChange}
            error={errors.displayName?.message}
          />
        )}
      />

      <Controller
        control={control}
        name="upiId"
        render={({ field: { onChange, value } }) => (
          <Input
            label="UPI ID (optional)"
            placeholder="e.g. aarav@okicici"
            autoCapitalize="none"
            autoCorrect={false}
            value={value}
            onChangeText={onChange}
            error={errors.upiId?.message}
            helperText="Used to generate one-tap payment links & QR codes when friends settle with you."
          />
        )}
      />

      <Text style={{ fontSize: 13, fontWeight: '600', color: colors.text, marginBottom: 8 }}>
        Default currency
      </Text>
      <Controller
        control={control}
        name="defaultCurrency"
        render={({ field: { onChange, value } }) => (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 28 }}>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {CURRENCY_OPTIONS.map((curr) => (
                <Chip key={curr} label={curr} selected={value === curr} onPress={() => onChange(curr)} />
              ))}
            </View>
          </ScrollView>
        )}
      />

      <Button title="Save & Continue" size="lg" loading={saving} onPress={() => void handleSubmit(onSave)()} />
    </ScreenContainer>
  );
}
