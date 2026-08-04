import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useDjezzy } from '@/context/DjezzyContext';
import { useColors } from '@/hooks/useColors';
import { ProductBalance, BalanceData, getBalance, getConnectedProducts, maskPhone, msisdnToPhone } from '@/services/djezzyApi';

export default function InfoScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { session } = useDjezzy();
  const [loading, setLoading] = useState(false);
  const [balance, setBalance] = useState<BalanceData | null>(null);
  const [products, setProducts] = useState<ProductBalance[] | null>(null);
  const [lastFetch, setLastFetch] = useState<Date | null>(null);

  const fetchInfo = useCallback(async () => {
    if (!session) { router.replace('/login'); return; }
    setLoading(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

    const [balResult, prodResult] = await Promise.all([
      getBalance(session.token, session.msisdn),
      getConnectedProducts(session.token, session.msisdn),
    ]);

    setLoading(false);

    if (balResult.tokenExpired || prodResult.tokenExpired) {
      Alert.alert('انتهت الجلسة', 'يرجى تسجيل الدخول مجدداً', [
        { text: 'حسناً', onPress: () => router.replace('/login') },
      ]);
      return;
    }

    if (balResult.success && balResult.data) setBalance(balResult.data);
    if (prodResult.success) setProducts(prodResult.products ?? []);
    setLastFetch(new Date());
  }, [session]);

  const s = styles(colors, insets);

  return (
    <View style={s.screen}>
      <View style={[s.header, { paddingTop: insets.top + (Platform.OS === 'web' ? 67 : 12) }]}>
        <Text style={s.headerTitle}>معلوماتي</Text>
        <TouchableOpacity
          style={[s.refreshBtn, { backgroundColor: colors.card, borderColor: colors.border }]}
          onPress={fetchInfo}
          disabled={loading}
        >
          {loading
            ? <ActivityIndicator size="small" color={colors.primary} />
            : <Ionicons name="refresh" size={20} color={colors.primary} />
          }
        </TouchableOpacity>
      </View>

      <ScrollView
        style={s.scroll}
        contentContainerStyle={s.content}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={fetchInfo} tintColor={colors.primary} />}
      >
        {!balance && !loading && (
          <View style={s.empty}>
            <View style={[s.emptyIcon, { backgroundColor: `${colors.primary}22` }]}>
              <Ionicons name="phone-portrait-outline" size={40} color={colors.primary} />
            </View>
            <Text style={[s.emptyTitle, { color: colors.foreground }]}>لا توجد معلومات</Text>
            <Text style={[s.emptySub, { color: colors.mutedForeground }]}>اضغط على زر التحديث لجلب معلومات حسابك</Text>
            <TouchableOpacity style={[s.fetchBtn, { backgroundColor: colors.primary }]} onPress={fetchInfo}>
              <Text style={s.fetchBtnText}>تحديث</Text>
            </TouchableOpacity>
          </View>
        )}

        {balance && (
          <>
            {/* Phone */}
            <View style={[s.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <View style={s.cardRow}>
                <Text style={[s.cardValue, { color: colors.foreground }]}>
                  {maskPhone(msisdnToPhone(session?.msisdn ?? ''))}
                </Text>
                <View style={[s.cardIcon, { backgroundColor: `${'#A855F7'}22` }]}>
                  <Ionicons name="phone-portrait" size={22} color="#A855F7" />
                </View>
              </View>
              <Text style={[s.cardLabel, { color: colors.mutedForeground }]}>رقم الهاتف</Text>
            </View>

            {/* Balance */}
            <View style={[s.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <View style={s.cardRow}>
                <View style={s.balanceRight}>
                  <Text style={[s.balanceNum, { color: colors.primary }]}>{balance.mainBalance}</Text>
                  <Text style={[s.balanceDzd, { color: colors.mutedForeground }]}>دج</Text>
                </View>
                <View style={[s.cardIcon, { backgroundColor: `${colors.primary}22` }]}>
                  <Ionicons name="wallet" size={22} color={colors.primary} />
                </View>
              </View>
              <Text style={[s.cardLabel, { color: colors.mutedForeground }]}>الرصيد الرئيسي</Text>
            </View>

            {/* Subscription */}
            {balance.subscriptionType && (
              <View style={[s.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <View style={s.cardRow}>
                  <Text style={[s.cardValue, { color: colors.foreground }]}>{balance.subscriptionType}</Text>
                  <View style={[s.cardIcon, { backgroundColor: `${'#F59E0B'}22` }]}>
                    <Ionicons name="ribbon" size={22} color="#F59E0B" />
                  </View>
                </View>
                <Text style={[s.cardLabel, { color: colors.mutedForeground }]}>نوع الاشتراك</Text>
              </View>
            )}
          </>
        )}

        {/* Products */}
        {products !== null && (
          <View style={s.section}>
            <Text style={[s.sectionTitle, { color: colors.foreground }]}>الباقات النشطة</Text>
            {products.length === 0 ? (
              <View style={[s.emptyProducts, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <Ionicons name="cube-outline" size={28} color={colors.mutedForeground} />
                <Text style={[s.emptyProductsText, { color: colors.mutedForeground }]}>لا توجد باقات نشطة</Text>
              </View>
            ) : (
              products.map((prod, idx) => (
                <View key={idx} style={[s.productCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                  <View style={s.productTop}>
                    <Text style={[s.productData, { color: colors.primary }]}>{prod.displayAmount}</Text>
                    <Text style={[s.productName, { color: colors.foreground }]}>{prod.name}</Text>
                  </View>
                  <View style={s.productBottom}>
                    <Ionicons name="time-outline" size={12} color={colors.mutedForeground} />
                    <Text style={[s.productExpiry, { color: colors.mutedForeground }]}>ينتهي: {prod.expiryAt}</Text>
                  </View>
                </View>
              ))
            )}
          </View>
        )}

        {lastFetch && (
          <Text style={[s.lastUpdate, { color: colors.mutedForeground }]}>
            آخر تحديث: {lastFetch.toLocaleTimeString('ar-DZ')}
          </Text>
        )}
      </ScrollView>
    </View>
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
    headerTitle: { fontSize: 22, fontFamily: 'Inter_700Bold', color: colors.foreground },
    refreshBtn: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
    scroll: { flex: 1 },
    content: { padding: 16, paddingBottom: 100 },
    empty: { alignItems: 'center', paddingVertical: 40 },
    emptyIcon: { width: 80, height: 80, borderRadius: 24, alignItems: 'center', justifyContent: 'center', marginBottom: 16 },
    emptyTitle: { fontSize: 18, fontFamily: 'Inter_700Bold', textAlign: 'center', marginBottom: 8 },
    emptySub: { fontSize: 14, fontFamily: 'Inter_400Regular', textAlign: 'center', paddingHorizontal: 32, lineHeight: 22 },
    fetchBtn: { marginTop: 20, paddingHorizontal: 32, paddingVertical: 14, borderRadius: 12 },
    fetchBtnText: { fontSize: 15, fontFamily: 'Inter_700Bold', color: '#fff' },
    card: { borderRadius: 16, padding: 16, borderWidth: 1, marginBottom: 12 },
    cardRow: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 },
    cardIcon: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
    cardValue: { fontSize: 18, fontFamily: 'Inter_600SemiBold', textAlign: 'right' },
    cardLabel: { fontSize: 12, fontFamily: 'Inter_400Regular', textAlign: 'right' },
    balanceRight: { flexDirection: 'row-reverse', alignItems: 'flex-end', gap: 4 },
    balanceNum: { fontSize: 32, fontFamily: 'Inter_700Bold' },
    balanceDzd: { fontSize: 14, fontFamily: 'Inter_500Medium', marginBottom: 4 },
    section: { marginTop: 8 },
    sectionTitle: { fontSize: 16, fontFamily: 'Inter_700Bold', textAlign: 'right', marginBottom: 12 },
    emptyProducts: { borderRadius: 16, padding: 24, borderWidth: 1, alignItems: 'center', gap: 8 },
    emptyProductsText: { fontSize: 14, fontFamily: 'Inter_400Regular' },
    productCard: { borderRadius: 14, padding: 14, borderWidth: 1, marginBottom: 10 },
    productTop: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
    productName: { fontSize: 14, fontFamily: 'Inter_600SemiBold', textAlign: 'right', flex: 1 },
    productData: { fontSize: 18, fontFamily: 'Inter_700Bold' },
    productBottom: { flexDirection: 'row-reverse', alignItems: 'center', gap: 4 },
    productExpiry: { fontSize: 12, fontFamily: 'Inter_400Regular' },
    lastUpdate: { fontSize: 11, textAlign: 'center', marginTop: 16, fontFamily: 'Inter_400Regular' },
  });
