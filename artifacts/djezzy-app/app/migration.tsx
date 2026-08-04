import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useDjezzy } from '@/context/DjezzyContext';
import { useColors } from '@/hooks/useColors';
import { MigrationOption, executeMigration, getMigrationOptions } from '@/services/djezzyApi';

export default function MigrationScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { session, getCooldownStatus, setCooldownAction, recordStat } = useDjezzy();

  const [loading, setLoading] = useState(true);
  const [executing, setExecuting] = useState(false);
  const [options, setOptions] = useState<MigrationOption[]>([]);
  const [error, setError] = useState('');
  const [done, setDone] = useState('');

  useEffect(() => { loadOptions(); }, []);

  const loadOptions = async () => {
    if (!session) return;
    setLoading(true);
    setError('');

    const cd = getCooldownStatus('migration');
    if (cd.active) {
      setError(cd.message);
      setLoading(false);
      return;
    }

    const result = await getMigrationOptions(session.token, session.msisdn);
    setLoading(false);

    if (result.tokenExpired) {
      Alert.alert('انتهت الجلسة', 'يرجى تسجيل الدخول مجدداً', [
        { text: 'حسناً', onPress: () => router.replace('/login') },
      ]);
      return;
    }
    if (!result.success) {
      setError(result.error ?? 'فشل جلب الخيارات');
      return;
    }
    setOptions(result.options ?? []);
  };

  const handleSelect = (opt: MigrationOption) => {
    Alert.alert(
      'تأكيد التحويل',
      `هل تريد تحويل شريحتك\nمن: ${opt.from}\nإلى: ${opt.to}؟`,
      [
        { text: 'إلغاء', style: 'cancel' },
        {
          text: 'تأكيد',
          onPress: async () => {
            if (!session) return;
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
            setExecuting(true);
            const result = await executeMigration(session.token, session.msisdn, opt.id);
            setExecuting(false);

            if (result.tokenExpired) {
              Alert.alert('انتهت الجلسة', 'يرجى تسجيل الدخول مجدداً', [
                { text: 'حسناً', onPress: () => router.replace('/login') },
              ]);
              return;
            }
            await setCooldownAction('migration');
            if (result.success) {
              await recordStat('migration');
              Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
              setDone(result.message ?? 'تمت عملية التحول بنجاح');
            } else {
              Alert.alert('فشل التحويل', result.error ?? 'حاول مرة أخرى');
            }
          },
        },
      ],
    );
  };

  const s = styles(colors, insets);

  return (
    <View style={s.screen}>
      <View style={[s.header, { paddingTop: insets.top + (Platform.OS === 'web' ? 67 : 16) }]}>
        <Text style={s.headerTitle}>تحويل الشريحة</Text>
        <TouchableOpacity style={s.closeBtn} onPress={() => router.back()}>
          <Ionicons name="close" size={22} color={colors.foreground} />
        </TouchableOpacity>
      </View>

      <ScrollView style={s.scroll} contentContainerStyle={s.content}>
        {loading && (
          <View style={s.center}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={[s.loadingText, { color: colors.mutedForeground }]}>جاري جلب الخيارات...</Text>
          </View>
        )}

        {error ? (
          <View style={[s.errorCard, { backgroundColor: `${'#EF4444'}18`, borderColor: `${'#EF4444'}33` }]}>
            <Ionicons name="warning" size={22} color="#EF4444" />
            <Text style={[s.errorText, { color: colors.foreground }]}>{error}</Text>
            <TouchableOpacity style={[s.retryBtn, { backgroundColor: colors.primary }]} onPress={loadOptions}>
              <Text style={s.retryBtnText}>إعادة المحاولة</Text>
            </TouchableOpacity>
          </View>
        ) : null}

        {done ? (
          <View style={[s.successCard, { backgroundColor: `${'#22C55E'}18`, borderColor: `${'#22C55E'}33` }]}>
            <Ionicons name="checkmark-circle" size={48} color="#22C55E" />
            <Text style={[s.successTitle, { color: colors.foreground }]}>تم التحويل بنجاح!</Text>
            <Text style={[s.successSub, { color: colors.mutedForeground }]}>{done}</Text>
            <TouchableOpacity style={[s.doneBtn, { backgroundColor: colors.primary }]} onPress={() => router.back()}>
              <Text style={s.doneBtnText}>العودة</Text>
            </TouchableOpacity>
          </View>
        ) : null}

        {!loading && !error && !done && options.length === 0 && (
          <View style={s.center}>
            <Ionicons name="swap-horizontal-outline" size={48} color={colors.mutedForeground} />
            <Text style={[s.emptyText, { color: colors.mutedForeground }]}>لا توجد خيارات تحويل متاحة</Text>
          </View>
        )}

        {!loading && !done && options.map((opt, idx) => (
          <TouchableOpacity
            key={String(opt.id)}
            style={[s.optCard, { backgroundColor: colors.card, borderColor: colors.border }]}
            onPress={() => handleSelect(opt)}
            disabled={executing}
            activeOpacity={0.85}
          >
            <View style={s.optContent}>
              <View style={[s.optIcon, { backgroundColor: `${'#F59E0B'}22` }]}>
                <Ionicons name="swap-horizontal" size={22} color="#F59E0B" />
              </View>
              <View style={s.optText}>
                <Text style={[s.optTitle, { color: colors.foreground }]}>
                  {opt.from} ← {opt.to}
                </Text>
                {opt.description ? (
                  <Text style={[s.optDesc, { color: colors.mutedForeground }]} numberOfLines={2}>
                    {opt.description}
                  </Text>
                ) : null}
              </View>
              {executing
                ? <ActivityIndicator size="small" color={colors.primary} />
                : <Ionicons name="chevron-back" size={18} color={colors.mutedForeground} />
              }
            </View>
            <View style={[s.numBadge, { backgroundColor: colors.muted }]}>
              <Text style={[s.numText, { color: colors.mutedForeground }]}>{idx + 1}</Text>
            </View>
          </TouchableOpacity>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = (colors: ReturnType<typeof useColors>, insets: ReturnType<typeof useSafeAreaInsets>) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.background },
    header: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingBottom: 16, backgroundColor: colors.background, borderBottomWidth: 1, borderBottomColor: colors.border },
    headerTitle: { fontSize: 20, fontFamily: 'Inter_700Bold', color: colors.foreground },
    closeBtn: { width: 38, height: 38, borderRadius: 10, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.border },
    scroll: { flex: 1 },
    content: { padding: 16, paddingBottom: insets.bottom + 40 },
    center: { alignItems: 'center', paddingVertical: 40, gap: 12 },
    loadingText: { fontSize: 14, fontFamily: 'Inter_400Regular' },
    errorCard: { borderRadius: 16, padding: 20, borderWidth: 1, alignItems: 'center', gap: 12 },
    errorText: { fontSize: 15, fontFamily: 'Inter_500Medium', textAlign: 'center' },
    retryBtn: { paddingHorizontal: 24, paddingVertical: 12, borderRadius: 10, marginTop: 4 },
    retryBtnText: { fontSize: 14, fontFamily: 'Inter_700Bold', color: '#fff' },
    successCard: { borderRadius: 20, padding: 28, borderWidth: 1, alignItems: 'center', gap: 12 },
    successTitle: { fontSize: 22, fontFamily: 'Inter_700Bold', textAlign: 'center' },
    successSub: { fontSize: 14, fontFamily: 'Inter_400Regular', textAlign: 'center', lineHeight: 22 },
    doneBtn: { paddingHorizontal: 32, paddingVertical: 14, borderRadius: 12, marginTop: 4 },
    doneBtnText: { fontSize: 15, fontFamily: 'Inter_700Bold', color: '#fff' },
    emptyText: { fontSize: 15, fontFamily: 'Inter_400Regular', textAlign: 'center' },
    optCard: { borderRadius: 16, padding: 16, borderWidth: 1, marginBottom: 12, flexDirection: 'row-reverse', alignItems: 'center', overflow: 'hidden' },
    optContent: { flex: 1, flexDirection: 'row-reverse', alignItems: 'center', gap: 12 },
    optIcon: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
    optText: { flex: 1 },
    optTitle: { fontSize: 15, fontFamily: 'Inter_600SemiBold', textAlign: 'right' },
    optDesc: { fontSize: 12, fontFamily: 'Inter_400Regular', textAlign: 'right', marginTop: 4, lineHeight: 18 },
    numBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, marginLeft: 6 },
    numText: { fontSize: 12, fontFamily: 'Inter_600SemiBold' },
  });
