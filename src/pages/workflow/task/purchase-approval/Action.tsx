import { useState, type ComponentProps } from 'react';
import { workflowRepository } from '@/repositories/workflow.repository';
import type { WorkflowTask } from '@/types/workflow';
import type { TaskInstanceData } from '@/types/workflow-detail';
import DefaultActions from '../DefaultActions';
import TaskActionDrawer from '../TaskActionDrawer';

type PurchaseApprovalActionsProps = ComponentProps<typeof DefaultActions> & {
  selectedTask: WorkflowTask;
  instanceData: TaskInstanceData | null;
};

const drawerActions = [
  { match: /^review(?:ed)?$/i, label: 'Review', value: 'Reviewed' },
  { match: /^approve(?:d)?$/i, label: 'Approval', value: 'Approved' },
  { match: /^propose(?:d)?$/i, label: 'Proposal', value: 'Proposed' },
];

export default function PurchaseApprovalActions(props: PurchaseApprovalActionsProps) {
  const { selectedTask, instanceData, isClaiming } = props;
  const [activeAction, setActiveAction] = useState<{ label: string; value: string } | null>(null);
  const workflowTask = instanceData?.task;
  const payloadType = workflowTask?.payloadType?.trim() || workflowTask?.formKey?.trim()
    || selectedTask.payloadType?.trim() || selectedTask.formKey?.trim();
  const title = workflowTask?.taskName || selectedTask.taskName || 'Purchase Approval';

  return (
    <>
      <DefaultActions {...props} onTaskAction={(action) => {
        const names = [action.name, action.value];
        const drawerAction = drawerActions.find(({ match }) => names.some((name) => match.test(name?.trim())));
        if (!drawerAction) return false;
        if (!isClaiming && selectedTask.claimed) {
          setActiveAction({
            label: drawerAction.label,
            value: action.value?.trim() || drawerAction.value,
          });
        }
        return true;
      }} />
      {activeAction && (
        <TaskActionDrawer
          title={title}
          actionLabel={activeAction.label}
          activities={instanceData?.activities ?? []}
          claimed={selectedTask.claimed && !isClaiming}
          unavailableReason={payloadType ? undefined : 'Workflow form is unavailable.'}
          onClose={() => setActiveAction(null)}
          onSubmit={async (comment, fileIds) => {
            if (!payloadType) throw new Error('Workflow form is unavailable.');
            await workflowRepository.completeTask({
              action: activeAction.value,
              payloadType,
              taskId: selectedTask.taskId,
              payloadData: {},
              comment,
              uploadedFiles: fileIds,
              fetchCurrentTask: false,
            });
          }}
        />
      )}
    </>
  );
}
