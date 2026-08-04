import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  ServiceCooldowns,
  Stats,
  UserSession,
  checkCooldown,
  clearUserSession,
  getServiceCooldowns,
  getStats,
  getUserSession,
  incrementStat,
  removeServiceCooldown,
  saveServiceCooldown,
  saveUserSession,
} from '@/services/storage';
import { sendOtp, verifyOtp } from '@/services/djezzyApi';

interface CooldownStatus {
  active: boolean;
  remaining: number;
  minutes: number;
  seconds: number;
  message: string;
}

interface DjezzyContextType {
  session: UserSession | null;
  isLoadingSession: boolean;

  cooldowns: ServiceCooldowns;
  stats: Stats;

  // Auth
  sendOtpAction: (phone: string) => Promise<{ success: boolean; error?: string }>;
  verifyOtpAction: (phone: string, otp: string) => Promise<{ success: boolean; error?: string }>;
  loginWithSession: (session: UserSession) => Promise<void>;
  logout: () => Promise<void>;

  // Cooldowns
  getCooldownStatus: (serviceKey: string) => CooldownStatus;
  setCooldownAction: (serviceKey: string) => Promise<void>;
  clearCooldownAction: (serviceKey: string) => Promise<void>;
  refreshCooldowns: () => Promise<void>;

  // Stats
  recordStat: (type: 'walk2go' | 'mgm' | 'migration' | 'offer', offerName?: string) => Promise<void>;
  refreshStats: () => Promise<void>;
}

const DjezzyContext = createContext<DjezzyContextType | null>(null);

export function DjezzyProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<UserSession | null>(null);
  const [isLoadingSession, setIsLoadingSession] = useState(true);
  const [cooldowns, setCooldowns] = useState<ServiceCooldowns>({});
  const [stats, setStats] = useState<Stats>({
    walk2go: 0, mgm: 0, migrations: 0, paidOffers: {}, totalActivations: 0,
  });

  // Cooldown refresh timer
  const cooldownTimer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    (async () => {
      const [s, c, st] = await Promise.all([getUserSession(), getServiceCooldowns(), getStats()]);
      setSession(s);
      setCooldowns(c);
      setStats(st);
      setIsLoadingSession(false);
    })();
  }, []);

  // Refresh cooldowns every 10s so timers stay updated
  useEffect(() => {
    cooldownTimer.current = setInterval(async () => {
      const c = await getServiceCooldowns();
      setCooldowns({ ...c });
    }, 10_000);
    return () => { if (cooldownTimer.current) clearInterval(cooldownTimer.current); };
  }, []);

  const sendOtpAction = useCallback(async (phone: string) => {
    return sendOtp(phone);
  }, []);

  const verifyOtpAction = useCallback(async (phone: string, otp: string) => {
    const result = await verifyOtp(phone, otp);
    if (result.success && result.token) {
      const msisdn = '213' + phone.slice(1);
      const newSession: UserSession = { msisdn, phone, token: result.token, savedTime: new Date().toISOString() };
      await saveUserSession(newSession);
      setSession(newSession);
    }
    return { success: result.success, error: result.error };
  }, []);

  const loginWithSession = useCallback(async (s: UserSession) => {
    await saveUserSession(s);
    setSession(s);
  }, []);

  const logout = useCallback(async () => {
    await clearUserSession();
    setSession(null);
  }, []);

  const getCooldownStatus = useCallback(
    (serviceKey: string): CooldownStatus => checkCooldown(cooldowns, serviceKey),
    [cooldowns],
  );

  const setCooldownAction = useCallback(async (serviceKey: string) => {
    const updated = await saveServiceCooldown(serviceKey);
    setCooldowns({ ...updated });
  }, []);

  const clearCooldownAction = useCallback(async (serviceKey: string) => {
    const updated = await removeServiceCooldown(serviceKey);
    setCooldowns({ ...updated });
  }, []);

  const refreshCooldowns = useCallback(async () => {
    const c = await getServiceCooldowns();
    setCooldowns({ ...c });
  }, []);

  const recordStat = useCallback(
    async (type: 'walk2go' | 'mgm' | 'migration' | 'offer', offerName?: string) => {
      const updated = await incrementStat(type, offerName);
      setStats({ ...updated });
    },
    [],
  );

  const refreshStats = useCallback(async () => {
    const s = await getStats();
    setStats({ ...s });
  }, []);

  return (
    <DjezzyContext.Provider
      value={{
        session,
        isLoadingSession,
        cooldowns,
        stats,
        sendOtpAction,
        verifyOtpAction,
        loginWithSession,
        logout,
        getCooldownStatus,
        setCooldownAction,
        clearCooldownAction,
        refreshCooldowns,
        recordStat,
        refreshStats,
      }}
    >
      {children}
    </DjezzyContext.Provider>
  );
}

export function useDjezzy() {
  const ctx = useContext(DjezzyContext);
  if (!ctx) throw new Error('useDjezzy must be used inside DjezzyProvider');
  return ctx;
}
