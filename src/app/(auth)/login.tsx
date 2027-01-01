import React, { useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowLeft } from '@/components/ui/icons';
import { Button, Input, ScreenContainer } from '@/components/ui';
import { useTheme } from '@/theme/useTheme';
import { loginSchema } from '@/core/validation/schemas';
import { signInWithEmailAndPassword } from 'firebase/auth';
import { auth, isFirebaseConfigured } from '@/lib/firebase';
import type { z } from 'zod';

type LoginForm = z.infer<typeof loginSchema>;

export default function LoginScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const [submitting, setSubmitting] = useState(false);

  const { control, handleSubmit, formState: { errors } } = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const onSubmit = async (values: LoginForm) => {
    if (!isFirebaseConfigured || !auth) {
      Alert.alert('Firebase Not Configured', 'Add your EXPO_PUBLIC_FIREBASE_* config to .env.local first.');
      return;
    }
    setSubmitting(true);
    try {
      await signInWithEmailAndPassword(auth, values.email, values.password);
      router.replace('/');
    } catch (err) {
      Alert.alert('Sign in failed', err instanceof Error ? err.message : 'Please try again.');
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
        Welcome back
      </Text>
      <Text style={{ fontSize: 15, color: colors.textMuted, marginTop: 6, marginBottom: 28 }}>
        Sign in to view your groups, balances, and recent expenses.
      </Text>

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
            placeholder="Your password"
            secureTextEntry
            autoComplete="password"
            value={value}
            onChangeText={onChange}
            onBlur={onBlur}
            error={errors.password?.message}
          />
        )}
      />

      <Pressable
        onPress={() => router.push('/(auth)/forgot-password')}
        style={{ alignSelf: 'flex-end', marginBottom: 24 }}
      >
        <Text style={{ color: colors.primary, fontSize: 14, fontWeight: '600' }}>
          Forgot password?
        </Text>
      </Pressable>

      <Button title="Sign In" size="lg" loading={submitting} onPress={() => void handleSubmit(onSubmit)()} />

      <View style={{ flexDirection: 'row', justifyContent: 'center', marginTop: 24, gap: 6 }}>
        <Text style={{ color: colors.textMuted, fontSize: 14 }}>New to Splittu?</Text>
        <Pressable onPress={() => router.replace('/(auth)/register')}>
          <Text style={{ color: colors.primary, fontSize: 14, fontWeight: '700' }}>Create account</Text>
        </Pressable>
      </View>
    </ScreenContainer>
  );
}
