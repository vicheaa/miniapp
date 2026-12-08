import { withTimeout } from '../../lib/with-timeout';
import { useMiniAppStore } from '../../store/miniAppStore';
import type { SuperAppBridge } from '../../types/bridge';

export class WorkflowAuthError extends Error {
  constructor() {
    super('Unable to renew your session. Please retry or reopen Workflow from the Super App.');
  }
}

// Workflow bodies are replayable after an authentication rejection.
type WorkflowRequest = Omit<RequestInit, 'body'> & { body?: string | FormData };

let pendingRefresh: {
  bridge: SuperAppBridge;
  token: string;
  promise: Promise<void>;
} | undefined;

function expiresSoon(token: string): boolean {
  const parts = token.split('.');
  if (parts.length !== 3) return false;

  try {
    const { exp } = JSON.parse(atob(parts[1].replace(/-/g, '+').replace(/_/g, '/')));
    return typeof exp === 'number' && exp <= Date.now() / 1000 + 30;
  } catch {
    return false;
  }
}

async function renewAccessToken(bridge: SuperAppBridge, previousToken: string): Promise<string> {
  const current = useMiniAppStore.getState();
  if (current.superApp !== bridge || !current.authToken) throw new WorkflowAuthError();

  // A late 401 can arrive after another request or a native event updated the token.
  if (current.authToken !== previousToken) return current.authToken;

  if (pendingRefresh?.bridge !== bridge || pendingRefresh.token !== previousToken) {
    const promise = withTimeout(
      () => typeof bridge.refreshAuthToken === 'function'
        ? bridge.refreshAuthToken(previousToken)
        : bridge.getAuthToken(),
      120_000,
      'Authentication refresh',
    ).then((token) => {
      if (typeof token !== 'string' || !token.trim() || token === previousToken) return;
      const latest = useMiniAppStore.getState();
      if (latest.superApp === bridge && latest.authToken === previousToken) {
        latest.setAuthToken(token);
      }
    }).finally(() => {
      if (pendingRefresh?.promise === promise) pendingRefresh = undefined;
    });

    pendingRefresh = { bridge, token: previousToken, promise };
  }

  try {
    await pendingRefresh.promise;
  } catch {
    // The native bridge may have separately published a replacement token.
  }

  const latest = useMiniAppStore.getState();
  if (latest.superApp !== bridge || !latest.authToken || latest.authToken === previousToken) {
    throw new WorkflowAuthError();
  }
  return latest.authToken;
}

export async function fetchWorkflow(path: `/services/${string}`, options: WorkflowRequest): Promise<Response> {
  const send = (token: string) => {
    const headers = new Headers(options.headers);
    if (!(options.body instanceof FormData) && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }
    headers.set('Authorization', `Bearer ${token}`);
    return fetch(path, { ...options, headers });
  };

  const { superApp, authToken } = useMiniAppStore.getState();
  if (!superApp || !authToken) throw new WorkflowAuthError();
  if (options.signal?.aborted) throw new DOMException('The request was aborted.', 'AbortError');

  const refreshBeforeSending =
    (pendingRefresh?.bridge === superApp && pendingRefresh.token === authToken)
    || (typeof superApp.refreshAuthToken === 'function' && expiresSoon(authToken));
  const token = refreshBeforeSending ? await renewAccessToken(superApp, authToken) : authToken;
  const response = await send(token);
  if (response.status !== 401) return response;
  if (options.signal?.aborted) throw new DOMException('The request was aborted.', 'AbortError');
  if (refreshBeforeSending) throw new WorkflowAuthError();

  const renewedToken = await renewAccessToken(superApp, token);
  const retry = await send(renewedToken);
  if (retry.status === 401) throw new WorkflowAuthError();
  return retry;
}
