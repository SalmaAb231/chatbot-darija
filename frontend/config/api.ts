import { Platform } from 'react-native';
import Constants from 'expo-constants';

const EXPO_PUBLIC_API_BASE_URL = (process.env.EXPO_PUBLIC_API_BASE_URL || '').trim();
const EXPO_PUBLIC_API_BASE_URL_WEB = (process.env.EXPO_PUBLIC_API_BASE_URL_WEB || '').trim();
const EXPO_PUBLIC_API_BASE_URL_MOBILE = (process.env.EXPO_PUBLIC_API_BASE_URL_MOBILE || '').trim();

type ConstantsWithHostInfo = {
  manifest?: { debuggerHost?: string };
  manifest2?: { extra?: { expoClient?: { hostUri?: string } } };
};

function getExpoHostUri(): string {
  const expoConfigHostUri = (Constants.expoConfig as { hostUri?: string } | null)?.hostUri;
  if (expoConfigHostUri) {
    return expoConfigHostUri;
  }

  const legacyConstants = Constants as unknown as ConstantsWithHostInfo;
  return (
    legacyConstants.manifest2?.extra?.expoClient?.hostUri
    || legacyConstants.manifest?.debuggerHost
    || ''
  );
}

function getLanIpFromHostUri(hostUri: string): string {
  if (!hostUri) {
    return '';
  }

  const normalizedHost = hostUri.split('/')[0].split(':')[0].trim();
  return /^\d{1,3}(?:\.\d{1,3}){3}$/.test(normalizedHost) ? normalizedHost : '';
}

const EXPO_LAN_IP = getLanIpFromHostUri(getExpoHostUri());
const DEFAULT_MOBILE_API_BASE_URL = EXPO_LAN_IP
  ? `http://${EXPO_LAN_IP}:8010`
  : 'http://100.89.162.120:8010';

// Web runs in your local browser, so localhost is the safest default there.
const DEFAULT_API_BASE_URL = Platform.OS === 'web'
  ? 'http://localhost:8010'
  : DEFAULT_MOBILE_API_BASE_URL;

const PLATFORM_API_BASE_URL = Platform.OS === 'web'
  ? EXPO_PUBLIC_API_BASE_URL_WEB
  : EXPO_PUBLIC_API_BASE_URL_MOBILE;

export const API_BASE_URL = PLATFORM_API_BASE_URL || EXPO_PUBLIC_API_BASE_URL || DEFAULT_API_BASE_URL;

export const API_ROUTES = {
  login: `${API_BASE_URL}/auth/login`,
  me: `${API_BASE_URL}/auth/me`,
  register: `${API_BASE_URL}/auth/register`,
  verify: `${API_BASE_URL}/auth/verify`,
  chat: `${API_BASE_URL}/chat/`,
  voiceChat: `${API_BASE_URL}/voice_chat/`,
  conversations: `${API_BASE_URL}/conversations/`,
};

// Centralizing the backend URL avoids mobile bugs caused by stale IPs in different screens.
export function getNetworkErrorMessage() {
  return `تعذر الوصول إلى الخادم. تأكد أن backend يعمل على ${API_BASE_URL} وأن الهاتف و الحاسوب على نفس الشبكة.`;
}

export async function fetchWithTimeout(
  input: RequestInfo | URL,
  init: RequestInit = {},
  timeoutMs = 12000
): Promise<Response> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    return await fetch(input, {
      ...init,
      signal: init.signal ?? controller.signal,
    });
  } finally {
    clearTimeout(timeoutId);
  }
}
