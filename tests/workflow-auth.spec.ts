import { expect, test, type Page } from '@playwright/test';
import { reportPdf } from './pdf-fixture';

const expiredToken = 'expired-test-token';
const renewedToken = 'renewed-test-token';
const expiredAuthorization = `Bearer ${expiredToken}`;
const renewedAuthorization = `Bearer ${renewedToken}`;
const taskListUrl = '**/services/central/api/name/task-page/list-paging/**';

async function installBridge(page: Page, {
  initialToken = expiredToken,
  myRequest,
  readToken,
  refresh,
}: {
  initialToken?: string;
  myRequest?: boolean;
  readToken?: () => string;
  refresh?: (rejectedToken: string) => Promise<string>;
}) {
  if (readToken) await page.exposeFunction('testReadAuthToken', readToken);
  if (refresh) await page.exposeFunction('testRefreshAuthToken', refresh);
  await page.addInitScript(({ initialToken, myRequest, hasReadToken, hasRefresh }) => {
    const callbacks = new Map<string, (data: { token: string }) => void>();
    const nativeWindow = window as unknown as {
      superApp: unknown;
      testReadAuthToken: () => Promise<string>;
      testRefreshAuthToken: (token: string) => Promise<string>;
      publishTestToken: (token: string) => void;
    };
    let currentToken = initialToken;
    nativeWindow.superApp = {
      getInitParams: async () => ({ myRequest }),
      getAuthToken: async () => hasReadToken ? nativeWindow.testReadAuthToken() : currentToken,
      refreshAuthToken: hasRefresh ? async (token: string) => {
        currentToken = await nativeWindow.testRefreshAuthToken(token);
        return currentToken;
      } : undefined,
      showToast() {},
      on(event: string, callback: (data: { token: string }) => void) { callbacks.set(event, callback); },
    };
    nativeWindow.publishTestToken = (token) => {
      currentToken = token;
      callbacks.get('tokenRefreshed')?.({ token });
    };
  }, { initialToken, myRequest, hasReadToken: !!readToken, hasRefresh: !!refresh });
}

async function changeTaskFilter(page: Page) {
  await page.getByRole('button', { name: 'My Tasks' }).click();
  await page.getByRole('menuitemradio', { name: 'Available Tasks' }).click();
}

async function mockTaskList(page: Page, shouldReject = (_authorization: string) => false) {
  const headers: string[] = [];
  await page.route(taskListUrl, async (route) => {
    const authorization = route.request().headers().authorization;
    headers.push(authorization);
    if (shouldReject(authorization)) {
      await route.fulfill({ status: 401 });
    } else {
      await route.fulfill({ json: { items: [], total: 0 } });
    }
  });
  return headers;
}

test('shows a forbidden PR form request and retries with the workflow instance ID', async ({ page }) => {
  const token = 'native-pr-token';
  const refreshes: string[] = [];
  await installBridge(page, {
    initialToken: token,
    refresh: async (previous) => {
      refreshes.push(previous);
      return renewedToken;
    },
  });

  await page.route(taskListUrl, (route) => route.fulfill({
    json: {
      items: [{
        taskId: 'pr-task',
        taskName: 'Function Manager Propose',
        claimed: true,
        actions: [],
        instanceInfo: {
          businessKey: 'PR-000140',
          processName: 'Purchase Requisition',
          processInstanceId: 'stale-list-instance',
        },
      }],
      total: 1,
    },
  }));
  await page.route('**/services/workflow/api/v1/workflow/name/fetchInstanceData/find', (route) => route.fulfill({
    json: {
      task: { taskId: 'pr-task' },
      processInstance: { procInstId: 'current-pr-instance', state: 'IN_PROGRESS' },
    },
  }));
  const requests: unknown[] = [];
  await page.route('**/services/pro/api/name/detail-by-process-flow/find', async (route) => {
    requests.push(route.request().postDataJSON());
    expect(route.request().headers().authorization).toBe(`Bearer ${token}`);
    if (requests.length === 1) {
      await route.fulfill({
        status: 403,
        headers: { 'x-request-id': 'gateway-pr-403' },
        json: { errorCode: 'ACCESS_DENIED' },
      });
    }
    else await route.fulfill({ json: { formNo: 'PR-000140', reason: 'PR details loaded', items: [] } });
  });

  await page.goto('/');
  await page.getByText('PR-000140', { exact: true }).click();
  await expect(page.getByRole('alert')).toHaveText(
    'The server denied access to this form (HTTP 403). Error code ACCESS_DENIED. Request ID gateway-pr-403.',
  );
  await expect(page.getByText('No form details available for this task.')).toHaveCount(0);
  await page.getByRole('button', { name: 'Retry', exact: true }).click();
  await expect(page.getByText('PR details loaded')).toBeVisible();
  expect(requests).toEqual([{ id: 'current-pr-instance' }, { id: 'current-pr-instance' }]);
  expect(refreshes).toEqual([]);
});

test('opens PA previews from task options when form details fail to load', async ({ page }) => {
  const businessKey = 'PA-OFL-000013';
  const taskId = 'pa-task';
  const processInstanceId = 'pa-instance';

  await installBridge(page, {});
  await page.route(taskListUrl, (route) => route.fulfill({
    json: {
      items: [{
        taskId,
        taskName: 'Manager Function Review',
        claimed: true,
        actions: [],
        instanceInfo: { businessKey, processName: 'Purchase Approval Request', processInstanceId, processDefKey: 'legacy-pa-process' },
      }],
      total: 1,
    },
  }));
  await page.route('**/services/workflow/api/v1/workflow/name/fetchInstanceData/find', (route) => route.fulfill({
    json: { task: { taskId }, processInstance: { procInstId: processInstanceId, state: 'IN_PROGRESS' } },
  }));
  await page.route('**/services/pro/api/name/fetch-price-comparison-by-instance-id/find', (route) => {
    expect(route.request().method()).toBe('POST');
    expect(route.request().postDataJSON()).toEqual({ id: processInstanceId });
    return route.fulfill({ status: 500 });
  });
  await page.route('**/services/reports/api/export/report/export-form/type/PDF', (route) => {
    expect(route.request().postDataJSON()).toEqual({
      processInstId: processInstanceId,
      processDefKey: 'quotations_comparison_process',
    });
    return route.fulfill({ contentType: 'application/pdf', body: Buffer.from(reportPdf('standard')) });
  });
  await page.route('**/services/workflow/api/v1/workflow/name/fetchDiagram/find', (route) => route.fulfill({
    json: { status: 'IN_PROGRESS', taskList: [] },
  }));

  await page.goto('/');
  await page.getByText(businessKey, { exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('HTTP 500');

  const taskOptions = page.getByRole('button', { name: 'Task options' });
  const viewDiagram = page.getByRole('button', { name: 'View Diagram' });
  const viewPdf = page.getByRole('button', { name: 'View PDF' });
  await expect(viewDiagram).toHaveCount(0);
  await expect(viewPdf).toHaveCount(0);

  await taskOptions.click();
  await expect(viewDiagram).toBeVisible();
  await viewPdf.click();
  await expect(page.getByRole('heading', { name: `${businessKey}.pdf` })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Download' })).toBeVisible();
  await page.getByRole('button', { name: 'Close PDF preview' }).click();

  await taskOptions.click();
  await viewDiagram.click();
  await expect(page.getByRole('heading', { name: 'View Diagram' })).toBeVisible();
});

test('shows the green Selected badge on PA quotes and omits the Lowest badge', async ({ page }) => {
  const businessKey = 'PA-OFL-000003';
  const quote = (vendorId: number, vendorName: string, priceOffer: number, price: number, selected = false) =>
    ({ vendorId, vendorName, priceOffer, price, selected });

  await page.setViewportSize({ width: 320, height: 640 });
  await installBridge(page, {});
  await page.route(taskListUrl, (route) => route.fulfill({
    json: { items: [{
      taskId: 'pa-task',
      taskName: 'Manager Function Review',
      completed: true,
      instanceInfo: { businessKey, processName: 'Purchase Approval Request', processInstanceId: 'pa-instance' },
    }], total: 1 },
  }));
  await page.route('**/services/workflow/api/v1/workflow/name/fetchInstanceData/find', (route) => route.fulfill({
    json: { task: { taskId: 'pa-task', completed: true }, processInstance: { procInstId: 'pa-instance' } },
  }));
  await page.route('**/services/pro/api/name/fetch-price-comparison-by-instance-id/find', (route) => route.fulfill({
    json: {
      justifications: 'Khmer Tech is recommended.',
      items: [{
        id: 2090, seq: 1, itemCode: 'FI04000001', itemName: 'Laptop',
        description: 'Thinkpad E14 Ram:16GB/512GB', qty: 10, uomName: 'Unit',
        previousPrice: 1729, previousPriceCurr: 'USD', targetPrice: 0,
        items: [
          quote(148, 'V-Tech Computer', 0, 1250), quote(-1028, 'Khmer Tech', 1, 1280),
          quote(148, 'V-Tech Computer', 1, 1300), quote(-1028, 'Khmer Tech', 0, 1280, true),
        ],
      }],
      otherCosts: [
        { id: 1, type: 'total', items: [{ id: 2, vendorId: -1028, priceOffer: 1, amount: 16230 }] },
        { id: 3, type: 'term', providerName: 'Payment Term', items: [{ vendorId: -1028, priceOffer: 0, text: 'COD' }] },
      ],
    },
  }));

  await page.goto('/');
  await page.getByText(businessKey, { exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Thinkpad E14 Ram:16GB/512GB', exact: true })).toBeVisible();
  await expect(page.getByText('Memory', { exact: true })).toHaveCount(0);
  await expect(page.getByText('Not set')).toBeVisible();
  const table = page.getByRole('table', { name: 'Unit price comparison' });
  const selected = table.getByRole('row', { name: /Khmer Tech/ });
  const selectedBadge = selected.getByText('Selected');
  await expect(selectedBadge).toBeVisible();
  await expect(selectedBadge).toHaveClass(/\bbg-green-100\b/);
  await expect(table.getByText('Lowest', { exact: true })).toHaveCount(0);
  await expect(table.getByRole('row', { name: /V-Tech Computer/ }).getByRole('cell')).toHaveText(['$1,300.00', '$1,250.00']);
  expect(await table.evaluate((element) => element.getBoundingClientRect().right)).toBeLessThanOrEqual(320);
  await expect(page.getByText('$16,230.00')).toBeVisible();
  await page.getByText('Totals and Vendor Summary').click();
  await expect(page.getByText('$16,230.00')).toBeHidden();
  await expect(page.getByText('Cash on delivery')).toBeVisible();
  await expect(page.getByText('Khmer Tech is recommended.')).toBeVisible();
});

for (const { prefix, ...action } of [
  { prefix: 'ITR', name: 'Reassign', value: 'Reassigned' },
  { prefix: 'ITR', name: 'Approve', value: 'Approved' },
  { prefix: 'PA', name: 'Approve', value: 'Approved' },
  { prefix: 'PA', name: 'Review', value: 'Reviewed' },
  { prefix: 'PA', name: 'Propose', value: 'Proposed' },
]) {
  test(`submits ${prefix} ${action.name} with the workflow form key, comment, and uploaded file IDs`, async ({ page }) => {
    const reassign = action.name === 'Reassign';
    if (reassign) {
      await page.route('**/services/workflow/api/v1/workflow/name/list-available-candidate/list', route => {
        expect(route.request().postDataJSON()).toEqual({ taskDefKey: 'it_request_it_support' });
        return route.fulfill({ json: [{ id: 'support-1', name: 'Sam' }] });
      });
    }
    const businessKey = `${prefix}-OFL-000003`;
    const taskName = `Manager Function (Requester) (${action.name})`;
    const formKey = `${prefix.toLowerCase()}-requester-${action.name.toLowerCase()}-form`;
    const submissions: unknown[] = [];
    let uploads = 0;

    await installBridge(page, {});
    await page.route(taskListUrl, (route) => route.fulfill({
      json: { items: [{
        taskId: 'workflow-task', taskName, claimed: true, actions: [action], formKey: 'stale-form-key',
        instanceInfo: { businessKey, processName: 'Purchase Approval Request', processInstanceId: 'workflow-instance' },
      }], total: 1 },
    }));
    await page.route('**/services/workflow/api/v1/workflow/name/fetchInstanceData/find', (route) => route.fulfill({
      json: {
        task: { taskId: 'workflow-task', taskName, formKey, claimed: true, actions: [action] },
        processInstance: { procInstId: 'workflow-instance' },
        activities: [{ id: 'review', taskName: 'Procurement review', action: 'Reviewed', actionBy: 'Buyer', actionDate: '2026-11-11T08:30:37Z' }],
      },
    }));
    if (prefix === 'ITR') {
      await page.route('**/services/ict/api/name/fetch-item-it-request-by-pro-instance-id/find', (route) => {
        expect(route.request().postDataJSON()).toEqual({ id: 'workflow-instance' });
        return route.fulfill({ json: {
          id: 2017, reason: 'Lose phone', requestTypeId: 2, completedBy: null, completedDate: null,
          items: [{
            id: 9962, category: 'CCTV', itemName: 'HOF', remarks: null,
            requestedDate: '2026-12-14T01:00:00Z', requestedDateTo: '2026-12-17T00:00:00Z',
          }],
        } });
      });
    } else {
      await page.route('**/services/pro/api/name/fetch-price-comparison-by-instance-id/find', (route) => route.fulfill({
        json: { formNo: businessKey, items: [] },
      }));
    }
    await page.route('**/services/central/api/upload/multi', (route) => {
      uploads += 1;
      expect(route.request().postData()).toContain('approval.txt');
      return route.fulfill({ json: [{ fileId: 'approval-file-id' }] });
    });
    await page.route('**/services/workflow/api/v1/workflow/name/completeTask/exec', (route) => {
      submissions.push(route.request().postDataJSON());
      return route.fulfill({ status: submissions.length === 1 ? 500 : 204 });
    });

    await page.goto('/');
    await page.getByText(businessKey, { exact: true }).click();
    if (prefix === 'ITR') {
      const card = page.locator('section').filter({ has: page.getByRole('heading', { name: 'CCTV Review Request' }) });
      await expect(card.locator('dt')).toHaveText(['CCTV Location', 'Footage Date', 'Reason', 'Remarks']);
      await expect(card.locator('dd')).toHaveText([
        'HOF', /14\sDec\s26(?:,|\sat)?\s08:00 – 17\sDec\s26(?:,|\sat)?\s07:00/, 'Lose phone', '—',
      ]);
      await expect(page.getByRole('table', { name: 'Requested items' })).toHaveCount(0);
    }
    await page.getByRole('button', { name: action.name, exact: true }).click();
    const drawer = page.getByRole('dialog', { name: reassign ? 'Reassign Task' : taskName });
    const assignee = drawer.getByRole('combobox', { name: 'Assign To' });
    if (reassign) {
      await expect(drawer.getByText('Activities')).toHaveCount(0);
      await assignee.selectOption({ label: 'Sam' });
    } else {
      await drawer.getByText('Activities', { exact: true }).click();
      await expect(drawer.getByText('Procurement review')).toBeVisible();
    }
    const comment = drawer.getByRole('textbox', { name: reassign ? 'Remarks' : 'Comment' });
    const submit = drawer.getByRole('button', { name: 'Submit', exact: true });
    await comment.fill('Draft');
    await drawer.getByRole('button', { name: 'Reset' }).click();
    await expect(comment).toHaveValue('');
    if (reassign) {
      await expect(assignee).toHaveValue('');
      await submit.click();
      await expect(drawer.getByRole('alert')).toHaveText('Select an assignee.');
      await assignee.selectOption({ label: 'Sam' });
    }
    await submit.click();
    await expect(drawer.getByRole('alert')).toHaveText(reassign ? 'Enter remarks before submitting.' : 'Enter a comment before submitting.');
    expect(submissions).toEqual([]);

    await comment.fill('  Checked the price comparison.  ');
    await drawer.getByLabel('Add Files').setInputFiles({ name: 'approval.txt', mimeType: 'text/plain', buffer: Buffer.from('approved') });
    await submit.click();
    await expect(drawer.getByRole('alert')).toContainText('Failed to complete task');
    await submit.click();
    await expect(page).toHaveURL(/#\/$/);
    expect(uploads).toBe(1);
    const payload = {
      action: action.value, payloadType: formKey, taskId: 'workflow-task', payloadData: reassign ? { assignTo: 'support-1' } : {},
      comment: 'Checked the price comparison.', uploadedFiles: ['approval-file-id'], fetchCurrentTask: false,
    };
    expect(submissions).toEqual([payload, payload]);
  });
}

test('keeps PO quantity approvals on the PO review endpoint', async ({ page }) => {
  const businessKey = 'PO-OFL-000003';
  const taskName = 'SM, Function (Approve)';
  const formKey = 'po_request_ofl_sm_function';
  const approvals: unknown[] = [];

  await installBridge(page, {});
  await page.route(taskListUrl, (route) => route.fulfill({
    json: { items: [{
      taskId: 'po-task', taskName, formKey, claimed: true, actions: [{ name: 'Approve', value: 'Approved' }],
      instanceInfo: { businessKey, processName: 'Purchase Order', processInstanceId: 'po-instance' },
    }], total: 1 },
  }));
  await page.route('**/services/workflow/api/v1/workflow/name/fetchInstanceData/find', (route) => route.fulfill({
    json: { task: { taskId: 'po-task', taskName, formKey }, processInstance: { procInstId: 'po-instance' } },
  }));
  await page.route('**/services/pro/api/name/fetch-po-request-by-instance-id/find', (route) => route.fulfill({
    json: { formNo: businessKey, totalAmount: 200, paymentDue: 200, items: [
      { id: 15, itemName: 'Laptop', itemCode: 'FI04000001', qty: 2, price: 100, amountAfterDiscount: 200 },
    ] },
  }));
  await page.route('**/services/pro/api/name/save-po-review/exec', (route) => {
    approvals.push(route.request().postDataJSON());
    return route.fulfill({ status: 204 });
  });

  await page.goto('/');
  await page.getByText(businessKey, { exact: true }).click();
  await page.getByRole('button', { name: 'Approve', exact: true }).click();
  const drawer = page.getByRole('dialog', { name: taskName });
  await drawer.getByRole('spinbutton', { name: 'Quantity for Laptop' }).fill('3');
  const submit = drawer.getByRole('button', { name: 'Submit', exact: true });
  await submit.click();
  await expect(drawer.getByRole('alert')).toHaveText('Enter a comment explaining the quantity increase.');
  await drawer.getByRole('textbox', { name: 'Comment' }).fill('One more laptop required.');
  await submit.click();
  await expect(page).toHaveURL(/#\/$/);
  expect(approvals).toEqual([{
    processInstId: 'po-instance', taskId: 'po-task', actionName: 'Approved', comment: 'One more laptop required.',
    lines: [{ id: 15, qty: 3 }], removedLineIds: [], fileIds: [],
  }]);
});

test('shares a native refresh and replays a rejected workflow request with its original body', async ({ page }) => {
  const refreshes: string[] = [];
  let finishRefresh!: () => void;
  const refreshing = new Promise<void>((resolve) => { finishRefresh = resolve; });
  await installBridge(page, {
    refresh: async (token) => {
      refreshes.push(token);
      await refreshing;
      return renewedToken;
    },
  });

  const attempts: { auth: string; body: string | null }[] = [];
  await page.route(taskListUrl, async (route) => {
    const request = route.request();
    const auth = request.headers().authorization;
    attempts.push({ auth, body: request.postData() });
    if (auth === expiredAuthorization) {
      await route.fulfill({ status: 401 });
    } else {
      await route.fulfill({ json: { items: [], total: 0 } });
    }
  });

  try {
    await page.goto('/');
    await expect.poll(() => refreshes).toEqual([expiredToken]);
    await changeTaskFilter(page);
    await expect(page.getByRole('button', { name: 'Available Tasks' })).toBeVisible();
  } finally {
    finishRefresh();
  }

  await expect(page.getByText('No pending tasks found.')).toBeVisible();
  await expect.poll(() => attempts.length).toBe(3);
  expect(refreshes).toEqual([expiredToken]);
  expect(attempts[0].auth).toBe(expiredAuthorization);
  const successful = attempts.slice(1);
  expect(successful.every(({ auth }) => auth === renewedAuthorization)).toBe(true);
  expect(successful.map(({ body }) => body)).toContain(attempts[0].body);
});

test('renews a near-expiry JWT before calling the workflow service', async ({ page }) => {
  const payload = Buffer.from(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + 15 })).toString('base64url');
  const initialToken = `header.${payload}.signature`;
  const refreshes: string[] = [];
  let reads = 0;
  await installBridge(page, {
    readToken: () => reads++ === 0 ? initialToken : renewedToken,
    refresh: async (token) => {
      refreshes.push(token);
      return renewedToken;
    },
  });
  const headers = await mockTaskList(page);

  await page.goto('/');
  await expect(page.getByText('No pending tasks found.')).toBeVisible();
  expect(refreshes).toEqual([]);
  expect(headers).toEqual([renewedAuthorization]);
});

test('uses the current native token without a bridge event and refreshes it if rejected', async ({ page }) => {
  let currentToken = expiredToken;
  const nextToken = 'native-rotation-without-event';
  const refreshes: string[] = [];
  await installBridge(page, {
    readToken: () => currentToken,
    refresh: async (token) => {
      refreshes.push(token);
      currentToken = renewedToken;
      return currentToken;
    },
  });
  const headers = await mockTaskList(page, (authorization) => authorization === `Bearer ${nextToken}`);

  await page.goto('/');
  await expect(page.getByText('No pending tasks found.')).toBeVisible();
  currentToken = nextToken;
  await changeTaskFilter(page);
  await expect.poll(() => headers).toEqual([expiredAuthorization, `Bearer ${nextToken}`, renewedAuthorization]);
  expect(refreshes).toEqual([nextToken]);
});

test('surfaces a session error if the renewed token also gets a 401', async ({ page }) => {
  const refreshes: string[] = [];
  await installBridge(page, { refresh: async (token) => {
    refreshes.push(token);
    return renewedToken;
  } });
  const headers = await mockTaskList(page, () => true);

  await page.goto('/');
  await expect(page.getByText('Unable to renew your session.', { exact: false })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Retry' })).toBeVisible();
  expect(refreshes).toEqual([expiredToken]);
  expect(headers).toEqual([expiredAuthorization, renewedAuthorization]);
});

test('uses an older bridge to reread the access token after a 401', async ({ page }) => {
  let currentToken = expiredToken;
  await installBridge(page, { readToken: () => currentToken });
  const headers = await mockTaskList(page, (authorization) => {
    if (authorization !== expiredAuthorization) return false;
    currentToken = renewedToken;
    return true;
  });

  await page.goto('/');
  await expect(page.getByText('No pending tasks found.')).toBeVisible();
  expect(headers).toEqual([expiredAuthorization, renewedAuthorization]);
});

test('lets the user retry after the native refresh fails', async ({ page }) => {
  let refreshCount = 0;
  await installBridge(page, {
    refresh: async () => {
      refreshCount += 1;
      if (refreshCount === 1) throw new Error('Simulated native failure');
      return renewedToken;
    },
  });
  const headers = await mockTaskList(page, (authorization) => authorization === expiredAuthorization);

  await page.goto('/');
  await expect(page.getByText('Unable to renew your session.', { exact: false })).toBeVisible();
  expect(headers).toEqual([expiredAuthorization]);
  await page.getByRole('button', { name: 'Retry' }).click();
  await expect(page.getByText('No pending tasks found.')).toBeVisible();
  expect(refreshCount).toBe(2);
  expect(headers).toEqual([expiredAuthorization, expiredAuthorization, renewedAuthorization]);
});

test('uses a token published by the Super App for subsequent workflow requests', async ({ page }) => {
  await installBridge(page, {});
  const headers = await mockTaskList(page);

  await page.goto('/');
  await expect(page.getByText('No pending tasks found.')).toBeVisible();
  const nextRequest = page.waitForRequest((request) => request.url().includes('/task-page/list-paging/'));
  await page.evaluate((token) => {
    (window as unknown as { publishTestToken: (token: string) => void }).publishTestToken(token);
  }, renewedToken);
  await changeTaskFilter(page);
  expect((await nextRequest).headers().authorization).toBe(renewedAuthorization);
  await expect(page.getByText('No pending tasks found.')).toBeVisible();
  expect(headers).toEqual([expiredAuthorization, renewedAuthorization]);
});

test('sends My Requests filter criteria for each status', async ({ page }) => {
  await installBridge(page, { myRequest: true });
  const bodies: Record<string, unknown>[] = [];
  await page.route(taskListUrl, async route => {
    bodies.push(route.request().postDataJSON());
    await route.fulfill({ json: { items: [], total: 0 } });
  });
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Pending', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: /^(Open|Waiting)$/ })).toHaveCount(0);
  for (const [name, criteria] of [
    ['Pending', { filter: 'AVAILABLE' }],
    ['In-Progress', { filter: 'ASSIGNED' }],
    ['Complete', { filter: 'COMPLETED', byRequest: true, outcome: 'COMPLETED' }],
    ['Reject', { filter: 'COMPLETED', byRequest: true, outcome: 'REJECTED' }],
  ] as const) {
    if (name !== 'Pending') await page.getByRole('button', { name, exact: true }).click();
    await expect.poll(() => bodies.at(-1)).toEqual({
      ...criteria,
      buKeys: ['PR', 'NCM', 'PO', 'PA', 'ITR'],
      latest: true,
      myRequest: true,
    });
  }
});

test('filters completed Approval tasks by In-Progress outcome', async ({ page }) => {
  await installBridge(page, { myRequest: false });
  const bodies: Record<string, unknown>[] = [];
  await page.route(taskListUrl, async route => {
    bodies.push(route.request().postDataJSON());
    await route.fulfill({ json: { items: [], total: 0 } });
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'My Tasks' }).click();
  await page.getByRole('menuitemradio', { name: 'Completed Tasks' }).click();
  await page.getByRole('button', { name: 'In-Progress', exact: true }).click();
  await expect.poll(() => bodies.at(-1)).toEqual({
    filter: 'COMPLETED',
    byRequest: true,
    outcome: 'RUNNING',
    myRequest: false,
    latest: true,
    buKeys: ['PR', 'NCM', 'PO', 'PA', 'ITR'],
  });
});
