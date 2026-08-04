import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useDjezzy } from '@/context/DjezzyContext';
import { useColors } from '@/hooks/useColors';
import { activateWalk2Go, maskPhone, msisdnToPhone } from '@/services/djezzyApi';

type ServiceId = 'walk2go' | 'offers' | 'mgm' | 'info' | 'migration' | 'change';

interface ServiceItem {
  id: ServiceId;
  title: string;
  subtitle: string;
  icon: string;
  iconSet: 'ionicons' | 'mci';
  color: string;
}

export default function HomeScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { session, getCooldownStatus, setCooldownAction } = useDjezzy();
  const [loading2go, setLoading2go] = useState(false);

  const services: ServiceItem[] = [
    { id: 'walk2go',   title: 'تفعيل 2 جيجا',   subtitle: 'أسبوعية مجانية',  icon: 'gift',             iconSet: 'ionicons', color: '#22C55E' },
    { id: 'offers',    title: 'عروض جيزي',        subtitle: '13 عرض مدفوع',    icon: 'pricetag',         iconSet: 'ionicons', color: colors.primary },
    { id: 'mgm',       title: 'دعوة صديق',        subtitle: '1 جيجا مجانية',   icon: 'person-add',       iconSet: 'ionicons', color: '#3B82F6' },
    { id: 'info',      title: 'معلوماتي',          subtitle: 'الرصيد والباقات', icon: 'phone-portrait',   iconSet: 'ionicons', color: '#A855F7' },
    { id: 'migration', title: 'تحويل الشريحة',    subtitle: 'تغيير نوع الاشتراك', icon: 'swap-horizontal', iconSet: 'ionicons', color: '#F59E0B' },
    { id: 'change',    title: 'تغيير الرقم',       subtitle: 'رقم آخر',          icon: 'create',           iconSet: 'ionicons', color: '#EF4444' },
  ];

  const handleService = async (id: ServiceId) => {
    if (!session) { router.replace('/login'); return; }

    if (id === 'walk2go') {
      const cdKey = 'walk_2go';
      const cd = getCooldownStatus(cdKey);
      if (cd.active) {
        Alert.alert('انتظر', cd.message);
        return;
      }
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      setLoading2go(true);
      const result = await activateWalk2Go(session.token, session.msisdn);
      setLoading2go(false);

      if (result.tokenExpired) {
        Alert.alert('انتهت الجلسة', 'يرجى تسجيل الدخول مجدداً', [{ text: 'حسناً', onPress: () => router.replace('/login') }]);
        return;
      }
      if (result.success) {
        await setCooldownAction(cdKey);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        Alert.alert('نجاح', `تم تفعيل 2 جيجا أسبوعية بنجاح!\n\nالرقم: ${maskPhone(msisdnToPhone(session.msisdn))}`);
      } else if (result.statusCode === 403) {
        await setCooldownAction(cdKey);
        Alert.alert('غير متاح', `لإستفادة من 2 جيجا أسبوعية:\n\nاشحن 100 دج شهرياً وفعّل عرض "2Go بـ 100 دج" للاستفادة من 2 جيجا أسبوعياً لمدة 4 أسابيع.`);
      } else if (result.statusCode && [402, 404, 405, 409].includes(result.statusCode)) {
        await setCooldownAction(cdKey);
        Alert.alert('غير متاح', result.serverMessage || 'لم يكتمل الأسبوع بعد');
      } else {
        Alert.alert('خطأ', result.error || result.serverMessage || 'حدث خطأ غير متوقع');
      }
      return;
    }

    if (id === 'offers') { router.push('/(tabs)/offers'); return; }
    if (id === 'mgm') { router.push('/mgm'); return; }
    if (id === 'info') { router.push('/(tabs)/info'); return; }
    if (id === 'migration') { router.push('/migration'); return; }
    if (id === 'change') {
      Alert.alert('تغيير الرقم', 'هل تريد تغيير رقم الهاتف؟', [
        { text: 'إلغاء', style: 'cancel' },
        { text: 'تغيير', style: 'destructive', onPress: () => router.replace('/login') },
      ]);
    }
  };

  const s = styles(colors, insets);
  const cd2go = getCooldownStatus('walk_2go');

  return (
    <View style={s.screen}>
      {/* Header */}
      <View style={[s.header, { paddingTop: insets.top + (Platform.OS === 'web' ? 67 : 12) }]}>
        <View>
          <Text style={s.greeting}>مرحباً</Text>
          <Text style={s.phone}>{session ? maskPhone(msisdnToPhone(session.msisdn)) : '---'}</Text>
        </View>
        <LinearGradient colors={[colors.primary, colors.accent]} style={s.logoSmall}>
          <Ionicons name="wifi" size={22} color="#fff" />
        </LinearGradient>
      </View>

      <ScrollView
        style={s.scroll}
        contentContainerStyle={s.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* 2Go Hero Card */}
        <TouchableOpacity
          style={s.heroCard}
          onPress={() => handleService('walk2go')}
          activeOpacity={0.88}
          disabled={loading2go}
        >
          <LinearGradient colors={['#166534', '#15803D', '#16A34A']} style={s.heroGradient}>
            <View style={s.heroContent}>
              <View>
                <Text style={s.heroLabel}>تفعيل 2 جيجا</Text>
                <Text style={s.heroSub}>أسبوعية مجانية</Text>
                {cd2go.active && (
                  <Text style={s.heroCd}>انتظر {cd2go.minutes}د {cd2go.seconds}ث</Text>
                )}
              </View>
              <View style={s.heroIconWrap}>
                {loading2go
                  ? <ActivityIndicator size="large" color="#fff" />
                  : <Ionicons name="gift" size={42} color="#fff" />
                }
              </View>
            </View>
          </LinearGradient>
        </TouchableOpacity>

        {/* Grid */}
        <Text style={s.sectionTitle}>الخدمات</Text>
        <View style={s.grid}>
          {services.filter((s) => s.id !== 'walk2go').map((svc) => (
            <ServiceCard
              key={svc.id}
              svc={svc}
              onPress={() => handleService(svc.id)}
              colors={colors}
            />
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

function ServiceCard({
  svc,
  onPress,
  colors,
}: {
  svc: ServiceItem;
  onPress: () => void;
  colors: ReturnType<typeof useColors>;
}) {
  return (
    <TouchableOpacity
      style={[cardStyles.card, { backgroundColor: colors.card, borderColor: colors.border }]}
      onPress={onPress}
      activeOpacity={0.85}
    >
      <View style={[cardStyles.iconWrap, { backgroundColor: `${svc.color}22` }]}>
        <Ionicons name={svc.icon as any} size={26} color={svc.color} />
      </View>
      <Text style={[cardStyles.title, { color: colors.foreground }]}>{svc.title}</Text>
      <Text style={[cardStyles.sub, { color: colors.mutedForeground }]}>{svc.subtitle}</Text>
    </TouchableOpacity>
  );
}

const cardStyles = StyleSheet.create({
  card: {
    width: '47%',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    alignItems: 'flex-end',
  },
  iconWrap: {
    width: 48,
    height: 48,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  title: { fontSize: 15, fontFamily: 'Inter_700Bold', textAlign: 'right', marginBottom: 4 },
  sub: { fontSize: 12, fontFamily: 'Inter_400Regular', textAlign: 'right' },
});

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
    greeting: { fontSize: 13, color: colors.mutedForeground, textAlign: 'right', fontFamily: 'Inter_400Regular' },
    phone: { fontSize: 18, fontFamily: 'Inter_700Bold', color: colors.foreground, textAlign: 'right' },
    logoSmall: { width: 42, height: 42, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
    scroll: { flex: 1 },
    scrollContent: { padding: 16, paddingBottom: 100 },
    heroCard: { borderRadius: 20, overflow: 'hidden', marginBottom: 24, shadowColor: '#22C55E', shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.3, shadowRadius: 16, elevation: 10 },
    heroGradient: { padding: 24 },
    heroContent: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between' },
    heroLabel: { fontSize: 22, fontFamily: 'Inter_700Bold', color: '#fff', textAlign: 'right' },
    heroSub: { fontSize: 14, color: 'rgba(255,255,255,0.8)', textAlign: 'right', marginTop: 4, fontFamily: 'Inter_400Regular' },
    heroCd: { fontSize: 12, color: 'rgba(255,255,255,0.7)', textAlign: 'right', marginTop: 6, fontFamily: 'Inter_500Medium' },
    heroIconWrap: { width: 70, height: 70, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.15)', alignItems: 'center', justifyContent: 'center' },
    sectionTitle: { fontSize: 16, fontFamily: 'Inter_700Bold', color: colors.foreground, textAlign: 'right', marginBottom: 14 },
    grid: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 12 },
  });
