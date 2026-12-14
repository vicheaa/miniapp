import { withTimeout } from '../../lib/with-timeout';
import { useMiniAppStore } from '../../store/miniAppStore';
import type { SuperAppBridge } from '../../types/bridge';
import { AUTH_TOKEN_TIMEOUT_MS } from '../bridge/bridge-factory';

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
  promise: Promise<string>;
} | undefined;

async function requestAccessToken(
  bridge: SuperAppBridge,
  previousToken: string,
  getToken: () => Promise<string>,
): Promise<string> {
  let token: string | undefined;
  try {
    token = await withTimeout(getToken, AUTH_TOKEN_TIMEOUT_MS, 'Authentication');
  } catch {
    // The native bridge may have separately published a replacement token.
  }

  const latest = useMiniAppStore.getState();
  if (latest.superApp !== bridge || !latest.authToken) throw new WorkflowAuthError();
  if (latest.authToken !== previousToken) return latest.authToken;
  if (typeof token !== 'string' || !token.trim()) throw new WorkflowAuthError();
  if (token !== previousToken) latest.setAuthToken(token);
  return token;
}

function readAccessToken(bridge: SuperAppBridge, token: string): Promise<string> {
  if (pendingRefresh?.bridge === bridge && pendingRefresh.token === token) {
    return pendingRefresh.promise;
  }
  // Native code checks expiry, including when refreshAuthToken is unavailable.
  return requestAccessToken(bridge, token, () => bridge.getAuthToken());
}

async function renewAccessToken(bridge: SuperAppBridge, previousToken: string): Promise<string> {
  const current = useMiniAppStore.getState();
  if (current.superApp !== bridge || !current.authToken) throw new WorkflowAuthError();

  // A late 401 can arrive after another request or a native event updated the token.
  if (current.authToken !== previousToken) return current.authToken;

  if (pendingRefresh?.bridge !== bridge || pendingRefresh.token !== previousToken) {
    const promise = requestAccessToken(
      bridge,
      previousToken,
      () => typeof bridge.refreshAuthToken === 'function'
        ? bridge.refreshAuthToken(previousToken)
        : bridge.getAuthToken(),
    ).then((token) => {
      if (token === previousToken) throw new WorkflowAuthError();
      return token;
    }).finally(() => {
      if (pendingRefresh?.promise === promise) pendingRefresh = undefined;
    });

    pendingRefresh = { bridge, token: previousToken, promise };
  }

  return pendingRefresh.promise;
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

  const token = await readAccessToken(superApp, authToken);
  const response = await send(token);
  if (response.status !== 401) return response;
  if (options.signal?.aborted) throw new DOMException('The request was aborted.', 'AbortError');

  const renewedToken = await renewAccessToken(superApp, token);
  const retry = await send(renewedToken);
  if (retry.status === 401) throw new WorkflowAuthError();
  return retry;
}
