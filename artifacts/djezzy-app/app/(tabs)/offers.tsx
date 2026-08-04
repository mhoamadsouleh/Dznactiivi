import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useDjezzy } from '@/context/DjezzyContext';
import { useColors } from '@/hooks/useColors';
import { PAID_OFFERS, PaidOffer, activatePaidOffer } from '@/services/djezzyApi';

export default function OffersScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { session, getCooldownStatus, setCooldownAction, recordStat } = useDjezzy();
  const [loadingCode, setLoadingCode] = useState<string | null>(null);

  const handleActivate = async (offer: PaidOffer) => {
    if (!session) { router.replace('/login'); return; }

    const cdKey = `paid_${offer.code}`;
    const cd = getCooldownStatus(cdKey);
    if (cd.active) {
      Alert.alert('انتظر', cd.message);
      return;
    }

    Alert.alert(
      'تأكيد التفعيل',
      `${offer.name}\n\nالبيانات: ${offer.amount}\nالمدة: ${offer.duration}\nالسعر: ${offer.price} دج\n\nهل تريد تفعيل هذا العرض؟`,
      [
        { text: 'إلغاء', style: 'cancel' },
        {
          text: 'تفعيل',
          onPress: async () => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
            setLoadingCode(offer.code);
            const result = await activatePaidOffer(session.token, session.msisdn, offer);
            setLoadingCode(null);

            if (result.tokenExpired) {
              Alert.alert('انتهت الجلسة', 'يرجى تسجيل الدخول مجدداً', [
                { text: 'حسناً', onPress: () => router.replace('/login') },
              ]);
              return;
            }
            if (result.success) {
              await setCooldownAction(cdKey);
              await recordStat('offer', offer.name);
              Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
              Alert.alert('تم التفعيل', `تم تفعيل ${offer.name} بنجاح!`);
            } else {
              await setCooldownAction(cdKey);
              Alert.alert('فشل التفعيل', result.error ?? 'حاول مرة أخرى');
            }
          },
        },
      ],
    );
  };

  const s = styles(colors, insets);

  return (
    <View style={s.screen}>
      <View style={[s.header, { paddingTop: insets.top + (Platform.OS === 'web' ? 67 : 12) }]}>
        <Text style={s.headerTitle}>عروض جيزي</Text>
        <View style={s.badge}>
          <Text style={s.badgeText}>{PAID_OFFERS.length}</Text>
        </View>
      </View>

      <FlatList
        data={PAID_OFFERS}
        keyExtractor={(item) => item.code}
        contentContainerStyle={s.list}
        showsVerticalScrollIndicator={false}
        renderItem={({ item }) => {
          const cd = getCooldownStatus(`paid_${item.code}`);
          const isLoading = loadingCode === item.code;
          return (
            <OfferCard
              offer={item}
              onActivate={handleActivate}
              loading={isLoading}
              cooldown={cd}
              colors={colors}
            />
          );
        }}
      />
    </View>
  );
}

function OfferCard({
  offer,
  onActivate,
  loading,
  cooldown,
  colors,
}: {
  offer: PaidOffer;
  onActivate: (o: PaidOffer) => void;
  loading: boolean;
  cooldown: { active: boolean; minutes: number; seconds: number };
  colors: ReturnType<typeof useColors>;
}) {
  const dataColor = offer.amount.includes('GB') ? colors.primary : '#3B82F6';

  return (
    <View style={[cardSt.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <View style={cardSt.top}>
        {/* Data badge */}
        <View style={[cardSt.dataBadge, { backgroundColor: `${dataColor}22` }]}>
          <Text style={[cardSt.dataText, { color: dataColor }]}>{offer.amount}</Text>
        </View>
        {/* Price & duration */}
        <View style={cardSt.info}>
          <Text style={[cardSt.price, { color: colors.foreground }]}>{offer.price} دج</Text>
          <View style={[cardSt.durationTag, { backgroundColor: colors.muted }]}>
            <Ionicons name="time-outline" size={11} color={colors.mutedForeground} />
            <Text style={[cardSt.durationText, { color: colors.mutedForeground }]}>{offer.duration}</Text>
          </View>
        </View>
      </View>

      <Text style={[cardSt.label, { color: colors.foreground }]}>{offer.label}</Text>

      {cooldown.active && (
        <View style={cardSt.cdRow}>
          <Ionicons name="time" size={12} color={colors.mutedForeground} />
          <Text style={[cardSt.cdText, { color: colors.mutedForeground }]}>
            انتظر {cooldown.minutes}د {cooldown.seconds}ث
          </Text>
        </View>
      )}

      <TouchableOpacity
        style={[
          cardSt.btn,
          { backgroundColor: cooldown.active ? colors.muted : colors.primary },
          loading && cardSt.btnLoading,
        ]}
        onPress={() => onActivate(offer)}
        disabled={loading || cooldown.active}
        activeOpacity={0.85}
      >
        {loading ? (
          <ActivityIndicator size="small" color="#fff" />
        ) : (
          <Text style={[cardSt.btnText, { color: cooldown.active ? colors.mutedForeground : '#fff' }]}>
            {cooldown.active ? 'غير متاح' : 'تفعيل'}
          </Text>
        )}
      </TouchableOpacity>
    </View>
  );
}

const cardSt = StyleSheet.create({
  card: { borderRadius: 16, padding: 16, borderWidth: 1, marginBottom: 12 },
  top: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  dataBadge: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 10 },
  dataText: { fontSize: 18, fontFamily: 'Inter_700Bold' },
  info: { alignItems: 'flex-end', gap: 6 },
  price: { fontSize: 20, fontFamily: 'Inter_700Bold' },
  durationTag: { flexDirection: 'row-reverse', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  durationText: { fontSize: 11, fontFamily: 'Inter_500Medium' },
  label: { fontSize: 13, fontFamily: 'Inter_400Regular', textAlign: 'right', marginBottom: 12 },
  cdRow: { flexDirection: 'row-reverse', alignItems: 'center', gap: 4, marginBottom: 10 },
  cdText: { fontSize: 12, fontFamily: 'Inter_400Regular' },
  btn: { borderRadius: 10, paddingVertical: 12, alignItems: 'center' },
  btnLoading: { opacity: 0.7 },
  btnText: { fontSize: 15, fontFamily: 'Inter_700Bold' },
});

const styles = (colors: ReturnType<typeof useColors>, insets: ReturnType<typeof useSafeAreaInsets>) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.background },
    header: {
      flexDirection: 'row-reverse',
      alignItems: 'center',
      justifyContent: 'flex-start',
      gap: 10,
      paddingHorizontal: 20,
      paddingBottom: 16,
      backgroundColor: colors.background,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    headerTitle: { fontSize: 22, fontFamily: 'Inter_700Bold', color: colors.foreground },
    badge: { backgroundColor: `${colors.primary}33`, paddingHorizontal: 10, paddingVertical: 3, borderRadius: 20 },
    badgeText: { fontSize: 13, fontFamily: 'Inter_700Bold', color: colors.primary },
    list: { padding: 16, paddingBottom: 100 },
  });
