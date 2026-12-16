import React from 'react';
import PurchaseRequisitionForm from './purchase-requisition';
import PurchaseRequisitionActions from './purchase-requisition/Actions';
import PurchaseOrderForm from './purchase-order';
import PurchaseOrderActions from './purchase-order/Action';
import PurchaseApprovalForm from './purchase-approval';
import ApprovalActions from './ApprovalActions';
import FmaNewStaffRequestForm from './fma-new-staff-request';
import FmaNewStaffRequestActions from './fma-new-staff-request/Actions';
import ItRequestDetailForm from './it-request/DetailForm';
import ItRequestForm from './it-request';
import ItRequestActions from './it-request/Actions';
import FmaNCMRequestForm from './fma-ncm-request';
import FmaNCMRequestActions from './fma-ncm-request/Actions';
import {
  fetchProcessFlowDetail,
  fetchPurchaseApprovalDetail,
  fetchPurchaseOrderDetail,
  fetchFmaNewStaffRequestDetail,
  fetchFmaNCMDetail,
  fetchItRequestDetail,
} from '@/services/api/workflow-api';

export interface TaskTypeConfig {
  Form?: React.ComponentType<{
    selectedTask: any;
    instanceData: any;
    detail: any;
  }>;
  Actions?: React.ComponentType<{
    selectedTask: any;
    instanceData: any;
    detail: any;
    isClaiming: boolean;
    handleClaimToggle: () => Promise<void>;
    onActionSuccess: () => void;
  }>;
  fetchDetail?: (processInstanceId: string) => Promise<any>;
}

export const taskRegistry: Record<string, TaskTypeConfig> = {
  PA: {
    Form: PurchaseApprovalForm,
    Actions: ApprovalActions,
    fetchDetail: fetchPurchaseApprovalDetail,
  },
  PO: {
    Form: PurchaseOrderForm,
    Actions: PurchaseOrderActions,
    fetchDetail: fetchPurchaseOrderDetail,
  },
  PR: {
    Form: PurchaseRequisitionForm,
    Actions: PurchaseRequisitionActions,
    fetchDetail: fetchProcessFlowDetail,
  },
  FNS: {
    Form: FmaNewStaffRequestForm,
    Actions: FmaNewStaffRequestActions,
    fetchDetail: fetchFmaNewStaffRequestDetail,
  },
  NCM: {
    Form: FmaNCMRequestForm,
    Actions: FmaNCMRequestActions,
    fetchDetail: fetchFmaNCMDetail,
  },
  ITR: {
    Form: ItRequestDetailForm,
    Actions: (props) => React.createElement(ApprovalActions, { ...props, isItRequest: true }),
    fetchDetail: fetchItRequestDetail,
  },
  IT: {
    Form: ItRequestForm,
    Actions: ItRequestActions,
    fetchDetail: fetchProcessFlowDetail,
  },
};
