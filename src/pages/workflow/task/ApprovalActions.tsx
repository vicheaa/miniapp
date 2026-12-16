import { useState, type ComponentProps } from 'react';
import { workflowRepository } from '@/repositories/workflow.repository';
import type { WorkflowTask } from '@/types/workflow';
import type { TaskInstanceData } from '@/types/workflow-detail';
import AssignTo from './it-request/AssignTo';
import DefaultActions from './DefaultActions';
import TaskActionDrawer from './TaskActionDrawer';

type ApprovalActionsProps = ComponentProps<typeof DefaultActions> & {
  selectedTask: WorkflowTask;
  instanceData: TaskInstanceData | null;
  isItRequest?: boolean;
};

const drawerActions = [
  { match: /^review(?:ed)?$/i, label: 'Review', value: 'Reviewed' },
  { match: /^approv(?:e|ed|al)$/i, label: 'Approval', value: 'Approved' },
  { match: /^propose(?:d)?$/i, label: 'Proposal', value: 'Proposed' },
];

export default function ApprovalActions(props: ApprovalActionsProps) {
  const { selectedTask, instanceData, isClaiming } = props;
  const [activeAction, setActiveAction] = useState<{ label: string; value: string; reassign?: boolean } | null>(null);
  const [assignTo, setAssignTo] = useState('');
  const reassign = activeAction?.reassign;
  const workflowTask = instanceData?.task;
  const payloadType = workflowTask?.payloadType?.trim() || workflowTask?.formKey?.trim()
    || selectedTask.payloadType?.trim() || selectedTask.formKey?.trim();
  const title = workflowTask?.taskName || selectedTask.taskName || (props.isItRequest ? 'IT Request' : 'Purchase Approval');

  return (
    <>
      <DefaultActions {...props} onTaskAction={(action) => {
        const names = [action.name, action.value];
        const isReassign = props.isItRequest && names.some(name => /^re[ -]?assign(?:ed)?(?: task)?$/i.test(name?.trim()));
        const drawerAction = drawerActions.find(({ match }) => names.some(name => match.test(name?.trim())));
        if (!drawerAction && !isReassign && !(props.isItRequest && action.value?.trim())) return false;
        if (!isClaiming && selectedTask.claimed) {
          setAssignTo('');
          setActiveAction({
            label: isReassign ? 'Reassignment' : drawerAction?.label || action.name,
            value: action.value?.trim() || drawerAction?.value || action.name,
            reassign: isReassign,
          });
        }
        return true;
      }} />
      {activeAction && (
        <TaskActionDrawer
          title={reassign ? 'Reassign Task' : title}
          actionLabel={activeAction.label}
          activities={reassign ? undefined : instanceData?.activities ?? []}
          commentLabel={reassign ? 'Remarks' : undefined}
          commentError={reassign ? 'Enter remarks before submitting.' : undefined}
          validate={() => reassign && !assignTo ? 'Select an assignee.' : undefined}
          onReset={() => setAssignTo('')}
          renderFields={reassign ? (submitting, clearError) => (
            <AssignTo value={assignTo} disabled={submitting} onChange={id => {
              setAssignTo(id);
              clearError();
            }} />
          ) : undefined}
          claimed={selectedTask.claimed && !isClaiming}
          unavailableReason={payloadType ? undefined : 'Workflow form is unavailable.'}
          onClose={() => setActiveAction(null)}
          onSubmit={async (comment, fileIds) => {
            if (!payloadType) throw new Error('Workflow form is unavailable.');
            await workflowRepository.completeTask({
              action: activeAction.value,
              payloadType,
              taskId: selectedTask.taskId,
              payloadData: reassign ? { assignTo } : {},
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
