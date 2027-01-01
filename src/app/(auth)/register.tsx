import React, { useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowLeft } from '@/components/ui/icons';
import { Button, Input, ScreenContainer } from '@/components/ui';
import { useTheme } from '@/theme/useTheme';
import { registerSchema } from '@/core/validation/schemas';
import { createUserWithEmailAndPassword, updateProfile } from 'firebase/auth';
import { doc, setDoc } from 'firebase/firestore';
import { auth, db, isFirebaseConfigured } from '@/lib/firebase';
import type { z } from 'zod';

type RegisterForm = z.infer<typeof registerSchema>;

export default function RegisterScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const [submitting, setSubmitting] = useState(false);

  const { control, handleSubmit, formState: { errors } } = useForm<RegisterForm>({
    resolver: zodResolver(registerSchema),
    defaultValues: { displayName: '', email: '', password: '', confirmPassword: '' },
  });

  const onSubmit = async (values: RegisterForm) => {
    if (!isFirebaseConfigured || !auth || !db) {
      Alert.alert('Firebase Not Configured', 'Add your EXPO_PUBLIC_FIREBASE_* config to .env.local first.');
      return;
    }
    setSubmitting(true);
    try {
      const cred = await createUserWithEmailAndPassword(auth, values.email, values.password);
      await updateProfile(cred.user, { displayName: values.displayName });
      const nowIso = new Date().toISOString();
      await setDoc(doc(db, 'users', cred.user.uid), {
        name: values.displayName,
        email: values.email,
        currency: 'INR',
        avatarColor: '#059669',
        onboardingCompleted: false,
        createdAt: nowIso,
        updatedAt: nowIso,
      });
      router.replace('/(onboarding)/setup-profile');
    } catch (err) {
      Alert.alert('Registration failed', err instanceof Error ? err.message : 'Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScreenContainer scroll edges={['top', 'bottom']}>
      <Pressable onPress={() => router.back()} hitSlop={10} style={{ marginBottom: 20 }}>
        <ArrowLeft size={24} color={colors.text} />
      </Pressable>

      <Text style={{ fontSize: 28, fontWeight: '800', color: colors.text, letterSpacing: -0.5 }}>
        Create your account
      </Text>
      <Text style={{ fontSize: 15, color: colors.textMuted, marginTop: 6, marginBottom: 24 }}>
        Start splitting expenses fairly with friends, roommates, and travel crews.
      </Text>

      <Controller
        control={control}
        name="displayName"
        render={({ field: { onChange, value, onBlur } }) => (
          <Input
            label="Full name"
            placeholder="e.g. Aarav Mehta"
            autoComplete="name"
            value={value}
            onChangeText={onChange}
            onBlur={onBlur}
            error={errors.displayName?.message}
          />
        )}
      />

      <Controller
        control={control}
        name="email"
        render={({ field: { onChange, value, onBlur } }) => (
          <Input
            label="Email address"
            placeholder="you@example.com"
            autoCapitalize="none"
            keyboardType="email-address"
            autoComplete="email"
            value={value}
            onChangeText={onChange}
            onBlur={onBlur}
            error={errors.email?.message}
          />
        )}
      />

      <Controller
        control={control}
        name="password"
        render={({ field: { onChange, value, onBlur } }) => (
          <Input
            label="Password"
            placeholder="At least 8 characters"
            secureTextEntry
            value={value}
            onChangeText={onChange}
            onBlur={onBlur}
            error={errors.password?.message}
          />
        )}
      />

      <Controller
        control={control}
        name="confirmPassword"
        render={({ field: { onChange, value, onBlur } }) => (
          <Input
            label="Confirm password"
            placeholder="Re-enter your password"
            secureTextEntry
            value={value}
            onChangeText={onChange}
            onBlur={onBlur}
            error={errors.confirmPassword?.message}
          />
        )}
      />

      <Button
        title="Create Account"
        size="lg"
        loading={submitting}
        onPress={() => void handleSubmit(onSubmit)()}
        style={{ marginTop: 8 }}
      />

      <View style={{ flexDirection: 'row', justifyContent: 'center', marginTop: 24, gap: 6 }}>
        <Text style={{ color: colors.textMuted, fontSize: 14 }}>Already registered?</Text>
        <Pressable onPress={() => router.replace('/(auth)/login')}>
          <Text style={{ color: colors.primary, fontSize: 14, fontWeight: '700' }}>Sign in</Text>
        </Pressable>
      </View>
    </ScreenContainer>
  );
}
