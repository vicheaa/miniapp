import { useId, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { ChevronDown, Loader2, Trash2, Upload, X } from 'lucide-react';
import { ActionDrawer, ActionDrawerContent } from '@/components/ui/action-drawer';
import { DrawerDescription, DrawerTitle } from '@/components/ui/drawer';
import { taskDetailStyles } from '@/components/workflow/task-detail-styles';
import { workflowRepository } from '@/repositories/workflow.repository';
import { useMiniAppStore } from '@/store/miniAppStore';
import type { TaskInstanceData } from '@/types/workflow-detail';
import { formatDateTimeCompact } from '@/utils/format';

interface TaskActionDrawerProps {
  title: string;
  actionLabel: string;
  commentLabel?: string;
  activities?: TaskInstanceData['activities'];
  claimed: boolean;
  unavailableReason?: string;
  commentRequired?: boolean;
  commentError?: string;
  validate?: () => string | undefined;
  renderFields?: (submitting: boolean, clearError: () => void) => ReactNode;
  onReset?: () => void;
  onClose: () => void;
  onSubmit: (comment: string, fileIds: string[]) => Promise<unknown>;
}

const footerButton = 'min-h-11 flex-1 rounded-md px-3 text-[13px] font-medium disabled:opacity-50';

export default function TaskActionDrawer({
  title,
  actionLabel,
  activities,
  claimed,
  unavailableReason,
  commentLabel = 'Comment',
  commentRequired = true,
  commentError = 'Enter a comment before submitting.',
  validate,
  renderFields,
  onReset,
  onClose,
  onSubmit,
}: TaskActionDrawerProps) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const superApp = useMiniAppStore((state) => state.superApp);
  const commentId = useId();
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
    onReset?.();
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submittingRef.current || !claimed || unavailableReason) return;

    const trimmedComment = comment.trim();
    const validationError = validate?.() || (commentRequired && !trimmedComment ? commentError : '');
    if (validationError) {
      setError(validationError);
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
      await onSubmit(trimmedComment, uploaded.current.ids);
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
      <ActionDrawerContent maxViewportHeight={renderFields ? 0.9 : 0.8}>
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-gray-100 px-4 py-2">
          <DrawerTitle className={`min-w-0 break-words ${taskDetailStyles.heading}`}>
            {title}
          </DrawerTitle>
          <DrawerDescription className="sr-only">Submit {commentLabel.toLowerCase()} and optional files.</DrawerDescription>
          <button type="button" aria-label={`Close ${actionLabel.toLowerCase()}`} disabled={submitting} onClick={close}
            className="grid h-11 w-11 shrink-0 place-items-center rounded-md text-gray-500 disabled:opacity-50">
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <form noValidate onSubmit={submit} className="flex min-h-0 flex-col">
          <div data-action-drawer-scroll className={`min-h-0 overflow-y-auto overscroll-contain p-4 ${renderFields ? 'space-y-3' : 'space-y-4'}`}>
            {activities && <details className={`group ${taskDetailStyles.card}`}>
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
            </details>}

            {renderFields?.(submitting, () => setError(''))}
            {unavailableReason && <p className={taskDetailStyles.value}>{unavailableReason}</p>}

            <div className="space-y-1.5">
              <label htmlFor={commentId} className={taskDetailStyles.value}>
                {commentRequired && <span className="text-red-600" aria-hidden="true">* </span>}{commentLabel}
              </label>
              <textarea
                id={commentId}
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
            <button type="submit" disabled={submitting || Boolean(unavailableReason)} className={`${footerButton} flex items-center justify-center gap-1.5 bg-[#063E89] text-white`}>
              {submitting ? <><Loader2 size={14} className="animate-spin" aria-hidden="true" /> Submitting</> : 'Submit'}
            </button>
          </div>
        </form>
      </ActionDrawerContent>
    </ActionDrawer>
  );
}
