import React, { useState } from 'react';
import { Alert, Pressable, Text } from 'react-native';
import { useRouter } from 'expo-router';
import { ArrowLeft } from '@/components/ui/icons';
import { Button, Input, ScreenContainer } from '@/components/ui';
import { useTheme } from '@/theme/useTheme';
import { emailSchema } from '@/core/validation/schemas';
import { sendPasswordResetEmail } from 'firebase/auth';
import { auth } from '@/lib/firebase';

export default function ForgotPasswordScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | undefined>();
  const [loading, setLoading] = useState(false);

  const handleReset = async () => {
    const parsed = emailSchema.safeParse(email);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message);
      return;
    }
    setError(undefined);
    setLoading(true);
    try {
      if (!auth) throw new Error('Firebase is not configured.');
      await sendPasswordResetEmail(auth, parsed.data);
      Alert.alert(
        'Check your inbox',
        'If an account exists for that email, we sent a password reset link.',
        [{ text: 'OK', onPress: () => router.back() }],
      );
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Could not send reset email.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScreenContainer scroll edges={['top', 'bottom']}>
      <Pressable onPress={() => router.back()} hitSlop={10} style={{ marginBottom: 20 }}>
        <ArrowLeft size={24} color={colors.text} />
      </Pressable>
      <Text style={{ fontSize: 28, fontWeight: '800', color: colors.text }}>Reset password</Text>
      <Text style={{ fontSize: 15, color: colors.textMuted, marginTop: 6, marginBottom: 24 }}>
        Enter the email linked to your account and we will send a reset link.
      </Text>
      <Input
        label="Email address"
        placeholder="you@example.com"
        autoCapitalize="none"
        keyboardType="email-address"
        value={email}
        onChangeText={setEmail}
        error={error}
      />
      <Button title="Send Reset Link" size="lg" loading={loading} onPress={handleReset} />
    </ScreenContainer>
  );
}
