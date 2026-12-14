import { TaskActionButtons } from './TaskActionButtons';
import { useTranslation } from '@/hooks/useTranslation';
import { useMiniAppStore } from '@/store/miniAppStore';
import { useWorkflowStore } from '@/store/workflowStore';
import type { TaskAction } from '@/types/workflow';

interface DefaultActionsProps {
  selectedTask: any;
  instanceData: any;
  detail: any;
  isClaiming: boolean;
  handleClaimToggle: () => Promise<void>;
  onActionSuccess: () => void;
  onTaskAction?: (action: TaskAction) => boolean;
}

export default function DefaultActions({
  selectedTask,
  isClaiming,
  handleClaimToggle,
  onTaskAction,
}: DefaultActionsProps) {
  const { t } = useTranslation();
  const superApp = useMiniAppStore((s) => s.superApp);
  const myRequest = useWorkflowStore((s) => s.myRequest);

  if (myRequest) return null;

  const handleAction = (actionName: string) => {
    if (superApp) {
      superApp.showToast(`Action executed: ${actionName}`);
    } else {
      alert(`[Dev Mode] Action: ${actionName}`);
    }
  };

  const actions = selectedTask?.actions || [];

  return (
    <div className="shrink-0 bg-white p-3 flex flex-col gap-3 z-50 shadow-md">
      <div className="flex gap-2">
        <TaskActionButtons
          actions={actions}
          claimed={selectedTask.claimed}
          claimButton={
            <button
              disabled={isClaiming}
              onClick={handleClaimToggle}
              className="flex-1 py-2.5 px-2 rounded-md border border-gray-200 text-gray-700 text-[12px] font-medium cursor-pointer text-center disabled:opacity-50 disabled:cursor-not-allowed truncate"
            >
              {selectedTask.claimed ? t('workflow.unclaim') : t('workflow.claim')}
            </button>
          }
          renderAction={(act, isReject, idx) => (
            <button
              key={idx}
              onClick={() => {
                if (!onTaskAction?.(act)) handleAction(act.name);
              }}
              className={
                isReject
                  ? 'flex-1 py-2.5 px-2 rounded-md border border-red-500 bg-white text-red-500 text-[12px] font-medium cursor-pointer text-center truncate'
                  : 'flex-1 py-2.5 px-2 rounded-md bg-[#063E89] text-white text-[12px] font-medium cursor-pointer text-center truncate'
              }
            >
              {act.name}
            </button>
          )}
        />
      </div>
    </div>
  );
}
