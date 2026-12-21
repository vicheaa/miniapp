import { useMiniAppStore } from '../../store/miniAppStore';

let fallbackId: string | undefined;

function installationId() {
  if (fallbackId) return fallbackId;
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  fallbackId = Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
  try {
    const key = 'miniapp_device_id';
    fallbackId = localStorage.getItem(key) || fallbackId;
    localStorage.setItem(key, fallbackId);
  } catch { /* Keep the in-memory ID when webview storage is disabled. */ }
  return fallbackId;
}

export function mobileHeaders(date = new Date()) {
  const { language, initParams } = useMiniAppStore.getState();
  const offset = -date.getTimezoneOffset();
  const minutes = Math.abs(offset);
  const hours = String(Math.floor(minutes / 60)).padStart(2, '0');
  const remainder = String(minutes % 60).padStart(2, '0');
  const { deviceId, appVersion } = initParams;
  return {
    'Accept-Language': language,
    'X-App-Version': typeof appVersion === 'string' && appVersion.trim() || '1.0.0',
    'X-Device-Id': typeof deviceId === 'string' && deviceId.trim() || installationId(),
    'X-Timezone': `${offset < 0 ? '-' : '+'}${hours}:${remainder}`,
  };
}
