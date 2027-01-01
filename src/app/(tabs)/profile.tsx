import React, { useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { LogOut, Moon, QrCode, Sun } from '@/components/ui/icons';
import { Avatar, Button, Card, Chip, Input, ScreenContainer, SectionHeader } from '@/components/ui';
import { useTheme } from '@/theme/useTheme';
import { useAuth } from '@/features/auth/AuthProvider';
import { useUiStore, type ThemePreference } from '@/stores/useUiStore';
import { upiIdSchema } from '@/core/validation/schemas';
import { doc, updateDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase';

export default function ProfileScreen() {
  const router = useRouter();
  const { colors, isDark } = useTheme();
  const { user, profile, refreshProfile, signOut } = useAuth();
  const themePreference = useUiStore((s) => s.themePreference);
  const setThemePreference = useUiStore((s) => s.setThemePreference);

  const [upiDraft, setUpiDraft] = useState(profile?.upi_id ?? '');
  const [upiError, setUpiError] = useState<string | undefined>();
  const [savingUpi, setSavingUpi] = useState(false);

  const handleSaveUpi = async () => {
    const parsed = upiIdSchema.safeParse(upiDraft);
    if (!parsed.success) {
      setUpiError(parsed.error.issues[0]?.message);
      return;
    }
    setUpiError(undefined);
    if (!user) return;
    setSavingUpi(true);
    try {
      if (!db) throw new Error('Firebase not configured.');
      await updateDoc(doc(db, 'users', user.id), {
        upiId: parsed.data || null,
        updatedAt: new Date().toISOString(),
      });
      await refreshProfile();
      Alert.alert('Saved', 'Your UPI ID has been updated.');
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Could not update UPI ID.');
    } finally {
      setSavingUpi(false);
    }
  };

  const handleLogout = () => {
    Alert.alert('Sign out', 'Are you sure you want to sign out?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign out',
        style: 'destructive',
        onPress: async () => {
          await signOut();
          router.replace('/(auth)/welcome');
        },
      },
    ]);
  };

  return (
    <ScreenContainer scroll>
      <Text style={{ fontSize: 28, fontWeight: '800', color: colors.text, marginTop: 6, marginBottom: 16 }}>
        Profile
      </Text>

      <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 20 }}>
        <Avatar name={profile?.display_name ?? 'User'} size={54} />
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 18, fontWeight: '700', color: colors.text }}>
            {profile?.display_name ?? 'Splittu User'}
          </Text>
          <Text style={{ fontSize: 13, color: colors.textMuted, marginTop: 2 }}>
            {profile?.email ?? user?.email}
          </Text>
        </View>
      </Card>

      <SectionHeader title="UPI Payment Handle" />
      <Card style={{ marginBottom: 20 }}>
        <Input
          label="Your UPI ID"
          placeholder="e.g. name@okicici"
          autoCapitalize="none"
          autoCorrect={false}
          value={upiDraft}
          onChangeText={setUpiDraft}
          error={upiError}
          leftAdornment={<QrCode size={18} color={colors.textMuted} />}
          helperText="Friends will see this handle when paying you via UPI."
        />
        <Button title="Save UPI ID" variant="secondary" loading={savingUpi} onPress={handleSaveUpi} />
      </Card>

      <SectionHeader title="Appearance" />
      <Card style={{ marginBottom: 20 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12 }}>
          {isDark ? <Moon size={18} color={colors.primary} /> : <Sun size={18} color={colors.primary} />}
          <Text style={{ fontSize: 14, fontWeight: '600', color: colors.text }}>Theme</Text>
        </View>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {(['system', 'light', 'dark'] as ThemePreference[]).map((pref) => (
            <Chip
              key={pref}
              label={pref.charAt(0).toUpperCase() + pref.slice(1)}
              selected={themePreference === pref}
              onPress={() => setThemePreference(pref)}
            />
          ))}
        </View>
      </Card>

      <Pressable onPress={handleLogout}>
        <Card style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderColor: colors.negativeSoft }}>
          <LogOut size={18} color={colors.negative} />
          <Text style={{ color: colors.negative, fontWeight: '700', fontSize: 15 }}>Sign Out</Text>
        </Card>
      </Pressable>
    </ScreenContainer>
  );
}
