import { useState, type ComponentProps } from 'react';
import { workflowRepository } from '@/repositories/workflow.repository';
import type { PurchaseOrderDetail, TaskInstanceData } from '@/types/workflow-detail';
import type { TaskAction, WorkflowTask } from '@/types/workflow';
import DefaultActions from '../DefaultActions';
import TaskActionDrawer from '../TaskActionDrawer';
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
  const [quantities, setQuantities] = useState<Record<number, string>>({});
  const reviewLines = showOrderItems ? (detail?.items ?? []).map((item) => {
    const value = quantities[item.id] ?? String(item.qty);
    const qty = Number(value);
    return { item, value, qty, valid: Number.isFinite(qty) && qty > 0 };
  }) : [];
  const hasIncrease = reviewLines.some((line) => line.valid && line.qty > line.item.qty);
  let unavailableReason: string | undefined;
  if (showOrderItems && (!detail || !processInstId)) {
    unavailableReason = 'Purchase order or workflow details are unavailable.';
  } else if (!payloadType) {
    unavailableReason = 'Workflow form is unavailable.';
  }

  return (
    <TaskActionDrawer
      title={task.taskName || `${isApproval ? 'Approve' : actionLabel} Purchase Order`}
      actionLabel={actionLabel}
      activities={activities}
      claimed={task.claimed}
      unavailableReason={unavailableReason}
      commentRequired={!showOrderItems || hasIncrease}
      commentError={hasIncrease ? 'Enter a comment explaining the quantity increase.'
        : isInform || isComplete ? 'Enter a comment before submitting.'
          : `Enter a comment to submit your ${actionLabel.toLowerCase()}.`}
      validate={() => reviewLines.some((line) => !line.valid) ? 'Enter a quantity greater than zero for each item.' : undefined}
      onReset={() => setQuantities({})}
      renderFields={showOrderItems ? (submitting, clearError) => detail && processInstId && (
        <PurchaseOrderApprovalDetails
          detail={detail}
          instanceData={instanceData}
          selectedTask={task}
          lines={reviewLines}
          disabled={submitting}
          onQuantityChange={(id, value) => {
            setQuantities((previous) => ({ ...previous, [id]: value }));
            clearError();
          }}
        />
      ) : undefined}
      onClose={onClose}
      onSubmit={async (comment, fileIds) => {
        if (showOrderItems && processInstId) {
          await workflowRepository.savePurchaseOrderReview({
            processInstId,
            taskId: task.taskId,
            actionName: action,
            comment,
            lines: reviewLines.map(({ item, qty }) => ({ id: item.id, qty })),
            removedLineIds: [],
            fileIds,
          });
          return;
        }
        if (!payloadType) throw new Error('Workflow form is unavailable.');
        await workflowRepository.completeTask({
          action,
          payloadType,
          taskId: task.taskId,
          payloadData: {},
          comment,
          uploadedFiles: fileIds,
          fetchCurrentTask: false,
        });
      }}
    />
  );
}
