import type { ReactNode } from 'react';
import type { TaskAction } from '@/types/workflow';

interface TaskActionButtonsProps {
  actions: readonly TaskAction[];
  claimed: boolean;
  claimButton: ReactNode;
  renderAction: (action: TaskAction, isReject: boolean, index: number) => ReactNode;
}

export function TaskActionButtons({ actions, claimed, claimButton, renderAction }: TaskActionButtonsProps) {
  if (!claimed) return <>{claimButton}</>;

  const rejectButtons: ReactNode[] = [];
  const remainingButtons: ReactNode[] = [];
  const approveButtons: ReactNode[] = [];

  actions.forEach((action, index) => {
    const labels = [action.name, action.value];
    const isReject = labels.some((label) => /^reject(?:ed)?$/i.test(label?.trim()));
    const button = renderAction(action, isReject, index);

    if (isReject) {
      rejectButtons.push(button);
    } else if (labels.some((label) => /^approve(?:d)?$/i.test(label?.trim()))) {
      approveButtons.push(button);
    } else {
      remainingButtons.push(button);
    }
  });

  return <>{rejectButtons}{claimButton}{remainingButtons}{approveButtons}</>;
}
