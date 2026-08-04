import { Redirect } from 'expo-router';
import { useDjezzy } from '@/context/DjezzyContext';
import { ActivityIndicator, View } from 'react-native';
import { useColors } from '@/hooks/useColors';

export default function Index() {
  const { session, isLoadingSession } = useDjezzy();
  const colors = useColors();

  if (isLoadingSession) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background }}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return <Redirect href={session ? '/(tabs)' : '/login'} />;
}
