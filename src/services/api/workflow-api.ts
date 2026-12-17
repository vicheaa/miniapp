import type { WorkflowTaskPage } from '../../types/workflow';
import { fetchWorkflow, WorkflowAuthError } from './workflow-fetch';
import type {
  TaskInstanceData,
  BasicContactInfo,
  FileMetadata,
  ProcessFlowDetail,
  PurchaseApprovalDetail,
  PurchaseOrderDetail,
  PurchaseOrderReviewPayload,
  FnsRequestDetail,
  ItRequestDetail,
  NCMRequestDetail,
  BudgetCode
} from '../../types/workflow-detail';
export type { BudgetCode };

/** Export a workflow form as binary PDF data. */
export async function fetchTaskReportPdf(
  processInstId: string,
  processDefKey: string,
  signal?: AbortSignal,
): Promise<Blob> {
  const res = await fetchWorkflow('/services/reports/api/export/report/export-form/type/PDF', {
    method: 'POST',
    headers: { Accept: 'application/pdf' },
    body: JSON.stringify({ processInstId, processDefKey }),
    signal,
  });
  if (!res.ok) throw new Error(`Failed to export PDF: ${res.status} ${res.statusText}`);
  const blob = await res.blob();
  if (blob.size === 0 || !(await blob.slice(0, 1024).text()).includes('%PDF-')) {
    throw new Error('The server did not return a valid PDF.');
  }
  return new Blob([blob], { type: 'application/pdf' });
}

/**
 * Fetch a paginated list of workflow tasks.
 */
export async function fetchWorkflowTasks(
  page: number = 0,
  size: number = 20,
  filter?: string,
  latest?: boolean,
  myRequest?: boolean,
  searchValue?: string,
  taskStatus?: string[],
  buKeys?: string[],
): Promise<WorkflowTaskPage> {
  const url = `/services/central/api/name/task-page/list-paging/page/${page}/size/${size}` as const;

  const criteria = {
    filter: filter ?? "AVAILABLE",
    ...(filter === "COMPLETED"
      ? { byRequest: true, outcome: taskStatus?.[0] }
      : taskStatus?.length && { taskStatus }),
    latest: latest ?? true,
    myRequest: myRequest ?? false,
    buKeys: buKeys && buKeys.length > 0 ? buKeys : ["PR", "NCM", "PO", "PO-OFL"],
  };
  if (import.meta.env.DEV && criteria.myRequest) {
    console.info('[My Requests] filter criteria', { page, size, ...criteria, hasSearch: !!searchValue });
  }
  const res = await fetchWorkflow(url, {
    method: 'POST',
    body: JSON.stringify({ ...criteria, ...(searchValue && { searchValue }) }),
  });
  if (!res.ok) throw new Error(`API error: ${res.status} ${res.statusText}`);

  const result = await res.json();
  return {
    items: result.items || [],
    page: result.page ?? page,
    pageSize: result.pageSize ?? size,
    total: result.total ?? 0,
  };
}

/**
 * Claim a task.
 */
export async function claimTask(taskId: string): Promise<any> {
  const url = `/services/central/api/name/task-claim/exec`;

  const res = await fetchWorkflow(url, {
    method: 'POST',
    body: JSON.stringify({ id: taskId })
  });
  if (!res.ok) throw new Error(`Claim task API error: ${res.status} ${res.statusText}`);

  return res.json();
}

/**
 * Unclaim a task.
 */
export async function unclaimTask(taskId: string): Promise<any> {
  const url = `/services/central/api/name/task-unclaim/exec`;

  const res = await fetchWorkflow(url, {
    method: 'POST',
    body: JSON.stringify({ id: taskId })
  });
  if (!res.ok) throw new Error(`Unclaim task API error: ${res.status} ${res.statusText}`);

  return res.json();
}

/**
 * Fetch task instance data (API 1).
 */
export async function fetchTaskInstanceData(taskId: string): Promise<TaskInstanceData> {
  const url = `/services/workflow/api/v1/workflow/name/fetchInstanceData/find`;
  const res = await fetchWorkflow(url, {
    method: 'POST',
    body: JSON.stringify({ id: taskId, type: 'task' }),
  });
  if (!res.ok) throw new Error(`Failed to fetch instance data: ${res.statusText}`);
  return res.json();
}


/**
 * Fetch process flow details (API 3).
 */
export async function fetchProcessFlowDetail(processInstanceId: string): Promise<ProcessFlowDetail> {
  const url = `/services/pro/api/name/detail-by-process-flow/find`;
  const res = await fetchWorkflow(url, {
    method: 'POST',
    body: JSON.stringify({ id: processInstanceId }),
  });
  if (res.status === 403) {
    const denial: unknown = await res.json().catch(() => null);
    const details = denial && typeof denial === 'object' ? denial as Record<string, unknown> : {};
    const isDiagnosticCode = (value: unknown): value is string =>
      typeof value === 'string' && /^[a-z\d][a-z\d_.:-]{0,79}$/i.test(value);
    const code = [details.errorCode, details.code, details.error].find(isDiagnosticCode);
    const requestId = [
      res.headers.get('x-request-id'),
      res.headers.get('x-correlation-id'),
      details.requestId,
      details.correlationId,
    ].find(isDiagnosticCode);
    const reason = code ? ` Error code ${code}.` : '';
    const reference = requestId ? ` Request ID ${requestId}.` : '';
    throw new Error(`The server denied access to this form (HTTP 403).${reason}${reference}`);
  }
  if (!res.ok) throw new Error(`Failed to fetch process flow details: HTTP ${res.status}${res.statusText ? ` ${res.statusText}` : ''}`);
  return res.json();
}

/** Fetch purchase approval details by process instance ID. */
export async function fetchPurchaseApprovalDetail(processInstanceId: string): Promise<PurchaseApprovalDetail> {
  const res = await fetchWorkflow('/services/pro/api/name/fetch-price-comparison-by-instance-id/find', {
    method: 'POST',
    body: JSON.stringify({ id: processInstanceId }),
  });
  if (!res.ok) throw new Error(`Failed to fetch purchase approval details: HTTP ${res.status}`);
  return res.json();
}

/** Fetch purchase order details by process instance ID. */
export async function fetchPurchaseOrderDetail(processInstanceId: string): Promise<PurchaseOrderDetail> {
  const res = await fetchWorkflow('/services/pro/api/name/fetch-po-request-by-instance-id/find', {
    method: 'POST',
    body: JSON.stringify({ id: processInstanceId }),
  });
  if (!res.ok) throw new Error(`Failed to fetch purchase order details: ${res.status} ${res.statusText}`);
  return res.json();
}

/**
 * Fetch basic contact info of employee (API 2).
 */
export async function fetchBasicContactInfo(username: string): Promise<BasicContactInfo> {
  const url = `/services/hrm/api/name/fetch-basic-contact-info/find`;
  const res = await fetchWorkflow(url, {
    method: 'POST',
    body: JSON.stringify({ id: username }),
  });
  if (!res.ok) throw new Error(`Failed to fetch basic contact info: ${res.statusText}`);
  return res.json();
}

export async function fetchFilesMetadata(fileIds: string[]): Promise<FileMetadata[]> {
  const url = `/services/files/api/name/list-files-by-ids/list`;
  const res = await fetchWorkflow(url, {
    method: 'POST',
    body: JSON.stringify({ list: fileIds }),
  });
  if (!res.ok) throw new Error(`Failed to fetch files metadata: ${res.statusText}`);
  return res.json();
}

/**
 * Fetch binary blob content for a file by its ID or metadata.
 */
export async function fetchFileBlob(fileId: string, fileMeta?: FileMetadata): Promise<Blob> {
  // If fileMeta has a direct web URL (http:// or https:// or data: or blob:)
  if (
    fileMeta?.uri &&
    (fileMeta.uri.startsWith('http://') ||
      fileMeta.uri.startsWith('https://') ||
      fileMeta.uri.startsWith('data:') ||
      fileMeta.uri.startsWith('blob:'))
  ) {
    const res = await fetch(fileMeta.uri);
    if (res.ok) return await res.blob();
  }

  // Primary endpoint: GET /services/files/api/file/${fileId}
  const primaryUrl = `/services/files/api/file/${fileId}` as const;
  try {
    const res = await fetchWorkflow(primaryUrl, { method: 'GET' });
    if (res.ok) {
      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json') || contentType.includes('image/') || contentType.includes('pdf')) {
        const blob = await res.blob();
        if (blob && blob.size > 0) {
          return blob;
        }
      }
    }
  } catch (err) {
    if (err instanceof WorkflowAuthError) throw err;
    console.warn(`Primary fetch failed for ${primaryUrl}:`, err);
  }

  // Fallbacks
  const attempts: { url: `/services/${string}`; method: 'GET' | 'POST'; body: { id: string } | null }[] = [
    { url: `/services/files/api/name/get-file-by-id/find`, method: 'POST', body: { id: fileId } },
    { url: `/services/files/api/name/download-file-by-id/find`, method: 'POST', body: { id: fileId } },
    { url: `/services/files/api/name/download-file/find`, method: 'POST', body: { id: fileId } },
    { url: `/services/central/api/upload/file/${fileId}`, method: 'GET', body: null },
  ];

  for (const ep of attempts) {
    try {
      const res = await fetchWorkflow(ep.url, {
        method: ep.method,
        ...(ep.body && { body: JSON.stringify(ep.body) }),
      });
      if (res.ok) {
        const contentType = res.headers.get('content-type') || '';
        if (!contentType.includes('application/json') || contentType.includes('image/') || contentType.includes('pdf')) {
          const blob = await res.blob();
          if (blob && blob.size > 0) {
            return blob;
          }
        }
      }
    } catch (err) {
      if (err instanceof WorkflowAuthError) throw err;
    }
  }

  throw new Error(`Unable to fetch file binary content for ID: ${fileId}`);
}


export async function fetchBudgetCodesByDept(deptId: number, buId: number): Promise<BudgetCode[]> {
  const url = `/services/pro/api/name/list-budget-code-by-dept/list`;
  const res = await fetchWorkflow(url, {
    method: 'POST',
    body: JSON.stringify({ deptId: deptId, buId: buId }),
  });
  if (!res.ok) throw new Error(`Failed to fetch budget codes: ${res.status} ${res.statusText}`);
  return res.json();
}

export async function uploadFiles(files: File[]): Promise<{ fileId: string; publicUrl: string }[]> {
  const url = `/services/central/api/upload/multi`;
  const formData = new FormData();
  for (const file of files) {
    formData.append('files', file);
  }

  const res = await fetchWorkflow(url, {
    method: 'POST',
    body: formData,
  });
  if (!res.ok) throw new Error(`Failed to upload files: ${res.status} ${res.statusText}`);
  return res.json();
}

export async function saveBudgetReview(body: {
  taskId: string;
  actionName: string;
  payload: {
    id: number;
    items: any[];
    services: any[];
  };
  fileIds: string[];
  comment?: string;
}): Promise<any> {
  const url = `/services/pro/api/name/save-budget-review/exec`;
  const res = await fetchWorkflow(url, {
    method: 'POST',
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`Failed to save budget review: ${res.status} ${res.statusText}`);
  return res.json();
}

export async function savePurchaseOrderReview(body: PurchaseOrderReviewPayload): Promise<void> {
  const res = await fetchWorkflow('/services/pro/api/name/save-po-review/exec', {
    method: 'POST',
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`Failed to save purchase order review (HTTP ${res.status}).`);
}

export async function completeTask(body: {
  action: string;
  payloadType: string;
  taskId: string;
  payloadData: Record<string, unknown>;
  comment: string;
  uploadedFiles: string[];
  fetchCurrentTask?: boolean;
}): Promise<any> {
  const url = `/services/workflow/api/v1/workflow/name/completeTask/exec`;
  const res = await fetchWorkflow(url, {
    method: 'POST',
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`Failed to complete task: ${res.status} ${res.statusText}`);
  if (res.status === 204) return;
  return res.json();
}

/**
 * Fetch FMA New Staff Request detail (FNS).
 */
export async function fetchFmaNewStaffRequestDetail(processInstanceId: string): Promise<FnsRequestDetail> {
  const url = `/services/hrm/api/name/fetch-item-fma-new-staff-request/find`;
  const res = await fetchWorkflow(url, {
    method: 'POST',
    body: JSON.stringify({ id: processInstanceId }),
  });
  if (!res.ok) throw new Error(`Failed to fetch FNS request detail: ${res.statusText}`);
  return res.json();
}

/** Fetch FMA NCM request detail by process instance ID. */
export async function fetchFmaNCMDetail(processInstanceId: string): Promise<NCMRequestDetail> {
  const url = `/services/fma/api/name/detail-by-process-flow/find`;
  const res = await fetchWorkflow(url, {
    method: 'POST',
    body: JSON.stringify({ id: processInstanceId }),
  });
  if (!res.ok) throw new Error(`Failed to fetch NCM request detail: ${res.status} ${res.statusText}`);
  return res.json();
}

export interface BpmnTaskItem {
  taskId: string;
  taskDefKey: string;
  isActive: boolean;
}

export interface BpmnDiagramResponse {
  id: string;
  bpmn20Xml: string;
  status: string;
  processDef: any;
  taskList: BpmnTaskItem[];
}

/**
 * Fetch BPMN diagram XML and task status list for a process instance.
 */
export async function fetchBpmnDiagram(procInstId: string): Promise<BpmnDiagramResponse> {
  const url = `/services/workflow/api/v1/workflow/name/fetchDiagram/find`;
  const res = await fetchWorkflow(url, {
    method: 'POST',
    body: JSON.stringify({ id: procInstId }),
  });
  if (!res.ok) throw new Error(`Failed to fetch BPMN diagram: ${res.status} ${res.statusText}`);
  return res.json();
}

export interface TaskUserDestination {
  startedDate: string;
  endedDate: string | null;
  lastName: string;
  firstName: string;
  empNo: string;
  userId: string;
}

/**
 * Fetch list of destination users / assignees for a task in the process instance.
 */
export async function fetchTaskUserDestList(taskId: string): Promise<TaskUserDestination[]> {
  const url = `/services/workflow/api/v1/workflow/name/userDestList/list`;
  const res = await fetchWorkflow(url, {
    method: 'POST',
    body: JSON.stringify({ id: taskId }),
  });
  if (!res.ok) throw new Error(`Failed to fetch user destination list: ${res.status} ${res.statusText}`);
  return res.json();
}

export interface AvailableUser {
  id: string;
  name: string;
  type: string;
  code: string;
  integratedId: string | null;
  description: string;
  email: string;
}

/**
 * Fetch list of available users for a task process instance.
 */
export async function fetchAvailableUsers(procInstId: string): Promise<AvailableUser[]> {
  const url = `/services/workflow/api/v1/workflow/name/list-available-users-task/list`;
  const res = await fetchWorkflow(url, {
    method: 'POST',
    body: JSON.stringify({ procInstId }),
  });
  if (!res.ok) throw new Error(`Failed to fetch available users: ${res.status} ${res.statusText}`);
  return res.json();
}

export async function fetchItRequestDetail(processInstanceId: string): Promise<ItRequestDetail> {
  const res = await fetchWorkflow('/services/ict/api/name/fetch-item-it-request-by-pro-instance-id/find', {
    method: 'POST',
    body: JSON.stringify({ id: processInstanceId }),
  });
  if (!res.ok) throw new Error(`Failed to fetch IT request details: HTTP ${res.status}`);
  return res.json();
}

export async function fetchAvailableCandidates(taskDefKey: string): Promise<Pick<AvailableUser, 'id' | 'name'>[]> {
  const res = await fetchWorkflow('/services/workflow/api/v1/workflow/name/list-available-candidate/list', {
    method: 'POST',
    body: JSON.stringify({ taskDefKey }),
  });
  if (!res.ok) throw new Error(`Failed to fetch candidates: HTTP ${res.status}`);
  const candidates = await res.json();
  if (!Array.isArray(candidates) || candidates.some(user => !user?.id || !user.name)) {
    throw new Error('Invalid candidate list');
  }
  return candidates;
}
