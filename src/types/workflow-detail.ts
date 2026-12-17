export interface TaskInstanceData {
  requestor: {
    id: string;
    email: string;
    name: string;
    employee: {
      buId: number;
      hod: string;
      jobTitle: string;
      empNo: string;
      firstName: string;
      lastName: string;
      id: number;
      subDepartment: string | null;
      department: string;
      internalName: string;
      reportTo: string;
      buName: string;
    };
  };
  processInstance: {
    procInstId: string;
    procDefId: string;
    procDefKey: string;
    businessKey: string;
    startUserId: string;
    startUser: string;
    startTime: string;
    endTime: string | null;
    procName: string;
    state: string;
    tenant: string;
    currTaskKey: string | null;
    currTaskName: string | null;
    completed: boolean;
  };
  task: {
    instanceId?: string;
    taskId: string;
    taskDefKey: string;
    taskName: string;
    assignee: string;
    created: string;
    ended: string | null;
    due: string | null;
    followUp: string | null;
    description: string | null;
    owner: string | null;
    parentTaskId: string | null;
    formKey: string;
    payloadType?: string;
    actions: { name: string; value: string }[];
    claimed: boolean;
    completed: boolean;
    subTask: boolean;
    workflowStatus?: any;
    assigneeInfo: {
      id: string;
      email: string;
      name: string;
      employee: {
        buId: number;
        hod: string;
        jobTitle: string;
        empNo: string;
        firstName: string;
        lastName: string;
        id: number;
        subDepartment: string | null;
        department: string;
        internalName: string;
        reportTo: string;
        buName: string;
      };
    };
  };
  activities: {
    id: string;
    taskName: string;
    action: string;
    actionBy: string;
    actionDate: string;
    comment: string | null;
  }[];
  attachmentFiles: {
    fileId: string;
    activity: string;
  }[];
}

export interface BasicContactInfo {
  id: number;
  empNo: string;
  mail: string;
  internalName: string;
  firstName: string;
  lastName: string;
  contacts: any[];
  profileImageId: string | null;
}

export interface FileMetadata {
  id: string;
  title: string | null;
  description: string | null;
  fileName: string;
  fileType: string;
  uri: string;
  createdDate: string;
  createdBy: string;
}

export interface RequisitionItem {
  id: number;
  itemId: number;
  itemCode: string;
  itemName: string;
  description: string;
  budgetCode: string;
  qty: number;
  unitPrice: number;
  amount: number;
  uom: string;
  remarks: string | null;
  seqNo: number;
  orderedQty: number;
  purchasedQty: number;
  quotations: any;
}

export interface ProcessFlowDetail {
  id: number;
  acquisitionDate: string;
  budgetCodeRequired: boolean;
  buId: number;
  buName: string;
  deptId: number;
  formNo: string;
  service: boolean;
  reason: string;
  remarks: string | null;
  processStatus: string;
  sapStatus: string | null;
  sapDocNo: string | null;
  postedDate: string | null;
  createdDate: string;
  createdBy: string;
  totalAmount: number;
  items: RequisitionItem[];
  services: any[];
  fileIds: any[];
}

interface PurchaseApprovalQuotation {
  id: number;
  quotationId: number;
  quotationNo: string;
  priceOffer: number;
  vendorId: number;
  vendorCode: string | null;
  vendorName: string;
  selected: boolean;
  price: number;
  integratedStatus: string | null;
  quotationItemId: number;
  buId: number | null;
}

interface PurchaseApprovalItem {
  id: number;
  seq: number;
  baseItemId: number;
  baseType: string;
  itemId: number;
  itemCode: string;
  itemName: string;
  description: string;
  qty: number;
  targetPrice: number;
  uomId: number;
  uomName: string;
  previousPrice: number;
  previousPriceCurr: string;
  savingType: string;
  buId: number;
  items: PurchaseApprovalQuotation[];
}

interface PurchaseApprovalOtherCost {
  id: number;
  providerName: string;
  type: string;
  seq: number;
  items: {
    id: number;
    priceOffer: number;
    vendorId: number;
    amount: number | null;
    selected: boolean;
    text: string | null;
  }[];
}

export interface PurchaseApprovalDetail {
  id: number;
  formNo: string;
  justifications: string | null;
  isService: boolean;
  status: string | null;
  workflowStatus: string;
  createdBy: string;
  createdDate: string;
  lastModifiedBy: string | null;
  lastModifiedDate: string | null;
  items: PurchaseApprovalItem[];
  otherCosts: PurchaseApprovalOtherCost[];
  attachedFiles: unknown[];
  quotations: PurchaseApprovalQuotation[];
  acceptedBy: unknown;
  acceptedFunction: unknown;
  proUnitManager: unknown;
  proUnitManagerName: string | null;
}

export interface PurchaseOrderQuote {
  quotationNo: string;
  vendorId?: number | null;
  vendorName: string;
  priceOffer: number;
  price: number;
  selected: boolean;
}

export interface PurchaseOrderRelatedItem {
  id: number;
  itemCode: string;
  itemName: string;
  itemDescription: string | null;
  qty: number;
  uom: string;
  price: number;
  orderedQty: number | null;
  purchasedQty: number | null;
  availableQty: number | null;
  discount: number | null;
  quotes: PurchaseOrderQuote[] | null;
  previousPrice: number | null;
  savingType: string | null;
}

export interface PurchaseOrderRelatedDocument {
  id: number;
  type: string;
  code: string;
  instanceId?: string | null;
  description: string | null;
  requester: string | null;
  date: string | null;
  sapDocNo: string | null;
  vendorName: string | null;
  validUntil: string | null;
  items: PurchaseOrderRelatedItem[] | null;
}

export interface PurchaseOrderLinkedItem {
  id: number;
  type: string;
  code: string;
  integratedCode: string | null;
  itemCode: string;
  itemName: string;
  description: string | null;
  uomName: string;
  discount: number | null;
  qty: number;
  price: number;
  amount: number;
  amountAfterDiscount: number;
}

export interface PurchaseOrderItem {
  id: number;
  seq: number;
  itemCode: string;
  itemName: string;
  description: string | null;
  uomName: string;
  qty: number;
  price: number;
  amount: number;
  discountPercentage: number | null;
  discountAmount: number | null;
  amountAfterDiscount: number;
  remarks: string | null;
  sourcePrice: number | null;
  sourceReference: string | null;
  priceConfirmedBy: string | null;
  priceConfirmedDate: string | null;
  overQty: number | null;
  overReason: string | null;
  linkedItems: PurchaseOrderLinkedItem[] | null;
  relatedObjects: PurchaseOrderRelatedDocument[] | null;
}

export interface PurchaseOrderDetail {
  id: number;
  formNo: string;
  vendorCode: string | null;
  vendorName: string | null;
  vendorMinorCode: string | null;
  contactPerson: string | null;
  phone1: string | null;
  phone2: string | null;
  mailAddress: string | null;
  address: string | null;
  billToAddressName: string | null;
  billToAddress: string | null;
  payToCode: string | null;
  shipToAddressName: string | null;
  shipToAddress: string | null;
  paymentTerm: string | null;
  deliveredDate: string | null;
  isService: boolean;
  totalAmount: number;
  discountPercentage: number | null;
  discountAmount: number | null;
  tax: number | null;
  taxAmount: number | null;
  paymentDue: number;
  ownerFunction: string | null;
  buId: number | null;
  buName?: string | null;
  proUnitManager: string | null;
  proUnitManagerName: string | null;
  remarks: string | null;
  requestedBy: string | null;
  createdBy: string | null;
  workflowStatus: string | null;
  integratedStatus: string | null;
  sapDocEntry: number | null;
  sapDocNo: string | null;
  postedDate: string | null;
  lastAction: string | null;
  lastActionBy: string | null;
  lastActionDate: string | null;
  voidReason: string | null;
  errorMessage: string | null;
  items: PurchaseOrderItem[] | null;
}

export interface PurchaseOrderReviewPayload {
  processInstId: string;
  taskId: string;
  actionName: 'Approved' | 'Consented';
  comment: string;
  lines: { id: number; qty: number }[];
  removedLineIds: number[];
  fileIds: string[];
}

export interface BudgetCode {
  id: number;
  code: string;
  name: string;
  active: string;
  deptId: number;
  buId: number | null;
}

export interface FnsRequestItem {
  id: number;
  itemId: number;
  itemName: string;
  itemType: string | null;
  qty: number;
  checked: boolean;
  category: string;
  remarks: string | null;
}

export interface FnsRequestDetail {
  id: number;
  processInstId: string;
  formNo: string;
  requestedDate: string;
  requestedBy: string;
  requesterBuId: number;
  status: string;
  empNo: string;
  empName: string;
  gender: string;
  empLocalName: string;
  jobTitle: string;
  bu: string;
  department: string;
  workplace: string;
  startingDate: string;
  items: FnsRequestItem[];
  phoneNo: string | null;
  email: string | null;
  carModal: string | null;
  carColor: string | null;
  year: string | null;
  plateNumber: string | null;
}

export interface NCMRequestItem {
  id: number;
  itemId: number;
  itemCode: string;
  itemName: string;
  description: string | null;
  qty: number;
  uom: string;
  budgetCode: string;
  remarks: string | null;
  stockRemarks: string | null;
  seqNo: number;
}

export interface NCMRequestDetail {
  id: number;
  groupId: number;
  groupName: string;
  warehouseFrom: string;
  delivery: string | null;
  deptId: number;
  formNo: string;
  reason: string;
  processStatus: string;
  postedDate: string | null;
  requestedDate: string;
  requestedBy: string;
  createdDate: string;
  createdBy: string;
  items: NCMRequestItem[];
  fileIds: string[];
}

export interface ItRequestDetail {
  id: number;
  reason: string | null;
  requestTypeId: number;
  footageDate?: string | null;
  completedBy: string | null;
  completedDate: string | null;
  items: {
    id: number;
    category: string;
    itemName: string;
    requestedDate?: string | null;
    requestedDateTo?: string | null;
    remarks: string | null;
  }[];
}
