import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import {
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
import { maskPhone, msisdnToPhone } from '@/services/djezzyApi';

export default function SettingsScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { session, logout, stats } = useDjezzy();

  const totalOffers = Object.values(stats.paidOffers).reduce((a, b) => a + b, 0);

  const handleLogout = () => {
    Alert.alert('تسجيل الخروج', 'هل تريد تسجيل الخروج وتغيير الرقم؟', [
      { text: 'إلغاء', style: 'cancel' },
      {
        text: 'تسجيل الخروج',
        style: 'destructive',
        onPress: async () => {
          await logout();
          router.replace('/login');
        },
      },
    ]);
  };

  const s = styles(colors, insets);

  return (
    <View style={s.screen}>
      <View style={[s.header, { paddingTop: insets.top + (Platform.OS === 'web' ? 67 : 12) }]}>
        <Text style={s.headerTitle}>الإعدادات</Text>
      </View>

      <ScrollView style={s.scroll} contentContainerStyle={s.content} showsVerticalScrollIndicator={false}>
        {/* Account Card */}
        <View style={[s.accountCard, { backgroundColor: `${colors.primary}18`, borderColor: `${colors.primary}33` }]}>
          <View style={[s.avatarCircle, { backgroundColor: colors.primary }]}>
            <Ionicons name="person" size={26} color="#fff" />
          </View>
          <View style={s.accountInfo}>
            <Text style={[s.accountPhone, { color: colors.foreground }]}>
              {session ? maskPhone(msisdnToPhone(session.msisdn)) : '---'}
            </Text>
            <Text style={[s.accountSub, { color: colors.mutedForeground }]}>جيزي - Djezzy</Text>
          </View>
        </View>

        {/* Stats */}
        <View style={[s.statsRow]}>
          <StatBox label="عروض مدفوعة" value={totalOffers} color={colors.primary} colors={colors} />
          <StatBox label="2 جيجا مجانية" value={stats.walk2go} color="#22C55E" colors={colors} />
          <StatBox label="دعوات MGM" value={stats.mgm} color="#3B82F6" colors={colors} />
        </View>

        {/* Options */}
        <Text style={[s.sectionLabel, { color: colors.mutedForeground }]}>الحساب</Text>

        <SettingRow
          icon="create-outline"
          label="تغيير رقم الهاتف"
          onPress={handleLogout}
          colors={colors}
          showArrow
        />
        <SettingRow
          icon="log-out-outline"
          label="تسجيل الخروج"
          onPress={handleLogout}
          colors={colors}
          danger
        />

        <Text style={[s.sectionLabel, { color: colors.mutedForeground }]}>التطبيق</Text>

        <View style={[s.infoCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <InfoRow label="الإصدار" value="1.0.0" colors={colors} />
          <View style={[s.divider, { backgroundColor: colors.border }]} />
          <InfoRow label="منصة جيزي" value="Djezzy DZ" colors={colors} />
          <View style={[s.divider, { backgroundColor: colors.border }]} />
          <InfoRow label="إجمالي التفعيلات" value={String(stats.totalActivations)} colors={colors} />
        </View>
      </ScrollView>
    </View>
  );
}

function StatBox({
  label, value, color, colors,
}: {
  label: string; value: number; color: string; colors: ReturnType<typeof useColors>;
}) {
  return (
    <View style={[statSt.box, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <Text style={[statSt.value, { color }]}>{value}</Text>
      <Text style={[statSt.label, { color: colors.mutedForeground }]}>{label}</Text>
    </View>
  );
}
const statSt = StyleSheet.create({
  box: { flex: 1, borderRadius: 14, padding: 14, alignItems: 'center', borderWidth: 1 },
  value: { fontSize: 26, fontFamily: 'Inter_700Bold' },
  label: { fontSize: 11, fontFamily: 'Inter_400Regular', textAlign: 'center', marginTop: 4 },
});

function SettingRow({
  icon, label, onPress, colors, danger, showArrow,
}: {
  icon: string; label: string; onPress: () => void;
  colors: ReturnType<typeof useColors>; danger?: boolean; showArrow?: boolean;
}) {
  return (
    <TouchableOpacity
      style={[rowSt.row, { backgroundColor: colors.card, borderColor: colors.border }]}
      onPress={onPress}
      activeOpacity={0.8}
    >
      <View style={[rowSt.iconWrap, { backgroundColor: danger ? `${'#EF4444'}22` : `${colors.primary}22` }]}>
        <Ionicons name={icon as any} size={20} color={danger ? '#EF4444' : colors.primary} />
      </View>
      <Text style={[rowSt.label, { color: danger ? '#EF4444' : colors.foreground }]}>{label}</Text>
      {showArrow && <Ionicons name="chevron-back" size={18} color={colors.mutedForeground} />}
    </TouchableOpacity>
  );
}
const rowSt = StyleSheet.create({
  row: { flexDirection: 'row-reverse', alignItems: 'center', padding: 14, borderRadius: 14, marginBottom: 10, borderWidth: 1, gap: 12 },
  iconWrap: { width: 38, height: 38, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  label: { flex: 1, fontSize: 15, fontFamily: 'Inter_500Medium', textAlign: 'right' },
});

function InfoRow({ label, value, colors }: { label: string; value: string; colors: ReturnType<typeof useColors> }) {
  return (
    <View style={infoSt.row}>
      <Text style={[infoSt.value, { color: colors.foreground }]}>{value}</Text>
      <Text style={[infoSt.label, { color: colors.mutedForeground }]}>{label}</Text>
    </View>
  );
}
const infoSt = StyleSheet.create({
  row: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 12, paddingHorizontal: 4 },
  label: { fontSize: 14, fontFamily: 'Inter_400Regular' },
  value: { fontSize: 14, fontFamily: 'Inter_600SemiBold' },
});

const styles = (colors: ReturnType<typeof useColors>, insets: ReturnType<typeof useSafeAreaInsets>) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.background },
    header: {
      flexDirection: 'row-reverse',
      alignItems: 'center',
      paddingHorizontal: 20,
      paddingBottom: 16,
      backgroundColor: colors.background,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    headerTitle: { fontSize: 22, fontFamily: 'Inter_700Bold', color: colors.foreground },
    scroll: { flex: 1 },
    content: { padding: 16, paddingBottom: 100 },
    accountCard: { flexDirection: 'row-reverse', alignItems: 'center', gap: 14, padding: 16, borderRadius: 16, borderWidth: 1, marginBottom: 20 },
    avatarCircle: { width: 52, height: 52, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
    accountInfo: { flex: 1 },
    accountPhone: { fontSize: 18, fontFamily: 'Inter_700Bold', textAlign: 'right' },
    accountSub: { fontSize: 13, fontFamily: 'Inter_400Regular', textAlign: 'right', marginTop: 3 },
    statsRow: { flexDirection: 'row-reverse', gap: 10, marginBottom: 24 },
    sectionLabel: { fontSize: 12, fontFamily: 'Inter_600SemiBold', textAlign: 'right', marginBottom: 10, textTransform: 'uppercase', letterSpacing: 0.5 },
    infoCard: { borderRadius: 16, paddingHorizontal: 16, borderWidth: 1, marginBottom: 12 },
    divider: { height: 1 },
  });
