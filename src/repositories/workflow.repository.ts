import {
  fetchBudgetCodesByDept,
  fetchProcessFlowDetail,
  uploadFiles,
  savePurchaseOrderReview,
  completeTask,
  fetchAvailableUsers,
} from '@/services/api/workflow-api';
import { IWorkflowRepository } from './workflow-repository.interface';

export const workflowRepository: IWorkflowRepository = {
  fetchBudgetCodes: fetchBudgetCodesByDept,
  fetchProcessFlowDetail,
  uploadFiles,
  savePurchaseOrderReview,
  completeTask,
  fetchAvailableUsers,
};
