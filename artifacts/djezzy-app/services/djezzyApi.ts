const CLIENT_ID = '87pIExRhxBb3_wGsA5eSEfyATloa';
const CLIENT_SECRET = 'uf82p68Bgisp8Yg1Uz8Pf6_v1XYa';
const SCOPE_SMSOTP = 'smsotp';
const SCOPE_DJEZZY = 'djezzyAppV2';
const GRANT_TYPE = 'mobile';
const BASE_URL = 'https://apim.djezzy.dz/mobile-api';
const API_V1 = `${BASE_URL}/api/v1`;

const BASE_HEADERS = {
  'User-Agent': 'MobileApp/3.0.7',
  Accept: 'application/json',
  'accept-language': 'fr',
  'Content-Type': 'application/json',
};

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function isTokenExpired(status: number, text: string): boolean {
  if (status === 401) return true;
  const lower = text.toLowerCase();
  const kws = ['unauthorized', 'unauthenticated', 'invalid_token', 'access denied', 'token expired', 'jwt'];
  return kws.some((kw) => lower.includes(kw));
}

export function msisdnToPhone(msisdn: string): string {
  return msisdn.startsWith('213') ? '0' + msisdn.slice(3) : msisdn;
}

export function maskPhone(phone: string): string {
  if (phone.length >= 6) return phone.slice(0, 4) + 'xxxx' + phone.slice(-2);
  return phone;
}

export function cleanPhoneNumber(text: string): string | null {
  const cleaned = text.replace(/[^0-9]/g, '');
  const normalized = cleaned.startsWith('213') ? '0' + cleaned.slice(3) : cleaned;
  if (/^0[567][0-9]{8}$/.test(normalized)) return normalized;
  return null;
}

// ─── OTP ─────────────────────────────────────────────────────────────────────

export async function sendOtp(phone: string): Promise<{ success: boolean; error?: string }> {
  const msisdn = '213' + phone.slice(1);
  for (let attempt = 0; attempt < 10; attempt++) {
    try {
      await sleep(150);
      const url = `${BASE_URL}/oauth2/registration?msisdn=${msisdn}&client_id=${CLIENT_ID}&scope=${SCOPE_SMSOTP}`;
      const resp = await fetch(url, {
        method: 'POST',
        headers: BASE_HEADERS,
        body: JSON.stringify({ 'consent-agreement': [{ 'marketing-notifications': false }], 'is-consent': true }),
      });
      if (resp.status === 200 || resp.status === 201) return { success: true };
      if (resp.status === 429) { await sleep(300); continue; }
      const text = await resp.text();
      return { success: false, error: `خطأ ${resp.status}: ${text.slice(0, 100)}` };
    } catch (e: any) {
      if (attempt < 3) { await sleep(300); continue; }
      return { success: false, error: e.message };
    }
  }
  return { success: false, error: 'فشل الإرسال، حاول مرة أخرى' };
}

export async function verifyOtp(
  phone: string,
  otp: string,
): Promise<{ success: boolean; token?: string; error?: string }> {
  const msisdn = '213' + phone.slice(1);
  for (let attempt = 0; attempt < 10; attempt++) {
    try {
      await sleep(150);
      const body = `otp=${otp}&mobileNumber=${msisdn}&scope=${SCOPE_DJEZZY}&client_id=${CLIENT_ID}&client_secret=${CLIENT_SECRET}&grant_type=${GRANT_TYPE}`;
      const resp = await fetch(`${BASE_URL}/oauth2/token`, {
        method: 'POST',
        headers: { ...BASE_HEADERS, 'Content-Type': 'application/x-www-form-urlencoded' },
        body,
      });
      if (resp.status === 200) {
        const data = await resp.json();
        return { success: true, token: data.access_token };
      }
      if (resp.status === 400) return { success: false, error: 'رمز التحقق غير صحيح' };
      if (resp.status === 429) { await sleep(300); continue; }
      return { success: false, error: `خطأ ${resp.status}` };
    } catch (e: any) {
      if (attempt < 3) { await sleep(300); continue; }
      return { success: false, error: e.message };
    }
  }
  return { success: false, error: 'فشل التحقق، حاول مرة أخرى' };
}

// ─── Balance / Info ──────────────────────────────────────────────────────────

export interface BalanceData {
  mainBalance: number | string;
  subscriptionType?: string;
}

export async function getBalance(
  token: string,
  msisdn: string,
): Promise<{ success: boolean; data?: BalanceData; tokenExpired?: boolean; error?: string }> {
  try {
    const resp = await fetch(`${API_V1}/subscribers/main-balance/${msisdn}`, {
      headers: { ...BASE_HEADERS, authorization: `Bearer ${token}` },
    });
    const text = await resp.text();
    if (isTokenExpired(resp.status, text)) return { success: false, tokenExpired: true };
    if (resp.status === 200) {
      const json = JSON.parse(text);
      const d = json.data ?? {};
      let subscriptionType: string | undefined;
      try {
        const sub = d.customerInformations?.subscriptionType?.name;
        subscriptionType = sub?.ar || sub?.fr || sub?.en;
      } catch {}
      return { success: true, data: { mainBalance: d.mainBalance ?? 0, subscriptionType } };
    }
    return { success: false, error: `خطأ ${resp.status}` };
  } catch (e: any) {
    return { success: false, error: e.message };
  }
}

export interface ProductBalance {
  name: string;
  remaining: number;
  unit: string;
  expiryAt: string;
  displayAmount: string;
}

export async function getConnectedProducts(
  token: string,
  msisdn: string,
): Promise<{ success: boolean; products?: ProductBalance[]; tokenExpired?: boolean; error?: string }> {
  try {
    const resp = await fetch(`${API_V1}/subscribers/connected-products-balances/${msisdn}`, {
      headers: { ...BASE_HEADERS, authorization: `Bearer ${token}` },
    });
    const text = await resp.text();
    if (isTokenExpired(resp.status, text)) return { success: false, tokenExpired: true };
    if (resp.status === 200) {
      const json = JSON.parse(text);
      const rawProducts = json.data?.products ?? [];
      const products: ProductBalance[] = [];
      for (const prod of rawProducts) {
        const name = prod.commercialName?.ar ?? prod.commercialName?.fr ?? 'باقة';
        const expiryAt = prod.expiryAt ?? 'غير محدد';
        for (const bal of prod.balances ?? []) {
          const unit = bal.usageUnit ?? 'MB';
          const remaining = Number(bal.remaining ?? 0);
          const displayAmount = unit === 'MB' && remaining > 1024
            ? `${(remaining / 1024).toFixed(2)} GB`
            : `${remaining} ${unit}`;
          products.push({ name, remaining, unit, expiryAt, displayAmount });
        }
      }
      return { success: true, products };
    }
    return { success: false, error: `خطأ ${resp.status}` };
  } catch (e: any) {
    return { success: false, error: e.message };
  }
}

// ─── Walk 2Go ────────────────────────────────────────────────────────────────

export async function activateWalk2Go(
  token: string,
  msisdn: string,
): Promise<{ success: boolean; tokenExpired?: boolean; serverMessage?: string; statusCode?: number; error?: string }> {
  try {
    const resp = await fetch(`${BASE_URL}/api/v1/services/walk/activate-reward/${msisdn}`, {
      method: 'POST',
      headers: { ...BASE_HEADERS, authorization: `Bearer ${token}` },
      body: JSON.stringify({ packageCode: 'GIFTWALKWIN2GO' }),
    });
    const text = await resp.text();
    if (isTokenExpired(resp.status, text)) return { success: false, tokenExpired: true };
    if ([200, 201, 202].includes(resp.status)) return { success: true };
    let serverMessage = '';
    try {
      const msg = JSON.parse(text)?.message;
      if (typeof msg === 'object') serverMessage = msg?.ar || msg?.fr || '';
      else if (typeof msg === 'string') serverMessage = msg;
    } catch {}
    return { success: false, statusCode: resp.status, serverMessage };
  } catch (e: any) {
    return { success: false, error: e.message };
  }
}

// ─── Paid Offers ─────────────────────────────────────────────────────────────

export interface PaidOffer {
  label: string;
  code: string;
  type: 'shake' | 'activate-product';
  name: string;
  amount: string;
  price: string;
  duration: string;
}

export const PAID_OFFERS: PaidOffer[] = [
  { label: 'عرض 70دج - 4 جيجا - 24 ساعة',    code: 'BTLINTSPEEDDAY2Go',          type: 'shake',            name: 'عرض 70دج 4Go',      amount: '4GB',   price: '70',   duration: '24h' },
  { label: 'عرض 100دج - 2 جيجا - 24 ساعة',   code: 'DOVINTSPEEDDAY1GoPRE',        type: 'activate-product', name: 'عرض 100دج 2Go',     amount: '2GB',   price: '100',  duration: '24h' },
  { label: 'عرض 30دج - 300 ميقا - 24 ساعة',  code: 'DOVINTSPEEDDAY100MoPRE',      type: 'activate-product', name: 'عرض 30دج 300Mo',    amount: '300MB', price: '30',   duration: '24h' },
  { label: 'عرض 50دج - 600 ميقا - 24 ساعة',  code: 'DOVINTSPEEDDAY250MoPRE',      type: 'activate-product', name: 'عرض 50دج 600Mo',    amount: '600MB', price: '50',   duration: '24h' },
  { label: 'عرض 150دج - 4 جيجا - 7 أيام',    code: 'DOVINTSPEEDWEEK2GoPRE',       type: 'activate-product', name: 'عرض 150دج 4Go',     amount: '4GB',   price: '150',  duration: '7 أيام' },
  { label: 'عرض 300دج - 10 جيجا - 7 أيام',   code: 'DOVINTSPEEDWEEK3GoPRE',       type: 'activate-product', name: 'عرض 300دج 10Go',    amount: '10GB',  price: '300',  duration: '7 أيام' },
  { label: 'عرض 190دج - 10 جيجا - 72 ساعة',  code: 'BTL4GBDAY',                   type: 'shake',            name: 'عرض 190دج 10Go',    amount: '10GB',  price: '190',  duration: '72h' },
  { label: 'عرض 70دج - 3 جيجا FB - 3 أيام',  code: '1GBFB3DAY',                   type: 'shake',            name: 'عرض 70دج 3Go FB',   amount: '3GB',   price: '70',   duration: '3 أيام' },
  { label: 'عرض 500دج - 12 جيجا - شهر',      code: 'DOVINTSPEEDMONTH6GoPRE',      type: 'activate-product', name: 'عرض 500دج 12Go',    amount: '12GB',  price: '500',  duration: 'شهر' },
  { label: 'عرض 1000دج - 30 جيجا - شهر',     code: 'DOVINTSPEEDMONTH15GoPRE',     type: 'activate-product', name: 'عرض 1000دج 30Go',   amount: '30GB',  price: '1000', duration: 'شهر' },
  { label: 'عرض 1500دج - 60 جيجا - شهر',     code: 'DOVINTSPEEDMONTH30GoPRE',     type: 'activate-product', name: 'عرض 1500دج 60Go',   amount: '60GB',  price: '1500', duration: 'شهر' },
  { label: 'عرض 2000دج - 100 جيجا - شهر 5G', code: 'DOVINTSPEEDMONTH100GoPRE5G',  type: 'activate-product', name: 'عرض 2000دج 100Go',  amount: '100GB', price: '2000', duration: 'شهر' },
  { label: 'عرض 4000دج - 200 جيجا - شهر 5G', code: 'DOVINTSPEEDMONTH220GoPRE5G',  type: 'activate-product', name: 'عرض 4000دج 200Go',  amount: '200GB', price: '4000', duration: 'شهر' },
];

async function activateShakeOffer(
  token: string,
  msisdn: string,
  offer: PaidOffer,
): Promise<{ success: boolean; tokenExpired?: boolean; error?: string }> {
  const hdrs = { ...BASE_HEADERS, authorization: `Bearer ${token}` };
  const shakeUrl = `${API_V1}/services/shake/${msisdn}`;

  // Step 1: GET until offer found (max 40 attempts)
  let offerFound = false;
  for (let i = 0; i < 40; i++) {
    await sleep(150);
    try {
      const r = await fetch(`${shakeUrl}?packageCode=${offer.code}`, { headers: hdrs });
      const text = await r.text();
      if (isTokenExpired(r.status, text)) return { success: false, tokenExpired: true };
      if (r.status === 200) {
        const json = JSON.parse(text);
        if (json?.data?.code === offer.code) { offerFound = true; break; }
      }
    } catch {}
  }
  if (!offerFound) return { success: false, error: 'العرض غير متاح حالياً' };

  // Step 2: POST to activate (max 40 attempts)
  for (let i = 0; i < 40; i++) {
    await sleep(150);
    try {
      const r = await fetch(shakeUrl, {
        method: 'POST',
        headers: hdrs,
        body: JSON.stringify({ packageCode: offer.code }),
      });
      const text = await r.text();
      if (isTokenExpired(r.status, text)) return { success: false, tokenExpired: true };
      if ([200, 201, 202].includes(r.status)) return { success: true };
      if (r.status === 402) return { success: false, error: 'رصيد غير كافٍ' };
    } catch {}
  }
  return { success: false, error: 'فشل التفعيل، حاول مرة أخرى' };
}

async function activateProductOffer(
  token: string,
  msisdn: string,
  offer: PaidOffer,
): Promise<{ success: boolean; tokenExpired?: boolean; error?: string }> {
  const hdrs = { ...BASE_HEADERS, authorization: `Bearer ${token}` };
  for (let i = 0; i < 40; i++) {
    await sleep(150);
    try {
      const r = await fetch(`${API_V1}/subscribers/activate-product/${msisdn}`, {
        method: 'POST',
        headers: hdrs,
        body: JSON.stringify({ packageCode: offer.code }),
      });
      const text = await r.text();
      if (isTokenExpired(r.status, text)) return { success: false, tokenExpired: true };
      if ([200, 201, 202].includes(r.status)) return { success: true };
      if (r.status === 402) return { success: false, error: 'رصيد غير كافٍ' };
    } catch {}
  }
  return { success: false, error: 'فشل التفعيل، حاول مرة أخرى' };
}

export async function activateBalanceCheck(
  token: string,
  msisdn: string,
): Promise<number | null> {
  const r = await getBalance(token, msisdn);
  if (!r.success || r.tokenExpired) return null;
  return Number(r.data?.mainBalance ?? 0);
}

export async function activatePaidOffer(
  token: string,
  msisdn: string,
  offer: PaidOffer,
): Promise<{ success: boolean; tokenExpired?: boolean; error?: string; balanceError?: boolean }> {
  const balance = await activateBalanceCheck(token, msisdn);
  if (balance !== null && balance < Number(offer.price)) {
    return { success: false, balanceError: true, error: `رصيدك ${balance} دج، المطلوب ${offer.price} دج` };
  }
  if (offer.type === 'shake') return activateShakeOffer(token, msisdn, offer);
  return activateProductOffer(token, msisdn, offer);
}

// ─── MGM ─────────────────────────────────────────────────────────────────────

export async function sendMGMInvitation(
  token: string,
  senderMsisdn: string,
  receiverMsisdn: string,
): Promise<{ success: boolean; tokenExpired?: boolean; limitReached?: boolean; alreadyInvited?: boolean; error?: string }> {
  try {
    const resp = await fetch(`${API_V1}/services/mgm/send-invitation/${senderMsisdn}`, {
      method: 'POST',
      headers: { ...BASE_HEADERS, authorization: `Bearer ${token}` },
      body: JSON.stringify({ msisdnReciever: parseInt(receiverMsisdn, 10) }),
    });
    const text = await resp.text();
    if (isTokenExpired(resp.status, text)) return { success: false, tokenExpired: true };
    if ([200, 201].includes(resp.status)) return { success: true };
    if (resp.status === 400) {
      let msg = '';
      try { msg = JSON.parse(text)?.message?.ar ?? ''; } catch {}
      if (msg.includes('الحد الأقصى') || msg.includes('5')) return { success: false, limitReached: true, error: msg };
      return { success: false, alreadyInvited: true, error: msg || 'هذا الرقم تم دعوته مسبقاً' };
    }
    return { success: false, error: `خطأ ${resp.status}` };
  } catch (e: any) {
    return { success: false, error: e.message };
  }
}

export async function sendMGMReceiverOtp(
  receiverPhone: string,
): Promise<{ success: boolean; error?: string }> {
  return sendOtp(receiverPhone);
}

export async function verifyMGMReceiverOtp(
  receiverPhone: string,
  otp: string,
): Promise<{ success: boolean; receiverToken?: string; error?: string }> {
  const result = await verifyOtp(receiverPhone, otp);
  return { success: result.success, receiverToken: result.token, error: result.error };
}

export async function activateMGMReward(
  token: string,
  senderMsisdn: string,
): Promise<{ success: boolean; tokenExpired?: boolean; error?: string }> {
  try {
    const resp = await fetch(`${API_V1}/services/mgm/activate-reward/${senderMsisdn}`, {
      method: 'POST',
      headers: { ...BASE_HEADERS, authorization: `Bearer ${token}` },
      body: JSON.stringify({ packageCode: 'MGMBONUS1Go' }),
    });
    const text = await resp.text();
    if (isTokenExpired(resp.status, text)) return { success: false, tokenExpired: true };
    if ([200, 201].includes(resp.status)) return { success: true };
    return { success: false, error: `خطأ ${resp.status}` };
  } catch (e: any) {
    return { success: false, error: e.message };
  }
}

// ─── Migration ───────────────────────────────────────────────────────────────

export interface MigrationOption {
  id: string | number;
  from: string;
  to: string;
  description?: string;
}

export async function getMigrationOptions(
  token: string,
  msisdn: string,
): Promise<{ success: boolean; options?: MigrationOption[]; tokenExpired?: boolean; error?: string }> {
  try {
    const resp = await fetch(`${BASE_URL}/api/v1/customer-care/migrations/${msisdn}?application=MOBILEAPP`, {
      headers: { ...BASE_HEADERS, authorization: `Bearer ${token}` },
    });
    const text = await resp.text();
    if (isTokenExpired(resp.status, text)) return { success: false, tokenExpired: true };
    if (resp.status === 200) {
      const json = JSON.parse(text);
      const rawList = json.data ?? [];
      const options: MigrationOption[] = rawList.map((item: any) => ({
        id: item.id,
        from: item.subscriptionTypeFrom?.name?.ar ?? 'الحالي',
        to: item.subscriptionTypeTo?.name?.ar ?? 'الجديد',
        description: item.description?.ar ?? '',
      }));
      return { success: true, options };
    }
    return { success: false, error: `خطأ ${resp.status}` };
  } catch (e: any) {
    return { success: false, error: e.message };
  }
}

export async function executeMigration(
  token: string,
  msisdn: string,
  migrationId: string | number,
): Promise<{ success: boolean; tokenExpired?: boolean; message?: string; error?: string }> {
  try {
    const resp = await fetch(`${BASE_URL}/api/v1/customer-care/migrates/${msisdn}`, {
      method: 'POST',
      headers: { ...BASE_HEADERS, authorization: `Bearer ${token}` },
      body: JSON.stringify({ migrationConfigurationId: migrationId }),
    });
    const text = await resp.text();
    if (isTokenExpired(resp.status, text)) return { success: false, tokenExpired: true };
    if ([200, 201].includes(resp.status)) {
      let message = 'تمت عملية التحول بنجاح';
      try { message = JSON.parse(text)?.message?.ar ?? message; } catch {}
      return { success: true, message };
    }
    return { success: false, error: `خطأ ${resp.status}` };
  } catch (e: any) {
    return { success: false, error: e.message };
  }
}
