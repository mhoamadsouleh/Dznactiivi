import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useDjezzy } from '@/context/DjezzyContext';
import { useColors } from '@/hooks/useColors';
import { maskPhone, sendOtp } from '@/services/djezzyApi';

const OTP_LENGTH = 6;

export default function OtpScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { phone } = useLocalSearchParams<{ phone: string }>();
  const { verifyOtpAction } = useDjezzy();

  const [otp, setOtp] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [resendCooldown, setResendCooldown] = useState(60);
  const [resending, setResending] = useState(false);
  const inputRef = useRef<TextInput>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    inputRef.current?.focus();
    startResendTimer();
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, []);

  const startResendTimer = () => {
    setResendCooldown(60);
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      setResendCooldown((prev) => {
        if (prev <= 1) { clearInterval(timerRef.current!); return 0; }
        return prev - 1;
      });
    }, 1000);
  };

  const handleVerify = async (code?: string) => {
    const finalOtp = code ?? otp;
    if (finalOtp.length !== OTP_LENGTH) return;
    setError('');
    setLoading(true);
    const result = await verifyOtpAction(phone, finalOtp);
    setLoading(false);
    if (result.success) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.replace('/(tabs)');
    } else {
      setError(result.error ?? 'رمز غير صحيح');
      setOtp('');
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    }
  };

  const handleOtpChange = (text: string) => {
    const cleaned = text.replace(/[^0-9]/g, '').slice(0, OTP_LENGTH);
    setOtp(cleaned);
    setError('');
    if (cleaned.length === OTP_LENGTH) handleVerify(cleaned);
  };

  const handleResend = async () => {
    if (resendCooldown > 0 || resending) return;
    setResending(true);
    setError('');
    const result = await sendOtp(phone);
    setResending(false);
    if (result.success) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      startResendTimer();
    } else {
      setError(result.error ?? 'فشل إعادة الإرسال');
    }
  };

  const s = styles(colors, insets);
  const digits = otp.split('').concat(Array(OTP_LENGTH).fill('')).slice(0, OTP_LENGTH);

  return (
    <LinearGradient colors={[colors.background, '#0D0A00']} style={s.gradient}>
      <View style={s.container}>
        {/* Back */}
        <TouchableOpacity style={s.backBtn} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={22} color={colors.foreground} />
        </TouchableOpacity>

        <View style={s.header}>
          <LinearGradient colors={[colors.primary, colors.accent]} style={s.iconCircle}>
            <Ionicons name="mail-open" size={32} color="#fff" />
          </LinearGradient>
          <Text style={s.title}>أدخل رمز التحقق</Text>
          <Text style={s.subtitle}>
            أرسلنا رمزاً إلى {'\n'}
            <Text style={s.phoneBold}>{maskPhone(phone)}</Text>
          </Text>
        </View>

        <View style={s.card}>
          {/* Hidden real input */}
          <TextInput
            ref={inputRef}
            value={otp}
            onChangeText={handleOtpChange}
            keyboardType="numeric"
            maxLength={OTP_LENGTH}
            style={s.hiddenInput}
            autoFocus
          />

          {/* OTP Boxes */}
          <TouchableOpacity style={s.boxRow} onPress={() => inputRef.current?.focus()} activeOpacity={1}>
            {digits.map((d, i) => (
              <View
                key={i}
                style={[
                  s.box,
                  otp.length === i && s.boxActive,
                  otp.length > i && s.boxFilled,
                  error ? s.boxError : null,
                ]}
              >
                <Text style={s.boxText}>{d}</Text>
              </View>
            ))}
          </TouchableOpacity>

          {error ? (
            <View style={s.errorRow}>
              <Ionicons name="alert-circle" size={14} color={colors.destructive} />
              <Text style={s.errorText}>{error}</Text>
            </View>
          ) : null}

          <TouchableOpacity
            style={[s.btn, (loading || otp.length !== OTP_LENGTH) && s.btnDisabled]}
            onPress={() => handleVerify()}
            disabled={loading || otp.length !== OTP_LENGTH}
            activeOpacity={0.85}
          >
            {loading ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <Text style={s.btnText}>تحقق</Text>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={[s.resendBtn, resendCooldown > 0 && s.resendDisabled]}
            onPress={handleResend}
            disabled={resendCooldown > 0 || resending}
          >
            {resending ? (
              <ActivityIndicator size="small" color={colors.primary} />
            ) : (
              <Text style={[s.resendText, resendCooldown > 0 && s.resendTextDisabled]}>
                {resendCooldown > 0 ? `إعادة الإرسال (${resendCooldown}ث)` : 'إعادة إرسال الرمز'}
              </Text>
            )}
          </TouchableOpacity>
        </View>
      </View>
    </LinearGradient>
  );
}

const styles = (colors: ReturnType<typeof useColors>, insets: ReturnType<typeof useSafeAreaInsets>) =>
  StyleSheet.create({
    gradient: { flex: 1 },
    container: { flex: 1, paddingTop: insets.top + 16, paddingHorizontal: 24, paddingBottom: insets.bottom + 20 },
    backBtn: { width: 42, height: 42, borderRadius: 12, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.border },
    header: { alignItems: 'center', marginTop: 32, marginBottom: 32 },
    iconCircle: { width: 72, height: 72, borderRadius: 20, alignItems: 'center', justifyContent: 'center', marginBottom: 20, shadowColor: colors.primary, shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.4, shadowRadius: 16, elevation: 10 },
    title: { fontSize: 24, fontFamily: 'Inter_700Bold', color: colors.foreground, textAlign: 'center', marginBottom: 10 },
    subtitle: { fontSize: 14, color: colors.mutedForeground, textAlign: 'center', lineHeight: 22, fontFamily: 'Inter_400Regular' },
    phoneBold: { fontFamily: 'Inter_700Bold', color: colors.primary },
    card: { backgroundColor: colors.card, borderRadius: 20, padding: 24, borderWidth: 1, borderColor: colors.border },
    hiddenInput: { position: 'absolute', opacity: 0, height: 0, width: 0 },
    boxRow: { flexDirection: 'row-reverse', justifyContent: 'space-between', marginBottom: 20 },
    box: {
      width: 48, height: 56, borderRadius: 12, backgroundColor: colors.muted,
      borderWidth: 1.5, borderColor: colors.border, alignItems: 'center', justifyContent: 'center',
    },
    boxActive: { borderColor: colors.primary, shadowColor: colors.primary, shadowOffset: { width: 0, height: 0 }, shadowOpacity: 0.4, shadowRadius: 6, elevation: 4 },
    boxFilled: { borderColor: colors.primary, backgroundColor: `${colors.primary}22` },
    boxError: { borderColor: colors.destructive },
    boxText: { fontSize: 24, fontFamily: 'Inter_700Bold', color: colors.foreground },
    errorRow: { flexDirection: 'row-reverse', alignItems: 'center', gap: 6, marginBottom: 12 },
    errorText: { fontSize: 13, color: colors.destructive, textAlign: 'right', fontFamily: 'Inter_400Regular' },
    btn: { backgroundColor: colors.primary, borderRadius: 12, paddingVertical: 16, alignItems: 'center', shadowColor: colors.primary, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.4, shadowRadius: 12, elevation: 8 },
    btnDisabled: { opacity: 0.45 },
    btnText: { fontSize: 16, fontFamily: 'Inter_700Bold', color: '#fff' },
    resendBtn: { marginTop: 16, alignItems: 'center', paddingVertical: 10 },
    resendDisabled: {},
    resendText: { fontSize: 14, color: colors.primary, fontFamily: 'Inter_600SemiBold' },
    resendTextDisabled: { color: colors.mutedForeground },
  });
