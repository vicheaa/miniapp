import { useRef, useState, type ComponentProps, type FormEvent } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { ChevronDown, Loader2, Trash2, Upload, X } from 'lucide-react';
import { ActionDrawer, ActionDrawerContent } from '@/components/ui/action-drawer';
import { DrawerDescription, DrawerTitle } from '@/components/ui/drawer';
import { taskDetailStyles } from '@/components/workflow/task-detail-styles';
import { useMiniAppStore } from '@/store/miniAppStore';
import { workflowRepository } from '@/repositories/workflow.repository';
import type { PurchaseOrderDetail, TaskInstanceData } from '@/types/workflow-detail';
import type { TaskAction, WorkflowTask } from '@/types/workflow';
import { formatDateTimeCompact } from '@/utils/format';
import DefaultActions from '../DefaultActions';
import { PurchaseOrderApprovalDetails } from './index';

type PurchaseOrderActionsProps = ComponentProps<typeof DefaultActions> & {
  selectedTask: WorkflowTask;
  instanceData: TaskInstanceData | null;
  detail: PurchaseOrderDetail | null;
};

type PurchaseOrderAction = 'Reviewed' | 'Approved' | 'Consented' | 'Informed' | 'Completed';

const actionLabels: Record<PurchaseOrderAction, string> = {
  Reviewed: 'Review',
  Approved: 'Approval',
  Consented: 'Consent',
  Informed: 'Inform',
  Completed: 'Complete',
};

const editPurchaseOrderForms = new Set([
  'po_request_ofl_sm_function',
  'po_request_ofl_sm_function_consent',
  'po_request_ofl_dmd',
]);

function getPurchaseOrderAction(action: TaskAction): PurchaseOrderAction | null {
  const names = [action.name, action.value];
  if (names.some((value) => /^approv(e|ed)$/i.test(value?.trim()))) return 'Approved';
  if (names.some((value) => /^consent(ed)?$/i.test(value?.trim()))) return 'Consented';
  if (names.some((value) => /^review(ed)?$/i.test(value?.trim()))) return 'Reviewed';
  if (names.some((value) => /^inform(ed)?$/i.test(value?.trim()))) return 'Informed';
  if (names.some((value) => /^complete(d)?$/i.test(value?.trim()))) return 'Completed';
  return null;
}

const footerButton = 'min-h-11 flex-1 rounded-md px-3 text-[13px] font-medium disabled:opacity-50';

export default function PurchaseOrderActions(props: PurchaseOrderActionsProps) {
  const [activeAction, setActiveAction] = useState<PurchaseOrderAction | null>(null);
  const formKey = [
    props.instanceData?.task?.formKey,
    props.selectedTask.formKey,
    props.instanceData?.task?.taskDefKey,
    props.selectedTask.taskDefKey,
  ].find((key) => key?.startsWith('po_request_'));

  return (
    <>
      <DefaultActions {...props} onTaskAction={(action) => {
        const nextAction = getPurchaseOrderAction(action);
        if (!nextAction) return false;
        if (!props.isClaiming) setActiveAction(nextAction);
        return true;
      }} />
      {activeAction && (
        <PurchaseOrderActionSheet
          action={activeAction}
          detail={props.detail}
          formKey={formKey}
          task={props.selectedTask}
          instanceData={props.instanceData}
          onClose={() => setActiveAction(null)}
        />
      )}
    </>
  );
}

function PurchaseOrderActionSheet({ action, detail, formKey, task, instanceData, onClose }: {
  action: PurchaseOrderAction;
  detail: PurchaseOrderDetail | null;
  formKey?: string;
  task: WorkflowTask;
  instanceData: TaskInstanceData | null;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const isApproval = action === 'Approved';
  const isInform = action === 'Informed';
  const isComplete = action === 'Completed';
  const actionLabel = actionLabels[action];
  const payloadType = isInform ? 'po_request_sm_fin_inform'
    : formKey ?? (isComplete ? undefined : 'po_request_ofl_pro_unit_manager');
  const showOrderItems = (action === 'Approved' || action === 'Consented') && formKey != null && editPurchaseOrderForms.has(formKey);
  const activities = instanceData?.activities ?? [];
  const processInstId = instanceData?.processInstance?.procInstId || instanceData?.task?.instanceId
    || task.instanceInfo.processInstanceId || task.instanceId;
  const canSubmit = payloadType != null && (!showOrderItems || (detail != null && Boolean(processInstId)));
  const navigate = useNavigate();
  const superApp = useMiniAppStore((state) => state.superApp);
  const [comment, setComment] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const [quantities, setQuantities] = useState<Record<number, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const submittingRef = useRef(false);
  const uploaded = useRef<{ files: File[]; ids: string[] } | null>(null);
  const reviewLines = showOrderItems ? (detail?.items ?? []).map((item) => {
    const value = quantities[item.id] ?? String(item.qty);
    const qty = Number(value);
    return { item, value, qty, valid: Number.isFinite(qty) && qty > 0 };
  }) : [];
  const hasIncrease = reviewLines.some((line) => line.valid && line.qty > line.item.qty);
  const commentRequired = !showOrderItems || hasIncrease;

  const close = () => {
    if (!submittingRef.current) onClose();
  };

  const reset = () => {
    setComment('');
    setFiles([]);
    setQuantities({});
    setError('');
    uploaded.current = null;
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submittingRef.current || !task.claimed || !canSubmit) return;
    if (reviewLines.some((line) => !line.valid)) {
      setError('Enter a quantity greater than zero for each item.');
      return;
    }
    const trimmedComment = comment.trim();
    if (commentRequired && !trimmedComment) {
      const commentError = isInform || isComplete ? 'Enter a comment before submitting.' : `Enter a comment to submit your ${actionLabel.toLowerCase()}.`;
      setError(hasIncrease ? 'Enter a comment explaining the quantity increase.' : commentError);
      return;
    }

    submittingRef.current = true;
    setSubmitting(true);
    setError('');
    try {
      if (uploaded.current?.files !== files) {
        const attachments = files.length ? await workflowRepository.uploadFiles(files) : [];
        uploaded.current = { files, ids: attachments.map(({ fileId }) => fileId) };
      }
      if (showOrderItems && processInstId) {
        await workflowRepository.savePurchaseOrderReview({
          processInstId,
          taskId: task.taskId,
          actionName: action,
          comment: trimmedComment,
          lines: reviewLines.map(({ item, qty }) => ({ id: item.id, qty })),
          removedLineIds: [],
          fileIds: uploaded.current.ids,
        });
      } else {
        await workflowRepository.completeTask({
          action,
          payloadType,
          taskId: task.taskId,
          payloadData: {},
          comment: trimmedComment,
          uploadedFiles: uploaded.current.ids,
          fetchCurrentTask: false,
        });
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to submit this action.';
      setError(message);
      setSubmitting(false);
      submittingRef.current = false;
      superApp?.showToast(message, 3000, 'error');
      return;
    }

    onClose();
    void queryClient.invalidateQueries({ queryKey: ['workflowTasks'] });
    navigate('/', { replace: true });
    superApp?.showToast(`${actionLabel} submitted`, 3000, 'success');
  };

  return (
    <ActionDrawer open dismissible={!submitting} onOpenChange={(open) => { if (!open) close(); }}>
      <ActionDrawerContent maxViewportHeight={showOrderItems ? 0.9 : 0.8}>
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-gray-100 px-4 py-2">
          <DrawerTitle className={`min-w-0 break-words ${taskDetailStyles.heading}`}>
            {task.taskName || `${isApproval ? 'Approve' : actionLabel} Purchase Order`}
          </DrawerTitle>
          <DrawerDescription className="sr-only">Submit a comment and optional files.</DrawerDescription>
          <button type="button" aria-label={`Close ${actionLabel.toLowerCase()}`} disabled={submitting} onClick={close}
            className="grid h-11 w-11 shrink-0 place-items-center rounded-md text-gray-500 disabled:opacity-50">
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <form noValidate onSubmit={submit} className="flex min-h-0 flex-col">
          <div data-action-drawer-scroll className={`min-h-0 overflow-y-auto overscroll-contain p-4 ${showOrderItems ? 'space-y-3' : 'space-y-4'}`}>
            <details className={`group ${taskDetailStyles.card}`}>
              <summary className={`flex min-h-11 cursor-pointer list-none items-center justify-between px-3 ${taskDetailStyles.heading} [&::-webkit-details-marker]:hidden`}>
                Activities
                <ChevronDown size={16} aria-hidden="true" className="text-gray-400 group-open:rotate-180" />
              </summary>
              <div className={`${taskDetailStyles.divider} p-3`}>
                {activities.length ? (
                  <ol role="list">
                    {activities.map((activity) => (
                      <li key={activity.id} className="relative min-w-0 space-y-0.5 break-words pb-3 pl-5 last:pb-0 after:absolute after:-bottom-2 after:left-[3px] after:top-2 after:w-px after:bg-gray-200 last:after:hidden">
                        <span aria-hidden="true" className="absolute left-0 top-1.5 z-[1] size-[7px] rounded-full bg-blue-600" />
                        <p className={taskDetailStyles.value}>{activity.taskName}</p>
                        <time dateTime={activity.actionDate} className={`block ${taskDetailStyles.label}`}>
                          {formatDateTimeCompact(activity.actionDate, 'Asia/Phnom_Penh')}
                        </time>
                        <p className="text-xs text-gray-700">
                          {activity.action}{activity.actionBy && ` by ${activity.actionBy}`}
                        </p>
                        {activity.comment && <p className="whitespace-pre-wrap text-xs text-gray-600">{activity.comment}</p>}
                      </li>
                    ))}
                  </ol>
                ) : <p className="text-xs text-gray-500">No activities recorded.</p>}
              </div>
            </details>

            {showOrderItems && (detail && processInstId
              ? <PurchaseOrderApprovalDetails
                  detail={detail}
                  instanceData={instanceData}
                  selectedTask={task}
                  lines={reviewLines}
                  disabled={submitting}
                  onQuantityChange={(id, value) => {
                    setQuantities((previous) => ({ ...previous, [id]: value }));
                    setError('');
                  }}
                />
              : <p className={taskDetailStyles.value}>Purchase order or workflow details are unavailable.</p>
            )}
            {isComplete && !payloadType && <p className={taskDetailStyles.value}>Workflow form is unavailable.</p>}

            <div className="space-y-1.5">
              <label htmlFor="po-review-comment" className={taskDetailStyles.value}>
                {commentRequired && <span className="text-red-600" aria-hidden="true">* </span>}Comment
              </label>
              <textarea
                id="po-review-comment"
                required={commentRequired}
                disabled={submitting}
                value={comment}
                onChange={(event) => setComment(event.target.value)}
                placeholder="Please enter"
                className="min-h-[88px] w-full rounded-md border border-gray-200 p-3 text-base text-gray-800 outline-none focus:border-blue-500"
              />
            </div>

            <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-md border border-gray-200 px-3 text-[13px] font-medium text-gray-800 focus-within:ring-2 focus-within:ring-blue-500">
              <Upload size={15} aria-hidden="true" /> Add Files
              <input type="file" multiple disabled={submitting} className="sr-only" onChange={(event) => {
                const chosen = Array.from(event.target.files ?? []);
                if (chosen.length) setFiles((previous) => [...previous, ...chosen]);
                event.target.value = '';
              }} />
            </label>
            {!!files.length && (
              <ul className="space-y-1.5">
                {files.map((file, index) => (
                  <li key={index} className="flex items-center justify-between gap-2 rounded-md bg-gray-50 px-3 text-[13px]">
                    <span className="min-w-0 break-words">{file.name}</span>
                    <button type="button" aria-label={`Remove ${file.name}`} disabled={submitting}
                      onClick={() => setFiles((previous) => previous.filter((_, i) => i !== index))}
                      className="grid h-11 w-11 shrink-0 place-items-center text-gray-500 disabled:opacity-50">
                      <Trash2 size={15} aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {error && <p role="alert" className="break-words text-[13px] text-red-600">{error}</p>}
          </div>

          <div className="flex shrink-0 gap-2 border-t border-gray-100 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            <button type="button" disabled={submitting} onClick={close} className={`${footerButton} border border-gray-200`}>Cancel</button>
            <button type="button" disabled={submitting} onClick={reset} className={`${footerButton} border border-gray-200`}>Reset</button>
            <button type="submit" disabled={submitting || !canSubmit} className={`${footerButton} flex items-center justify-center gap-1.5 bg-[#063E89] text-white`}>
              {submitting ? <><Loader2 size={14} className="animate-spin" aria-hidden="true" /> Submitting</> : 'Submit'}
            </button>
          </div>
        </form>
      </ActionDrawerContent>
    </ActionDrawer>
  );
}
