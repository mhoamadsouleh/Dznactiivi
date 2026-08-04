import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useDjezzy } from '@/context/DjezzyContext';
import { useColors } from '@/hooks/useColors';
import { activateMGMReward, cleanPhoneNumber, sendMGMInvitation, sendMGMReceiverOtp, verifyMGMReceiverOtp } from '@/services/djezzyApi';

type Step = 'invite' | 'inviteSent' | 'enterReceiverForOtp' | 'enterOtp' | 'done';

export default function MGMScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { session, setCooldownAction, recordStat } = useDjezzy();

  const [step, setStep] = useState<Step>('invite');
  const [receiverPhone, setReceiverPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const handleSendInvite = async () => {
    if (!session) return;
    setError('');
    const cleaned = cleanPhoneNumber(receiverPhone);
    if (!cleaned || !cleaned.startsWith('07')) {
      setError('أدخل رقم جيزي صحيح يبدأ بـ 07');
      return;
    }
    if (cleaned === ('0' + session.msisdn.slice(3))) {
      setError('لا يمكنك دعوة نفسك');
      return;
    }

    setLoading(true);
    const receiver = '213' + cleaned.slice(1);
    const result = await sendMGMInvitation(session.token, session.msisdn, receiver);
    setLoading(false);

    if (result.tokenExpired) {
      Alert.alert('انتهت الجلسة', 'يرجى تسجيل الدخول مجدداً', [
        { text: 'حسناً', onPress: () => router.replace('/login') },
      ]);
      return;
    }
    if (result.limitReached) {
      setError(result.error ?? 'وصلت إلى الحد الأقصى للدعوات (5)');
      return;
    }
    if (result.alreadyInvited) {
      setError(result.error ?? 'هذا الرقم تم دعوته مسبقاً');
      return;
    }
    if (!result.success) {
      setError(result.error ?? 'فشل إرسال الدعوة');
      return;
    }

    await setCooldownAction('mgm');
    await recordStat('mgm');
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setStep('inviteSent');
  };

  const handleStartActivate = async () => {
    if (!session) return;
    setError('');
    setStep('enterReceiverForOtp');
  };

  const handleSendOtpToReceiver = async () => {
    if (!session) return;
    setError('');
    const cleaned = cleanPhoneNumber(receiverPhone);
    if (!cleaned || !cleaned.startsWith('07')) {
      setError('أدخل الرقم الذي قمت بدعوته');
      return;
    }
    setLoading(true);
    const result = await sendMGMReceiverOtp(cleaned);
    setLoading(false);
    if (!result.success) {
      setError(result.error ?? 'فشل إرسال الرمز');
      return;
    }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setOtp('');
    setStep('enterOtp');
  };

  const handleVerifyAndActivate = async () => {
    if (!session) return;
    setError('');
    if (otp.length !== 6) { setError('أدخل رمز مكون من 6 أرقام'); return; }

    setLoading(true);
    const cleaned = cleanPhoneNumber(receiverPhone)!;
    const verifyResult = await verifyMGMReceiverOtp(cleaned, otp);
    if (!verifyResult.success) {
      setLoading(false);
      setError(verifyResult.error ?? 'رمز غير صحيح');
      return;
    }

    const rewardResult = await activateMGMReward(session.token, session.msisdn);
    setLoading(false);

    if (rewardResult.tokenExpired) {
      Alert.alert('انتهت الجلسة', 'يرجى تسجيل الدخول مجدداً', [
        { text: 'حسناً', onPress: () => router.replace('/login') },
      ]);
      return;
    }
    if (!rewardResult.success) {
      setError(rewardResult.error ?? 'فشل تفعيل المكافأة');
      return;
    }

    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setSuccessMsg('تم تفعيل 1 جيجا مجانياً على حسابك!');
    setStep('done');
  };

  const s = styles(colors, insets);

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
      <View style={s.screen}>
        {/* Header */}
        <View style={[s.header, { paddingTop: insets.top + (Platform.OS === 'web' ? 67 : 16) }]}>
          <Text style={s.headerTitle}>دعوة صديق (MGM)</Text>
          <TouchableOpacity style={s.closeBtn} onPress={() => router.back()}>
            <Ionicons name="close" size={22} color={colors.foreground} />
          </TouchableOpacity>
        </View>

        <ScrollView style={s.scroll} contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
          {/* Info banner */}
          <View style={[s.infoBanner, { backgroundColor: `${'#3B82F6'}18`, borderColor: `${'#3B82F6'}33` }]}>
            <Ionicons name="information-circle" size={20} color="#3B82F6" />
            <Text style={[s.infoText, { color: colors.foreground }]}>
              ادعُ صديقاً لينضم لجيزي واحصل على 1 جيجا مجاناً
            </Text>
          </View>

          {/* Step: Invite */}
          {step === 'invite' && (
            <View style={[s.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <Text style={[s.cardTitle, { color: colors.foreground }]}>الخطوة 1: إرسال الدعوة</Text>
              <Text style={[s.cardSub, { color: colors.mutedForeground }]}>أدخل رقم الصديق الذي تريد دعوته</Text>

              <View style={[s.inputRow, { backgroundColor: colors.input, borderColor: colors.border }]}>
                <View style={[s.prefixBox, { borderLeftColor: colors.border }]}>
                  <Text style={[s.prefixText, { color: colors.mutedForeground }]}>+213</Text>
                </View>
                <TextInput
                  style={[s.input, { color: colors.foreground }]}
                  value={receiverPhone}
                  onChangeText={(t) => { setError(''); setReceiverPhone(t.replace(/[^0-9]/g, '')); }}
                  placeholder="07XXXXXXXX"
                  placeholderTextColor={colors.mutedForeground}
                  keyboardType="numeric"
                  maxLength={10}
                  textAlign="right"
                  selectionColor={colors.primary}
                />
              </View>

              {error ? <Text style={[s.errorText, { color: colors.destructive }]}>{error}</Text> : null}

              <TouchableOpacity
                style={[s.btn, { backgroundColor: '#3B82F6' }, loading && s.btnDisabled]}
                onPress={handleSendInvite}
                disabled={loading}
                activeOpacity={0.85}
              >
                {loading
                  ? <ActivityIndicator size="small" color="#fff" />
                  : <Text style={s.btnText}>إرسال الدعوة</Text>
                }
              </TouchableOpacity>
            </View>
          )}

          {/* Step: Invite Sent */}
          {step === 'inviteSent' && (
            <View style={[s.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <View style={s.successIcon}>
                <Ionicons name="checkmark-circle" size={48} color="#22C55E" />
              </View>
              <Text style={[s.cardTitle, { color: colors.foreground }]}>تم إرسال الدعوة!</Text>
              <Text style={[s.cardSub, { color: colors.mutedForeground }]}>
                تم إرسال الدعوة إلى {receiverPhone} بنجاح.{'\n'}
                عندما يقوم صديقك بالتسجيل، يمكنك تفعيل المكافأة.
              </Text>
              <TouchableOpacity
                style={[s.btn, { backgroundColor: '#22C55E' }]}
                onPress={handleStartActivate}
                activeOpacity={0.85}
              >
                <Text style={s.btnText}>تفعيل المكافأة</Text>
              </TouchableOpacity>
            </View>
          )}

          {/* Step: Enter receiver for OTP */}
          {step === 'enterReceiverForOtp' && (
            <View style={[s.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <Text style={[s.cardTitle, { color: colors.foreground }]}>الخطوة 2: تفعيل المكافأة</Text>
              <Text style={[s.cardSub, { color: colors.mutedForeground }]}>أدخل رقم الصديق الذي قمت بدعوته</Text>

              <View style={[s.inputRow, { backgroundColor: colors.input, borderColor: colors.border }]}>
                <View style={[s.prefixBox, { borderLeftColor: colors.border }]}>
                  <Text style={[s.prefixText, { color: colors.mutedForeground }]}>+213</Text>
                </View>
                <TextInput
                  style={[s.input, { color: colors.foreground }]}
                  value={receiverPhone}
                  onChangeText={(t) => { setError(''); setReceiverPhone(t.replace(/[^0-9]/g, '')); }}
                  placeholder="07XXXXXXXX"
                  placeholderTextColor={colors.mutedForeground}
                  keyboardType="numeric"
                  maxLength={10}
                  textAlign="right"
                  selectionColor={colors.primary}
                />
              </View>

              {error ? <Text style={[s.errorText, { color: colors.destructive }]}>{error}</Text> : null}

              <TouchableOpacity
                style={[s.btn, { backgroundColor: '#22C55E' }, loading && s.btnDisabled]}
                onPress={handleSendOtpToReceiver}
                disabled={loading}
                activeOpacity={0.85}
              >
                {loading
                  ? <ActivityIndicator size="small" color="#fff" />
                  : <Text style={s.btnText}>إرسال رمز التحقق للصديق</Text>
                }
              </TouchableOpacity>
            </View>
          )}

          {/* Step: Enter OTP */}
          {step === 'enterOtp' && (
            <View style={[s.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <Text style={[s.cardTitle, { color: colors.foreground }]}>أدخل رمز التحقق</Text>
              <Text style={[s.cardSub, { color: colors.mutedForeground }]}>
                أرسلنا رمزاً إلى هاتف صديقك.{'\n'}اطلب منه مشاركتك الرمز.
              </Text>

              <TextInput
                style={[s.otpInput, { backgroundColor: colors.input, borderColor: colors.border, color: colors.foreground }]}
                value={otp}
                onChangeText={(t) => { setError(''); setOtp(t.replace(/[^0-9]/g, '').slice(0, 6)); }}
                placeholder="XXXXXX"
                placeholderTextColor={colors.mutedForeground}
                keyboardType="numeric"
                maxLength={6}
                textAlign="center"
                selectionColor={colors.primary}
              />

              {error ? <Text style={[s.errorText, { color: colors.destructive }]}>{error}</Text> : null}

              <TouchableOpacity
                style={[s.btn, { backgroundColor: colors.primary }, loading && s.btnDisabled]}
                onPress={handleVerifyAndActivate}
                disabled={loading}
                activeOpacity={0.85}
              >
                {loading
                  ? <ActivityIndicator size="small" color="#fff" />
                  : <Text style={s.btnText}>تفعيل المكافأة</Text>
                }
              </TouchableOpacity>
            </View>
          )}

          {/* Done */}
          {step === 'done' && (
            <View style={[s.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <View style={s.successIcon}>
                <Ionicons name="trophy" size={52} color="#F59E0B" />
              </View>
              <Text style={[s.cardTitle, { color: colors.foreground }]}>{successMsg}</Text>
              <Text style={[s.cardSub, { color: colors.mutedForeground }]}>
                تم إضافة 1 جيجا إلى رصيدك
              </Text>
              <TouchableOpacity
                style={[s.btn, { backgroundColor: colors.primary }]}
                onPress={() => router.back()}
                activeOpacity={0.85}
              >
                <Text style={s.btnText}>العودة</Text>
              </TouchableOpacity>
            </View>
          )}
        </ScrollView>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = (colors: ReturnType<typeof useColors>, insets: ReturnType<typeof useSafeAreaInsets>) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.background },
    header: {
      flexDirection: 'row-reverse',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 20,
      paddingBottom: 16,
      backgroundColor: colors.background,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    headerTitle: { fontSize: 20, fontFamily: 'Inter_700Bold', color: colors.foreground },
    closeBtn: { width: 38, height: 38, borderRadius: 10, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.border },
    scroll: { flex: 1 },
    content: { padding: 16, paddingBottom: insets.bottom + 40 },
    infoBanner: { flexDirection: 'row-reverse', alignItems: 'center', gap: 10, padding: 14, borderRadius: 14, borderWidth: 1, marginBottom: 20 },
    infoText: { flex: 1, fontSize: 13, fontFamily: 'Inter_400Regular', textAlign: 'right', lineHeight: 20 },
    card: { borderRadius: 20, padding: 20, borderWidth: 1 },
    cardTitle: { fontSize: 20, fontFamily: 'Inter_700Bold', textAlign: 'right', marginBottom: 8 },
    cardSub: { fontSize: 14, fontFamily: 'Inter_400Regular', textAlign: 'right', lineHeight: 22, marginBottom: 24 },
    inputRow: { flexDirection: 'row-reverse', alignItems: 'center', borderRadius: 12, borderWidth: 1, marginBottom: 14, overflow: 'hidden' },
    prefixBox: { paddingHorizontal: 14, paddingVertical: 14, borderLeftWidth: 1 },
    prefixText: { fontSize: 14, fontFamily: 'Inter_500Medium' },
    input: { flex: 1, fontSize: 18, paddingHorizontal: 14, paddingVertical: 14, fontFamily: 'Inter_600SemiBold', letterSpacing: 2 },
    otpInput: { borderRadius: 12, borderWidth: 1, paddingVertical: 16, fontSize: 28, fontFamily: 'Inter_700Bold', letterSpacing: 8, marginBottom: 14 },
    errorText: { fontSize: 13, textAlign: 'right', marginBottom: 12, fontFamily: 'Inter_400Regular' },
    btn: { borderRadius: 12, paddingVertical: 16, alignItems: 'center' },
    btnDisabled: { opacity: 0.6 },
    btnText: { fontSize: 16, fontFamily: 'Inter_700Bold', color: '#fff' },
    successIcon: { alignItems: 'center', marginBottom: 16 },
  });
