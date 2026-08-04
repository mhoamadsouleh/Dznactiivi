import AsyncStorage from '@react-native-async-storage/async-storage';

const KEYS = {
  USER_SESSION: 'djezzy_user_session',
  SERVICE_COOLDOWNS: 'djezzy_service_cooldowns',
  STATS: 'djezzy_stats',
};

export interface UserSession {
  msisdn: string;
  phone: string;
  token: string;
  savedTime: string;
}

export interface Stats {
  walk2go: number;
  mgm: number;
  migrations: number;
  paidOffers: Record<string, number>;
  totalActivations: number;
}

const DEFAULT_STATS: Stats = {
  walk2go: 0,
  mgm: 0,
  migrations: 0,
  paidOffers: {},
  totalActivations: 0,
};

// ─── Session ────────────────────────────────────────────────────────────────

export async function saveUserSession(session: UserSession): Promise<void> {
  await AsyncStorage.setItem(KEYS.USER_SESSION, JSON.stringify(session));
}

export async function getUserSession(): Promise<UserSession | null> {
  const data = await AsyncStorage.getItem(KEYS.USER_SESSION);
  if (!data) return null;
  const session = JSON.parse(data) as UserSession;
  const savedTime = new Date(session.savedTime);
  const now = new Date();
  const diffDays = (now.getTime() - savedTime.getTime()) / (1000 * 60 * 60 * 24);
  if (diffDays > 30) {
    await AsyncStorage.removeItem(KEYS.USER_SESSION);
    return null;
  }
  return session;
}

export async function clearUserSession(): Promise<void> {
  await AsyncStorage.removeItem(KEYS.USER_SESSION);
}

// ─── Cooldowns ───────────────────────────────────────────────────────────────

export type ServiceCooldowns = Record<string, string>; // key -> ISO date

export async function getServiceCooldowns(): Promise<ServiceCooldowns> {
  const data = await AsyncStorage.getItem(KEYS.SERVICE_COOLDOWNS);
  return data ? (JSON.parse(data) as ServiceCooldowns) : {};
}

export async function saveServiceCooldown(serviceKey: string): Promise<ServiceCooldowns> {
  const cooldowns = await getServiceCooldowns();
  cooldowns[serviceKey] = new Date().toISOString();
  await AsyncStorage.setItem(KEYS.SERVICE_COOLDOWNS, JSON.stringify(cooldowns));
  return cooldowns;
}

export async function removeServiceCooldown(serviceKey: string): Promise<ServiceCooldowns> {
  const cooldowns = await getServiceCooldowns();
  delete cooldowns[serviceKey];
  await AsyncStorage.setItem(KEYS.SERVICE_COOLDOWNS, JSON.stringify(cooldowns));
  return cooldowns;
}

export function checkCooldown(
  cooldowns: ServiceCooldowns,
  serviceKey: string,
): { active: boolean; remaining: number; minutes: number; seconds: number; message: string } {
  const COOLDOWN_MINUTES = 12;
  const iso = cooldowns[serviceKey];
  if (!iso) return { active: false, remaining: 0, minutes: 0, seconds: 0, message: '' };
  const lastTime = new Date(iso);
  const now = new Date();
  const elapsed = (now.getTime() - lastTime.getTime()) / 1000;
  const cooldownSeconds = COOLDOWN_MINUTES * 60;
  if (elapsed < cooldownSeconds) {
    const remaining = Math.ceil(cooldownSeconds - elapsed);
    const minutes = Math.floor(remaining / 60);
    const seconds = remaining % 60;
    return {
      active: true,
      remaining,
      minutes,
      seconds,
      message: `تلقيت الرد بالفعل\nحاول مجددًا بعد ${minutes} دقيقة و ${seconds} ثانية`,
    };
  }
  return { active: false, remaining: 0, minutes: 0, seconds: 0, message: '' };
}

// ─── Stats ───────────────────────────────────────────────────────────────────

export async function getStats(): Promise<Stats> {
  const data = await AsyncStorage.getItem(KEYS.STATS);
  return data ? { ...DEFAULT_STATS, ...(JSON.parse(data) as Stats) } : { ...DEFAULT_STATS };
}

export async function incrementStat(
  type: 'walk2go' | 'mgm' | 'migration' | 'offer',
  offerName?: string,
): Promise<Stats> {
  const stats = await getStats();
  if (type === 'walk2go') stats.walk2go += 1;
  else if (type === 'mgm') stats.mgm += 1;
  else if (type === 'migration') stats.migrations += 1;
  else if (type === 'offer' && offerName) {
    stats.paidOffers[offerName] = (stats.paidOffers[offerName] ?? 0) + 1;
  }
  stats.totalActivations =
    stats.walk2go + stats.mgm + stats.migrations + Object.values(stats.paidOffers).reduce((a, b) => a + b, 0);
  await AsyncStorage.setItem(KEYS.STATS, JSON.stringify(stats));
  return stats;
}
