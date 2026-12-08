import { useRef, useState, type ComponentProps, type FormEvent } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { ChevronDown, Loader2, Trash2, Upload, X } from 'lucide-react';
import { Drawer, DrawerContent, DrawerDescription, DrawerTitle } from '@/components/ui/drawer';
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

type PurchaseOrderAction = 'Reviewed' | 'Approved';

function getPurchaseOrderAction(action: TaskAction): PurchaseOrderAction | null {
  const names = [action.name, action.value];
  if (names.some((value) => /^approv(e|ed)$/i.test(value?.trim()))) return 'Approved';
  if (names.some((value) => /^review(ed)?$/i.test(value?.trim()))) return 'Reviewed';
  return null;
}

const footerButton = 'min-h-11 flex-1 rounded-md px-3 text-[13px] font-medium disabled:opacity-50';

export default function PurchaseOrderActions(props: PurchaseOrderActionsProps) {
  const [activeAction, setActiveAction] = useState<PurchaseOrderAction | null>(null);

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
          task={props.selectedTask}
          activities={props.instanceData?.activities ?? []}
          onClose={() => setActiveAction(null)}
        />
      )}
    </>
  );
}

function PurchaseOrderActionSheet({ action, detail, task, activities, onClose }: {
  action: PurchaseOrderAction;
  detail: PurchaseOrderDetail | null;
  task: WorkflowTask;
  activities: TaskInstanceData['activities'];
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const isApproval = action === 'Approved';
  const actionLabel = isApproval ? 'Approval' : 'Review';
  const canSubmit = !isApproval || detail != null;
  const navigate = useNavigate();
  const superApp = useMiniAppStore((state) => state.superApp);
  const [comment, setComment] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const submittingRef = useRef(false);
  const uploaded = useRef<{ files: File[]; ids: string[] } | null>(null);

  const close = () => {
    if (!submittingRef.current) onClose();
  };

  const reset = () => {
    setComment('');
    setFiles([]);
    setError('');
    uploaded.current = null;
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submittingRef.current || !task.claimed || !canSubmit) return;
    const trimmedComment = comment.trim();
    if (!trimmedComment) {
      setError(`Enter a comment to submit your ${actionLabel.toLowerCase()}.`);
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
      await workflowRepository.completeTask({
        action,
        payloadType: 'po_request_ofl_pro_unit_manager',
        taskId: task.taskId,
        payloadData: {},
        comment: trimmedComment,
        uploadedFiles: uploaded.current.ids,
        fetchCurrentTask: false,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : `Failed to submit ${actionLabel.toLowerCase()}.`);
      setSubmitting(false);
      submittingRef.current = false;
      return;
    }

    onClose();
    void queryClient.invalidateQueries({ queryKey: ['workflowTasks'] });
    navigate('/', { replace: true });
    superApp?.showToast(`${actionLabel} submitted`);
  };

  return (
    <Drawer open dismissible={!submitting} onOpenChange={(open) => { if (!open) close(); }}>
      <DrawerContent className="mx-auto max-w-[480px] overflow-hidden bg-white">
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-gray-100 px-4 py-2">
          <DrawerTitle className={taskDetailStyles.heading}>
            {task.taskName || (isApproval ? 'Approve Purchase Order' : 'Review Purchase Order')}
          </DrawerTitle>
          <DrawerDescription className="sr-only">Submit a comment and optional files with this {actionLabel.toLowerCase()}.</DrawerDescription>
          <button type="button" aria-label={`Close ${actionLabel.toLowerCase()}`} disabled={submitting} onClick={close}
            className="grid h-11 w-11 shrink-0 place-items-center rounded-md text-gray-500 disabled:opacity-50">
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <form noValidate onSubmit={submit} className="flex min-h-0 flex-col">
          <div className="space-y-4 overflow-y-auto p-4">
            <details className={`group ${taskDetailStyles.card}`}>
              <summary className={`flex min-h-11 cursor-pointer list-none items-center justify-between px-3 ${taskDetailStyles.heading} [&::-webkit-details-marker]:hidden`}>
                Activities
                <ChevronDown size={16} aria-hidden="true" className="text-gray-400 group-open:rotate-180" />
              </summary>
              <div className={`${taskDetailStyles.divider} space-y-3 p-3`}>
                {activities.length ? activities.map((activity) => (
                  <div key={activity.id} className="space-y-0.5 break-words">
                    <p className={taskDetailStyles.value}>{activity.taskName}</p>
                    <p className={taskDetailStyles.label}>{formatDateTimeCompact(activity.actionDate, 'Asia/Phnom_Penh')}</p>
                    <p>{activity.action} by {activity.actionBy}</p>
                    {activity.comment && <p className="whitespace-pre-wrap">{activity.comment}</p>}
                  </div>
                )) : <p className="text-gray-500">No activities recorded.</p>}
              </div>
            </details>

            {isApproval && (detail
              ? <PurchaseOrderApprovalDetails detail={detail} />
              : <p className={taskDetailStyles.value}>Purchase order details are unavailable.</p>
            )}

            <div className="space-y-1.5">
              <label htmlFor="po-review-comment" className={taskDetailStyles.value}>
                <span className="text-red-600" aria-hidden="true">* </span>Comment
              </label>
              <textarea
                id="po-review-comment"
                required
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
      </DrawerContent>
    </Drawer>
  );
}
