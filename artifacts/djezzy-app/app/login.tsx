import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useDjezzy } from '@/context/DjezzyContext';
import { useColors } from '@/hooks/useColors';
import { cleanPhoneNumber } from '@/services/djezzyApi';

export default function LoginScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { sendOtpAction } = useDjezzy();
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const inputRef = useRef<TextInput>(null);

  const handleSend = async () => {
    setError('');
    const cleaned = cleanPhoneNumber(phone);
    if (!cleaned) {
      setError('أدخل رقم جيزي صحيح يبدأ بـ 07');
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      return;
    }
    if (!cleaned.startsWith('07')) {
      setError('الرقم يجب أن يبدأ بـ 07 (جيزي)');
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      return;
    }
    setLoading(true);
    const result = await sendOtpAction(cleaned);
    setLoading(false);
    if (result.success) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.push({ pathname: '/otp', params: { phone: cleaned } });
    } else {
      setError(result.error ?? 'فشل الإرسال، حاول مرة أخرى');
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    }
  };

  const s = styles(colors, insets);

  return (
    <LinearGradient colors={[colors.background, '#0D0A00']} style={s.gradient}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={s.kav}>
        <View style={s.container}>
          {/* Logo */}
          <View style={s.logoWrap}>
            <LinearGradient colors={[colors.primary, colors.accent]} style={s.logoCircle}>
              <Ionicons name="wifi" size={36} color="#fff" />
            </LinearGradient>
            <Text style={s.appName}>جيزي بلس</Text>
            <Text style={s.tagline}>خدمات جيزي في متناول يدك</Text>
          </View>

          {/* Card */}
          <View style={s.card}>
            <Text style={s.cardTitle}>تسجيل الدخول</Text>
            <Text style={s.cardSub}>أدخل رقم جيزي الخاص بك</Text>

            <View style={s.inputRow}>
              <View style={s.prefixBox}>
                <Text style={s.prefixText}>+213</Text>
              </View>
              <TextInput
                ref={inputRef}
                style={s.input}
                value={phone}
                onChangeText={(t) => { setError(''); setPhone(t.replace(/[^0-9]/g, '')); }}
                placeholder="07XXXXXXXX"
                placeholderTextColor={colors.mutedForeground}
                keyboardType="numeric"
                maxLength={10}
                returnKeyType="send"
                onSubmitEditing={handleSend}
                textAlign="right"
                selectionColor={colors.primary}
              />
            </View>

            {error ? (
              <View style={s.errorRow}>
                <Ionicons name="alert-circle" size={14} color={colors.destructive} />
                <Text style={s.errorText}>{error}</Text>
              </View>
            ) : null}

            <TouchableOpacity
              style={[s.btn, loading && s.btnDisabled]}
              onPress={handleSend}
              disabled={loading}
              activeOpacity={0.85}
            >
              {loading ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <Text style={s.btnText}>إرسال رمز التحقق</Text>
              )}
            </TouchableOpacity>

            <Text style={s.hint}>سيصلك رمز تحقق عبر SMS</Text>
          </View>
        </View>
      </KeyboardAvoidingView>
    </LinearGradient>
  );
}

const styles = (colors: ReturnType<typeof useColors>, insets: ReturnType<typeof useSafeAreaInsets>) =>
  StyleSheet.create({
    gradient: { flex: 1 },
    kav: { flex: 1 },
    container: {
      flex: 1,
      justifyContent: 'center',
      paddingHorizontal: 24,
      paddingTop: insets.top + 20,
      paddingBottom: insets.bottom + 20,
    },
    logoWrap: { alignItems: 'center', marginBottom: 40 },
    logoCircle: {
      width: 80,
      height: 80,
      borderRadius: 24,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 16,
      shadowColor: colors.primary,
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.5,
      shadowRadius: 20,
      elevation: 12,
    },
    appName: {
      fontSize: 28,
      fontFamily: 'Inter_700Bold',
      color: colors.foreground,
      textAlign: 'center',
    },
    tagline: {
      fontSize: 14,
      color: colors.mutedForeground,
      marginTop: 6,
      textAlign: 'center',
      fontFamily: 'Inter_400Regular',
    },
    card: {
      backgroundColor: colors.card,
      borderRadius: 20,
      padding: 24,
      borderWidth: 1,
      borderColor: colors.border,
    },
    cardTitle: {
      fontSize: 22,
      fontFamily: 'Inter_700Bold',
      color: colors.foreground,
      textAlign: 'right',
      marginBottom: 6,
    },
    cardSub: {
      fontSize: 14,
      color: colors.mutedForeground,
      textAlign: 'right',
      marginBottom: 24,
      fontFamily: 'Inter_400Regular',
    },
    inputRow: {
      flexDirection: 'row-reverse',
      alignItems: 'center',
      backgroundColor: colors.input,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.border,
      marginBottom: 16,
      overflow: 'hidden',
    },
    prefixBox: {
      paddingHorizontal: 14,
      paddingVertical: 14,
      borderLeftWidth: 1,
      borderLeftColor: colors.border,
    },
    prefixText: {
      fontSize: 15,
      color: colors.mutedForeground,
      fontFamily: 'Inter_500Medium',
    },
    input: {
      flex: 1,
      fontSize: 18,
      color: colors.foreground,
      paddingHorizontal: 14,
      paddingVertical: 14,
      fontFamily: 'Inter_600SemiBold',
      letterSpacing: 2,
    },
    errorRow: {
      flexDirection: 'row-reverse',
      alignItems: 'center',
      gap: 6,
      marginBottom: 12,
    },
    errorText: {
      fontSize: 13,
      color: colors.destructive,
      textAlign: 'right',
      fontFamily: 'Inter_400Regular',
    },
    btn: {
      backgroundColor: colors.primary,
      borderRadius: 12,
      paddingVertical: 16,
      alignItems: 'center',
      shadowColor: colors.primary,
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.4,
      shadowRadius: 12,
      elevation: 8,
    },
    btnDisabled: { opacity: 0.6 },
    btnText: {
      fontSize: 16,
      fontFamily: 'Inter_700Bold',
      color: '#fff',
    },
    hint: {
      fontSize: 12,
      color: colors.mutedForeground,
      textAlign: 'center',
      marginTop: 16,
      fontFamily: 'Inter_400Regular',
    },
  });
