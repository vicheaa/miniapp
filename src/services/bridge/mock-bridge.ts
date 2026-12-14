import type { SuperAppBridge } from '../../types/bridge';

export function createMockBridge(token: string): SuperAppBridge {
  return {
    getAuthToken: async () => token,

    getUserInfo: async () => ({
      name: 'Dev User',
      username: 'dev_user',
      email: 'dev@example.com',
    }),

    getInitParams: async () => {
      console.log('[Mock SuperApp] getInitParams called');
      const search =
        window.location.search ||
        (window.location.hash.includes('?')
          ? '?' + window.location.hash.split('?')[1]
          : '');
      const urlParams = new URLSearchParams(search);
      const filter = urlParams.has('filter') ? urlParams.get('filter') : undefined;
      const latest = urlParams.has('latest') ? urlParams.get('latest') !== 'false' : undefined;
      const myRequest = urlParams.has('myRequest') ? urlParams.get('myRequest') === 'true' : undefined;
      const isFilterBtndisable = urlParams.has('isFilterBtndisable') ? urlParams.get('isFilterBtndisable') === 'true' : undefined;
      const setTitle = urlParams.get('setTitle') || urlParams.get('title');
      const buKeysParam = urlParams.get('buKeys');
      let buKeys: string[] | undefined = undefined;
      if (buKeysParam) {
        try {
          buKeys = buKeysParam.startsWith('[') ? JSON.parse(buKeysParam) : buKeysParam.split(',');
        } catch {
          buKeys = [buKeysParam];
        }
      }
      return { filter, latest, myRequest, isFilterBtndisable, setTitle, buKeys };
    },

    scanQR: async () => {
      console.log('[Mock SuperApp] scanQR called');
      return { success: true, code: 'MOCK-QR-CODE-12345' };
    },

    showDialog: async (opts) => {
      console.log('[Mock SuperApp] showDialog called:', opts);
      const confirmed = window.confirm(
        `${opts.title || 'Dialog'}\n\n${opts.message || ''}`,
      );
      return { confirmed };
    },

    showToast: (message, duration, type) => {
      console.log('[Mock SuperApp] showToast called:', message, duration, type);
      alert(`[Toast] ${message}`);
    },

    close: () => {
      console.log('[Mock SuperApp] close called');
      alert('[Mock SuperApp] App close requested');
    },

    setTitle: (title: string) => {
      console.log('[Mock SuperApp] setTitle called:', title);
      document.title = title;
    },

    setPullToRefreshEnabled: (enabled: boolean) => {
      console.log('[Mock SuperApp] setPullToRefreshEnabled called:', enabled);
    },

    hapticFeedback: (type?: string) => {
      console.log('[Mock SuperApp] hapticFeedback called:', type);
    },

    getDeviceInfo: async () => ({
      platform: 'Browser (Mock)',
      osVersion: 'DevMode',
    }),

    getLocalization: async () => {
      const currentLanguage = (window as any).__mockLanguage || 'en';
      return {
        localization: currentLanguage,
        language: currentLanguage,
      };
    },

    ready: () => {
      console.log('[Mock SuperApp] ready called');
    },

    isAvailable: () => true,

    openUrl: (url: string) => {
      console.log('[Mock SuperApp] openUrl called:', url);
      window.open(url, '_blank');
    },

    on: (event: string, cb: (data: any) => void) => {
      console.log('[Mock SuperApp] registered listener for:', event);
      if (!(window as any).__mockEventListeners) {
        (window as any).__mockEventListeners = {};
      }
      if (!(window as any).__mockEventListeners[event]) {
        (window as any).__mockEventListeners[event] = [];
      }
      (window as any).__mockEventListeners[event].push(cb);
    },
  };
}

// Global helper for DevPanel to trigger bridge listeners in standalone mock mode
if (typeof window !== 'undefined') {
  (window as any).triggerMockEvent = (event: string, data: any) => {
    console.log(`[Mock SuperApp] Simulating event trigger: ${event}`, data);
    const listeners = (window as any).__mockEventListeners?.[event];
    if (listeners) {
      listeners.forEach((cb: (d: any) => void) => {
        try {
          cb(data);
        } catch (e) {
          console.error(`[Mock SuperApp] Error in listener for event ${event}:`, e);
        }
      });
    }
  };
}
