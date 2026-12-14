import { useId, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, Copy, Square, SquareCheck, TriangleAlert } from 'lucide-react';
import { taskDetailStyles } from '@/components/workflow/task-detail-styles';
import BpmnDiagramModal from '@/components/workflow/BpmnDiagramModal';
import { useTranslation } from '@/hooks/useTranslation';
import { cn } from '@/lib/utils';
import type {
  PurchaseOrderDetail,
  PurchaseOrderItem,
  PurchaseOrderQuote,
  PurchaseOrderRelatedDocument,
  PurchaseOrderRelatedItem,
  TaskInstanceData,
} from '@/types/workflow-detail';
import type { WorkflowTask } from '@/types/workflow';
import { formatCurrency, formatDateTimeCompact, formatStatusText } from '@/utils/format';

interface PurchaseOrderFormProps {
  detail: PurchaseOrderDetail;
  instanceData: TaskInstanceData | null;
  selectedTask: WorkflowTask;
}

type Field = [label: string, value: ReactNode, fullWidth?: boolean];
type InlineField = [label: string, value: ReactNode, emphasized?: boolean];

const dateFormatter = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'Asia/Phnom_Penh',
});
const cardClass = `${taskDetailStyles.card} px-4 py-3`;
const listHeadingClass = 'px-1 text-lg font-semibold text-gray-900';
const itemDiscountFormatter = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });

function formatOrderDate(value?: string | null, includeTime = false) {
  if (!value) return null;
  if (includeTime) return formatDateTimeCompact(value, 'Asia/Phnom_Penh');
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return dateFormatter.format(date);
}

function money(value?: number | null) {
  return value == null ? null : `$${formatCurrency(value)}`;
}

function percentage(value?: number | null) {
  return value == null ? null : `${formatCurrency(value)}%`;
}

function moneyWithRate(amount?: number | null, rate?: number | null) {
  const formattedRate = percentage(rate);
  return [money(amount), formattedRate && `(${formattedRate})`].filter(Boolean).join(' ');
}

function deduction(amount?: number | null) {
  return amount == null ? null : `${amount === 0 ? '' : '−'}${money(Math.abs(amount))}`;
}

function Fields({ fields, singleColumn = false }: { fields: Field[]; singleColumn?: boolean }) {
  return (
    <dl className={`grid gap-x-3 gap-y-3 ${singleColumn ? 'grid-cols-1' : 'grid-cols-2'}`}>
      {fields.map(([label, value, fullWidth]) => (
        <div key={label} className={`min-w-0 ${fullWidth ? 'col-span-full' : ''}`}>
          <dt className={`break-words ${taskDetailStyles.label}`}>{label}</dt>
          <dd className={`whitespace-pre-wrap break-words ${taskDetailStyles.value}`}>
            {value == null || value === '' ? '–' : value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

function InlineFields({ fields }: { fields: InlineField[] }) {
  return (
    <dl>
      {fields.map(([label, value, emphasized]) => (
        <div key={label} className="grid grid-cols-[minmax(0,5fr)_minmax(0,6fr)] items-baseline gap-x-3 py-1 first:pt-0 last:pb-0">
          <dt className={cn('break-words', taskDetailStyles.label, emphasized && 'font-semibold')}>{label}</dt>
          <dd className={cn('whitespace-pre-wrap break-words text-right tabular-nums', taskDetailStyles.value, emphasized && 'font-bold')}>
            {value == null || value === '' ? '–' : value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

function OrderSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className={cardClass}>
      <h2 className={taskDetailStyles.heading}>{title}</h2>
      <div className={`${taskDetailStyles.divider} mt-3 pt-1`}>{children}</div>
    </section>
  );
}

function Disclosure({ title, children }: { title: ReactNode; children: ReactNode }) {
  return (
    <details className={`${taskDetailStyles.card} [&[open]>summary>svg]:rotate-180`}>
      <summary className={`flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 px-3 py-2 ${taskDetailStyles.heading} [&::-webkit-details-marker]:hidden`}>
        <span className="min-w-0 break-words">{title}</span>
        <ChevronDown size={16} aria-hidden="true" className="shrink-0 text-gray-400" />
      </summary>
      <div className={`${taskDetailStyles.divider} space-y-3 p-2.5`}>{children}</div>
    </details>
  );
}

const documentStages: Record<string, { title: string; order: number; priceLabel: string }> = {
  PR: { title: 'Requisition', order: 0, priceLabel: 'Estimated' },
  PQ: { title: 'Quotation', order: 1, priceLabel: 'Quoted' },
  QC: { title: 'Purchase approval', order: 2, priceLabel: 'Approved' },
  PA: { title: 'Purchase approval', order: 2, priceLabel: 'Approved' },
};

function DocumentMetric({ label, value, positive = false }: { label: string; value: ReactNode; positive?: boolean }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
      <span className="text-sm text-gray-600">{label}</span>
      <span className={`min-w-0 break-words text-sm font-semibold tabular-nums ${positive ? 'text-green-800' : 'text-gray-900'}`}>{value}</span>
    </div>
  );
}

function costReduction(item?: PurchaseOrderRelatedItem) {
  return item?.savingType === 'COST_REDUCTION' && item.previousPrice != null && item.previousPrice > item.price
    ? item.previousPrice - item.price
    : null;
}

function lowestQuoteComparison(item?: PurchaseOrderRelatedItem) {
  const selected = item?.quotes?.find((quote) => quote.selected && quote.price === item.price);
  if (!selected) return [];
  const byVendor = new Map<string | number, PurchaseOrderQuote>();
  for (const quote of item?.quotes ?? []) {
    const vendor = quote.vendorId ?? quote.vendorName?.trim().toLowerCase();
    if (vendor == null || vendor === '' || quote.priceOffer !== selected.priceOffer || !Number.isFinite(quote.price)) continue;
    if (quote.price < selected.price) return [];
    const existing = byVendor.get(vendor);
    if (!existing || quote.price < existing.price) byVendor.set(vendor, quote);
  }
  return [...byVendor.values()].sort((a, b) => a.price - b.price);
}

const flowCardClass = 'min-w-0 space-y-1 rounded-lg border bg-white px-3 py-2';
const flowStageClass = 'text-[11px] font-semibold uppercase text-gray-500';

function RelatedDocument({ document, itemCode, onViewFlow }: {
  document: PurchaseOrderRelatedDocument;
  itemCode: string;
  onViewFlow: (instanceId: string) => void;
}) {
  const [expandedPanel, setExpandedPanel] = useState<'details' | 'vendors' | null>(null);
  const [copyStatus, setCopyStatus] = useState('');
  const detailsId = useId();
  const comparisonId = useId();
  const stage = documentStages[document.type];
  const line = document.items?.find((item) => item.itemCode === itemCode);
  const saving = stage?.order === 2 ? costReduction(line) : null;
  const comparison = stage?.order === 2 ? lowestQuoteComparison(line) : [];
  const instanceId = document.instanceId;
  const sapNo = document.sapDocNo;
  const date = formatOrderDate(document.date);
  const validUntil = formatOrderDate(document.validUntil);
  const hasDetails = Boolean(document.description || document.items?.length || document.requester
    || document.vendorName || sapNo || date || validUntil);
  const purchaseProgress = document.type === 'PR' && line && line.qty > 0 && line.purchasedQty != null
    ? Math.max(0, Math.min(100, line.purchasedQty / line.qty * 100))
    : null;
  const quantityBreakdown = purchaseProgress != null && line && line.purchasedQty != null
    && line.orderedQty != null && line.availableQty != null
    && line.purchasedQty >= 0 && line.orderedQty >= 0 && line.availableQty >= 0
    && line.purchasedQty + line.orderedQty + line.availableQty === line.qty
    ? { purchased: line.purchasedQty, ordered: line.orderedQty, open: line.availableQty }
    : null;

  const copySapNumber = async () => {
    if (!sapNo) return;
    try {
      await navigator.clipboard.writeText(sapNo);
      setCopyStatus('Copied');
    } catch {
      setCopyStatus('Unable to copy');
    }
  };

  const flowButton = instanceId && (
    <button type="button" onClick={() => onViewFlow(instanceId)}
      aria-label={`View flow for ${document.code}`}
      className="min-h-8 shrink-0 rounded-md px-1 text-xs font-medium text-blue-700 active:bg-blue-50">
      Flow
    </button>
  );

  const documentFields: Field[] = [
    ['Requested By', document.requester],
    ['Vendor', document.type === 'PQ' ? null : document.vendorName],
    [document.type === 'PQ' ? 'Issued' : 'Date', date],
    ['Valid Until', validUntil],
  ];
  const availableDocumentFields = documentFields.filter(([, value]) => value != null);

  return (
    <div className={`${flowCardClass} border-gray-100`}>
      <div className="flex min-w-0 items-center justify-between gap-2">
        <div className="min-w-0">
          <p className={flowStageClass}>{stage?.title ?? document.type}</p>
          <h5 className="min-w-0 break-words text-sm font-semibold text-blue-700">
            {hasDetails ? (
              <button type="button" aria-expanded={expandedPanel === 'details'} aria-controls={detailsId}
                onClick={() => setExpandedPanel((panel) => panel === 'details' ? null : 'details')}
                className="inline-flex items-center gap-1 py-1 text-left">
                <span className="min-w-0 break-words">{document.code}</span>
                <ChevronDown size={13} className="shrink-0" aria-hidden="true" />
              </button>
            ) : document.code}
          </h5>
        </div>
        {line?.price != null && (
          <div className="min-w-0 shrink-0 text-right">
            <span className="block text-[11px] text-gray-500">{stage?.priceLabel ?? 'Unit price'}</span>
            <span className={`tabular-nums ${taskDetailStyles.value}`}>{money(line.price)}</span>
          </div>
        )}
      </div>
      {document.type === 'PQ' && document.vendorName && (
        <p className="break-words text-xs text-gray-600">{document.vendorName}</p>
      )}
      {document.type === 'PR' && line && (
        <>
          <div className="flex items-center justify-between gap-2">
            <p className="min-w-0 break-words text-xs text-gray-600">Requested {line.qty} {line.uom}</p>
            {/* {flowButton} */}
          </div>
          {purchaseProgress != null && (
            <div>
              <div aria-hidden="true" className="flex h-1 overflow-hidden rounded-full bg-gray-100">
                <div className="bg-green-600" style={{ width: `${purchaseProgress}%` }} />
                {quantityBreakdown && (
                  <div className="bg-blue-600" style={{ width: `${quantityBreakdown.ordered / line.qty * 100}%` }} />
                )}
              </div>
              <p className="mt-1 text-[11px] text-gray-600">
                {purchaseProgress === 100 ? `All ${line.qty} purchased` : quantityBreakdown
                  ? `${quantityBreakdown.purchased} purchased · ${quantityBreakdown.ordered} awaiting approval · ${quantityBreakdown.open} open`
                  : `${line.purchasedQty} of ${line.qty} purchased`}
              </p>
            </div>
          )}
        </>
      )}
      {(comparison.length > 1 || (instanceId && !(document.type === 'PR' && line))) && (
        <div className="flex flex-wrap items-center justify-end gap-x-3">
          {comparison.length > 1 && (
            <button type="button" aria-controls={comparisonId} aria-expanded={expandedPanel === 'vendors'}
              onClick={() => setExpandedPanel((panel) => panel === 'vendors' ? null : 'vendors')}
              className="mr-auto flex min-h-8 items-center gap-1 text-left text-xs text-gray-800 underline">
              <Check size={13} aria-hidden="true" /> Lowest of {comparison.length} vendors
            </button>
          )}
          {!(document.type === 'PR' && line) && flowButton}
        </div>
      )}
      {comparison.length > 1 && (
          <div id={comparisonId} hidden={expandedPanel !== 'vendors'} className="space-y-1.5 break-words border-t border-gray-100 pt-2">
            {comparison.map((quote) => (
              <DocumentMetric key={quote.vendorId ?? quote.vendorName} label={quote.vendorName || quote.quotationNo} value={money(quote.price)} />
            ))}
          </div>
      )}
      {hasDetails && (
        <div id={detailsId} hidden={expandedPanel !== 'details'} className="space-y-2 border-t border-gray-100 pt-2">
          {availableDocumentFields.length > 0 && <Fields fields={availableDocumentFields} />}
          {sapNo && (
            <div className="flex flex-wrap items-center gap-1.5 break-words text-xs text-gray-600">
              <span className="select-text">SAP {sapNo}</span>
              <button type="button" aria-label="Copy SAP number" onClick={() => void copySapNumber()}
                className="grid h-8 w-8 place-items-center rounded text-blue-700 active:bg-blue-50">
                <Copy size={12} aria-hidden="true" />
              </button>
              <span role="status">{copyStatus}</span>
            </div>
          )}
          {saving != null && <DocumentMetric label="Cost saving / unit" value={money(saving)} positive />}
          {document.description && <p className="whitespace-pre-wrap break-words text-sm text-gray-700">{document.description}</p>}
          {document.items?.map((item) => {
            const itemFields: Field[] = [
              ['Quantity', item.qty],
              ['Unit of Measure', item.uom],
              ['Price', money(item.price)],
              ['Discount', item.discount],
              ['Ordered Quantity', item.orderedQty],
              ['Purchased Quantity', item.purchasedQty],
              ['Available Quantity', item.availableQty],
              ['Previous Price', money(item.previousPrice)],
              ['Saving Type', formatStatusText(item.savingType), true],
              ['Description', item.itemDescription, true],
            ];

            return (
              <div key={item.id} className={`${taskDetailStyles.card} space-y-3 p-2.5`}>
                <p className={`break-words ${taskDetailStyles.heading}`}>{item.itemName}</p>
                <Fields fields={[
                  ['Item Code', item.itemCode, true],
                  ...itemFields.filter(([, value]) => value != null && value !== ''),
                ]} />
                {!!item.quotes?.length && (
                  <Disclosure title={`Quotations (${item.quotes.length})`}>
                    {item.quotes.map((quote, index) => (
                      <div key={`${quote.quotationNo}-${index}`} className={`${taskDetailStyles.card} p-2.5`}>
                        <Fields fields={[
                          ['Quotation No.', quote.quotationNo, true],
                          ['Vendor', quote.vendorName, true],
                          ['Price', money(quote.price)],
                          ['Price Offer', quote.priceOffer],
                          ['Selected', quote.selected ? 'Yes' : 'No'],
                        ]} />
                      </div>
                    ))}
                  </Disclosure>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function DocumentFlow({ item }: { item: PurchaseOrderItem }) {
  const [flowInstanceId, setFlowInstanceId] = useState<string | null>(null);
  const documents = [...(item.relatedObjects ?? [])].sort((left, right) =>
    (documentStages[left.type]?.order ?? 3) - (documentStages[right.type]?.order ?? 3));
  const approvedDocument = documents.find((document) =>
    documentStages[document.type]?.order === 2 && document.code === item.sourceReference);
  const approvedItem = approvedDocument?.items?.find((entry) => entry.itemCode === item.itemCode);
  const saving = costReduction(approvedItem);
  const samePrice = approvedItem?.price != null && approvedItem.price === item.price;
  const requisitions = documents.filter((document) => document.type === 'PR');
  const quotations = documents.filter((document) => document.type === 'PQ');
  const requisition = requisitions.length === 1
    ? requisitions[0].items?.find((entry) => entry.itemCode === item.itemCode)
    : undefined;
  const quotation = quotations.length === 1
    ? quotations[0].items?.find((entry) => entry.itemCode === item.itemCode)
    : undefined;
  const priceChange = requisition && quotation && requisition.price > 0 && quotation.price != null
    && requisition.uom && requisition.uom.trim().toLowerCase() === quotation.uom?.trim().toLowerCase()
    ? (quotation.price - requisition.price) / requisition.price * 100
    : 0;
  const warning = item.overQty != null && item.overQty > 0;
  const approvedQuantity = approvedItem?.uom && approvedItem.uom.trim().toLowerCase() === item.uomName?.trim().toLowerCase()
    && item.qty < approvedItem.qty ? approvedItem.qty : null;
  const markerClass = 'absolute -left-[27px] top-2 grid size-5 place-items-center rounded-full text-white';

  return (
    <section className="space-y-2">
      <h4 className="text-base font-bold text-gray-900">Document Flow</h4>
      {(samePrice || saving != null) && (
        <div className="space-y-1.5 break-words text-xs font-medium text-green-800">
          {samePrice && <p className="rounded-lg bg-green-50 px-2.5 py-1.5">✓ Same as the approved price</p>}
          {saving != null && <p className="rounded-lg bg-green-50 px-2.5 py-1.5">✓ Cost saving {money(saving)} / unit · Cost Reduction</p>}
        </div>
      )}
      <ol className="ml-2.5 space-y-2 border-l border-gray-300 pl-4">
        {documents.map((document) => (
          <li key={`${document.type}-${document.id}`}>
            {document.type === 'PQ' && priceChange !== 0 && (
              <p className={`mb-2 text-xs font-semibold ${priceChange < 0 ? 'text-green-800' : 'text-amber-800'}`}>
                {priceChange < 0 ? '↓' : '↑'} {Number(Math.abs(priceChange).toFixed(1))}% {priceChange < 0 ? 'below' : 'above'} PR estimate
              </p>
            )}
            <div className="relative">
              <span className={`${markerClass} bg-green-700`} aria-hidden="true"><Check size={15} /></span>
              <RelatedDocument document={document} itemCode={item.itemCode} onViewFlow={setFlowInstanceId} />
            </div>
          </li>
        ))}
        <li>
          <div className={`${flowCardClass} relative ${warning ? 'border-amber-400' : 'border-gray-100'}`}>
            <span className={`${markerClass} ${warning ? 'bg-amber-700' : 'bg-green-700'}`} aria-hidden="true">
              {warning ? '!' : <Check size={15} />}
            </span>
            <h5 className={flowStageClass}>This PO</h5>
            {item.price != null && <DocumentMetric label="On this PO" value={money(item.price)} />}
            {item.qty != null && <DocumentMetric label="Qty" value={`${item.qty} ${item.uomName ?? ''}`.trim()} />}
            {!warning && approvedQuantity != null && (
              <p className="break-words text-xs text-gray-600">Part of the {approvedQuantity} {item.uomName} approved</p>
            )}
            {warning && (
              <p className="flex items-start gap-1.5 rounded-md bg-amber-100/70 px-2.5 py-1.5 text-sm font-semibold text-amber-800">
                <TriangleAlert className="mt-0.5 shrink-0" size={14} aria-hidden="true" />
                <span className="min-w-0 break-words">Over by {item.overQty} {item.uomName}</span>
              </p>
            )}
          </div>
        </li>
      </ol>
      {flowInstanceId && createPortal(
        <BpmnDiagramModal open procInstId={flowInstanceId} onClose={() => setFlowInstanceId(null)} />,
        window.document.body,
      )}
    </section>
  );
}

function OrderItem({ item }: { item: PurchaseOrderItem }) {
  const { t } = useTranslation();
  const [isExpanded, setIsExpanded] = useState(false);
  const detailsId = useId();
  const hasDocumentFlow = Boolean(item.relatedObjects?.length);
  const priceConfirmed = Boolean(item.priceConfirmedBy || item.priceConfirmedDate);
  const quantity = item.uomName ? `${item.qty ?? '–'} ${item.uomName}` : item.qty ?? '–';
  const discount = item.discountPercentage != null && item.discountPercentage > 0
    ? t('workflow.po.discount_off').replace('{discount}', itemDiscountFormatter.format(item.discountPercentage))
    : null;
  const itemNotes = [
    [t('workflow.description'), item.description],
    [t('workflow.remarks'), item.remarks],
  ];

  return (
    <article className={`${cardClass} space-y-2.5`}>
      <div className="flex items-start gap-2">
        <div className={`min-w-0 flex-1 break-words ${taskDetailStyles.value}`}>
          <h3 className="font-bold leading-tight">{item.itemName}</h3>
          <p className={`mt-0.5 font-normal ${taskDetailStyles.label}`}>{item.itemCode || '–'}</p>
          <p className="mt-0.5 flex flex-wrap items-baseline gap-x-1.5 gap-y-1 tabular-nums">
            <span>{quantity} × {money(item.price) ?? '–'}</span>
            {priceConfirmed && (
              <span className="rounded bg-amber-100/70 px-1.5 py-0.5 text-xs font-medium text-amber-800">Confirmed</span>
            )}
            {discount && <span> · {discount}</span>}
          </p>
        </div>
        <div className="min-w-0 max-w-[40%] break-words text-right">
          <p className={cn(taskDetailStyles.value, 'font-bold leading-tight tabular-nums')}>{money(item.amountAfterDiscount) ?? '–'}</p>
          <p className={`mt-0.5 ${taskDetailStyles.label}`}>{t('workflow.po.after_discount')}</p>
        </div>
        {hasDocumentFlow && (
          <button
            type="button"
            aria-label={`${isExpanded ? 'Hide' : 'Show'} document flow for ${item.itemName}`}
            aria-expanded={isExpanded}
            aria-controls={detailsId}
            onClick={() => setIsExpanded((expanded) => !expanded)}
            className={`relative mt-0.5 shrink-0 p-0 hover:text-blue-700 after:absolute after:right-0 after:top-1/2 after:size-11 after:-translate-y-1/2 after:content-[''] ${isExpanded ? 'text-blue-700' : 'text-gray-900'}`}
          >
            <ChevronDown size={16} aria-hidden="true" className={isExpanded ? 'rotate-180' : ''} />
          </button>
        )}
      </div>

      <dl className="space-y-1">
        {itemNotes.map(([label, value]) => (
          <div key={label} className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] items-baseline gap-x-3">
            <dt className={`break-words ${taskDetailStyles.label}`}>{label}</dt>
            <dd className={`whitespace-pre-wrap break-words text-right ${taskDetailStyles.value}`}>{value || '–'}</dd>
          </div>
        ))}
      </dl>

      {hasDocumentFlow && (
        <div id={detailsId} hidden={!isExpanded}>
          {isExpanded && (
            <div className="rounded-lg bg-blue-50/60 p-3">
              <DocumentFlow item={item} />
            </div>
          )}
        </div>
      )}
    </article>
  );
}

function purchaseOrderCompany(detail: PurchaseOrderDetail, instanceData: TaskInstanceData | null, selectedTask: WorkflowTask) {
  const employees = [
    instanceData?.requestor?.employee,
    instanceData?.task?.assigneeInfo?.employee,
    selectedTask.assigneeInfo?.employee,
    ...(selectedTask.assigneeInfo?.employeeList ?? []),
  ];
  return detail.buName
    || employees.find((employee) => employee?.buId === detail.buId && employee?.buName)?.buName
    || (detail.buId == null ? null : `BU #${detail.buId}`);
}

export default function PurchaseOrderForm({ detail, instanceData, selectedTask }: PurchaseOrderFormProps) {
  const { t } = useTranslation();
  const company = purchaseOrderCompany(detail, instanceData, selectedTask);
  const items = detail.items ?? [];
  const generalFields: Field[] = [
    ['Vendor', detail.vendorName],
    ['Vendor Code', detail.vendorCode],
    ['Contact Person', detail.contactPerson],
    ['Phone 1', detail.phone1],
    ['E-Mail', detail.mailAddress],
    ['Address', detail.address],
    ['Payment Term', detail.paymentTerm],
    ['Delivered Date', formatOrderDate(detail.deliveredDate)],
    ['Service', detail.isService == null ? null : (
      <span className="inline-flex align-middle">
        <span className="sr-only">{detail.isService ? 'Yes' : 'No'}</span>
        {detail.isService
          ? <SquareCheck size={19} className="text-blue-700" aria-hidden="true" />
          : <Square size={19} className="text-gray-400" aria-hidden="true" />}
      </span>
    )],
    ...(detail.phone2 ? [['Phone 2', detail.phone2] as Field] : []),
    ...(detail.vendorMinorCode ? [['Minor Vendor Code', detail.vendorMinorCode] as Field] : []),
  ];
  const subtotal = items.length > 0 && items.every((item) => Number.isFinite(item.amount))
    ? items.reduce((sum, item) => sum + item.amount, 0)
    : detail.totalAmount;
  const lineDiscounts = items.map((item) => item.discountAmount ?? (
    Number.isFinite(item.amount) && Number.isFinite(item.amountAfterDiscount)
      ? Math.max(0, item.amount - item.amountAfterDiscount)
      : null
  ));
  const itemDiscount = lineDiscounts.length > 0 && lineDiscounts.every((amount) => amount != null)
    ? lineDiscounts.reduce((sum, amount) => sum + Math.abs(amount), 0)
    : null;
  const orderDiscount = detail.discountAmount ? deduction(detail.discountAmount) : null;
  const orderDiscountRate = detail.discountPercentage ? percentage(detail.discountPercentage) : null;
  const totalFields: InlineField[] = [
    [t('workflow.subtotal'), money(subtotal)],
    ['Item discounts', deduction(itemDiscount)],
  ];
  if (orderDiscount || orderDiscountRate) totalFields.push(['Order discount', orderDiscount ?? orderDiscountRate]);
  totalFields.push(
    ['Tax', money(detail.taxAmount) ?? percentage(detail.tax)],
    ['Payment Due', money(detail.paymentDue), true],
  );
  const recordFields: Field[] = [
    ['Requested By', detail.requestedBy],
    [t('workflow.created_by'), detail.createdBy],
    ['Integration Status', formatStatusText(detail.integratedStatus)],
    ['SAP Document No.', detail.sapDocNo],
    ['SAP Document Entry', detail.sapDocEntry],
    ['Posted Date', formatOrderDate(detail.postedDate, true)],
    ['Last Action', detail.lastAction],
    ['Last Action By', detail.lastActionBy],
    ['Last Action Date', formatOrderDate(detail.lastActionDate, true)],
    ['Void Reason', detail.voidReason, true],
    ['Integration Message', detail.errorMessage, true],
  ];
  const availableRecordFields = recordFields.filter(([, value]) => value != null && value !== '');

  return (
    <div className="flex min-w-0 flex-col gap-2.5">
      <OrderSection title="General">
        <Fields fields={generalFields} />
      </OrderSection>

      <OrderSection title="Payment">
        <Fields singleColumn fields={[
          ['Pay To', [detail.payToCode, detail.billToAddressName].filter(Boolean).join(' · ') || null],
          ['Pay To Address', detail.billToAddress],
        ]} />
      </OrderSection>

      <OrderSection title="Shipping">
        <Fields singleColumn fields={[
          ['Ship To', detail.shipToAddressName],
          ['Ship To Address', detail.shipToAddress],
        ]} />
      </OrderSection>

      <section className="mt-1 flex min-w-0 flex-col gap-2.5" aria-labelledby="po-items-heading">
        <div className="flex items-baseline justify-between gap-3">
          <h2 id="po-items-heading" className={listHeadingClass}>{t('workflow.po.line_items')}</h2>
          <p className={`px-1 text-right ${taskDetailStyles.label}`}>
            {t(items.length === 1 ? 'workflow.po.one_item' : 'workflow.po.item_count').replace('{count}', String(items.length))}
          </p>
        </div>
        {items.length ? (
          items.map((item) => <OrderItem key={item.id} item={item} />)
        ) : (
          <p className={`${cardClass} ${taskDetailStyles.value}`}>No items available.</p>
        )}
      </section>

      <section className="mt-1 flex min-w-0 flex-col gap-2.5" aria-labelledby="po-summary-heading">
        <h2 id="po-summary-heading" className={listHeadingClass}>Summary</h2>
        <div className={cardClass}>
          <InlineFields fields={totalFields} />
        </div>
      </section>

      {/* <OrderSection title="Other Details">
        <Fields fields={[
          ['Owner Function', detail.ownerFunction],
          ['Company', company],
          ['PRO Unit Manager', detail.proUnitManagerName || detail.proUnitManager],
          ['Remarks', detail.remarks],
        ]} />
      </OrderSection> */}
    </div>
  );
}

interface ReviewLine {
  item: PurchaseOrderItem;
  value: string;
  qty: number;
  valid: boolean;
}

function estimateLineNet({ item, qty, valid }: ReviewLine) {
  if (!valid) return null;
  if (qty === item.qty) return item.amountAfterDiscount;
  const unitNet = item.discountPercentage != null
    ? item.price * (1 - item.discountPercentage / 100)
    : item.qty > 0 && item.amountAfterDiscount != null
      ? item.amountAfterDiscount / item.qty
      : item.price;
  return Number.isFinite(unitNet) ? Math.round((qty * unitNet + Number.EPSILON) * 100) / 100 : null;
}

export function PurchaseOrderApprovalDetails({ detail, instanceData, selectedTask, lines, disabled, onQuantityChange }: PurchaseOrderFormProps & {
  lines: ReviewLine[];
  disabled: boolean;
  onQuantityChange: (id: number, value: string) => void;
}) {
  const company = purchaseOrderCompany(detail, instanceData, selectedTask);
  const vendor = [detail.vendorCode, detail.vendorName].filter(Boolean).join(' · ');
  const changes = lines.filter(({ item, qty, valid }) => valid && qty !== item.qty);
  const estimates = lines.map(estimateLineNet);
  const originalLineNet = lines.reduce((sum, { item }) => sum + (item.amountAfterDiscount ?? 0), 0);
  const estimatedLineNet = estimates.every((amount) => amount != null)
    ? estimates.reduce((sum, amount) => sum + amount, 0)
    : null;
  const hasDocumentAdjustments = [detail.discountAmount, detail.discountPercentage, detail.taxAmount, detail.tax]
    .some((amount) => amount != null && amount !== 0);
  const canEstimatePaymentDue = !hasDocumentAdjustments && lines.every(({ item }) => item.amountAfterDiscount != null)
    && Math.round(originalLineNet * 100) === Math.round(detail.paymentDue * 100);
  const totals: [string, string | null][] = [
    ['Before discount', money(detail.totalAmount)],
    ['Discount (−)', moneyWithRate(detail.discountAmount, detail.discountPercentage)],
    ['Tax (+)', moneyWithRate(detail.taxAmount, detail.tax)],
  ];

  return (
    <div className="space-y-2">
      <section className={`${taskDetailStyles.card} flex flex-wrap items-start justify-between gap-x-3 gap-y-1 px-3 py-2.5`}>
        <div className="min-w-0 break-words">
          <h2 className={taskDetailStyles.heading}>{detail.formNo || 'Purchase Order'}</h2>
          {vendor && <p className="mt-0.5 text-xs text-gray-600">{vendor}</p>}
        </div>
        {company && <span className="rounded bg-gray-100 px-2 py-0.5 text-xs text-gray-700">{company}</span>}
      </section>
      <OrderSection title="Items">
        {lines.length ? (
          <div className="divide-y divide-gray-100">
            {lines.map(({ item, value, qty, valid }, index) => {
              const linked = item.sourceReference
                ? item.linkedItems?.find((linked) =>
                  linked.itemCode === item.itemCode &&
                  (linked.code === item.sourceReference || linked.integratedCode === item.sourceReference))
                : undefined;
              const approval = item.sourceReference
                ? item.relatedObjects?.find((document) =>
                  (document.type === 'PA' || document.type === 'QC') && document.code === item.sourceReference)
                  ?.items?.find((line) => line.itemCode === item.itemCode)
                : undefined;
              const sourceQuantity = approval?.qty ?? linked?.qty;
              const sourceUnit = approval?.qty != null ? approval.uom : linked?.uomName;
              const discount = percentage(item.discountPercentage);
              return (
                <div key={item.id} className="space-y-2 py-2">
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="min-w-0 break-words">
                      <p className={taskDetailStyles.value}>{item.itemName}</p>
                      <p className={taskDetailStyles.label}>{item.itemCode}</p>
                    </div>
                    <div className="min-w-0 max-w-[45%] shrink-0 break-words text-right">
                      <p className={taskDetailStyles.label}>{valid && qty !== item.qty ? 'Estimated line net' : 'Line net'}</p>
                      <p className={taskDetailStyles.value}>{money(estimates[index]) ?? '–'}</p>
                    </div>
                  </div>
                  {item.sourceReference && (
                    <p className="break-words text-xs text-gray-600">Source {item.sourceReference}</p>
                  )}
                  <div className="rounded-md bg-gray-50 px-2.5 py-2">
                    <Fields fields={[
                      ['Quantity', (
                        <div>
                          <div className="flex items-center gap-1.5">
                            <input
                              type="number"
                              inputMode="decimal"
                              step="any"
                              aria-label={`Quantity for ${item.itemName}`}
                              aria-invalid={!valid}
                              disabled={disabled}
                              value={value}
                              onChange={(event) => onQuantityChange(item.id, event.target.value)}
                              className="min-h-10 w-full min-w-0 rounded-md border border-gray-300 bg-white px-2 text-base outline-none focus:border-blue-600 aria-[invalid=true]:border-red-500 disabled:opacity-60"
                            />
                            {item.uomName && <span className="text-xs text-gray-600">{item.uomName}</span>}
                          </div>
                          {valid && qty !== item.qty && <p className={`mt-0.5 ${taskDetailStyles.label}`}>Was {item.qty}</p>}
                        </div>
                      )],
                      ['Unit price', money(item.price)],
                      [approval?.qty != null ? 'PA source quantity' : 'Linked quantity',
                        sourceQuantity == null ? null : `${sourceQuantity} ${sourceUnit ?? ''}`.trim()],
                      ['Discount', discount],
                    ]} />
                  </div>
                </div>
              );
            })}
          </div>
        ) : <p className={taskDetailStyles.value}>No items available.</p>}
      </OrderSection>
      {changes.length > 0 && (
        <OrderSection title="Changes">
          <ul className="space-y-1 py-1 text-[13px] text-gray-700">
            {changes.map(({ item, qty }) => (
              <li key={item.id} className="break-words">{item.itemName} · {item.qty} → {qty} {item.uomName}</li>
            ))}
          </ul>
          {changes.some(({ item, qty }) => qty > item.qty) && (
            <p className="mt-1 rounded-md bg-amber-50 px-2 py-1.5 text-xs font-medium text-amber-800">
              Explain the quantity increase in the comment.
            </p>
          )}
        </OrderSection>
      )}
      <OrderSection title="Totals">
        <div className="space-y-1.5 py-1">
          {totals.map(([label, value]) => (
            <DocumentMetric key={label} label={label} value={value || '–'} />
          ))}
          <div className="border-t border-gray-100 pt-2">
            <DocumentMetric label={changes.length ? 'Original payment due' : 'Total payment due'} value={money(detail.paymentDue) ?? '–'} />
            {changes.length > 0 && estimatedLineNet != null && (
              <DocumentMetric label={canEstimatePaymentDue ? 'Estimated payment due' : 'Estimated line net total'} value={money(estimatedLineNet)} />
            )}
          </div>
        </div>
      </OrderSection>
      {changes.length === 0 && lines.every((line) => line.valid) && (
        <p className="rounded-md bg-gray-50 px-3 py-2 text-xs text-gray-600">No item changes. Submit the PO as shown.</p>
      )}
    </div>
  );
}

export function PurchaseOrderTotal({ amount, compact }: { amount: number; compact: boolean }) {
  const { t } = useTranslation();

  return (
    <div className={`flex shrink-0 items-center justify-between gap-3 border-t border-gray-200 bg-white px-4 ${compact ? 'pt-2' : 'py-2.5'}`}>
      <span className="min-w-0 break-words text-sm font-semibold text-gray-900">{t('workflow.total_amount')}</span>
      <span className="min-w-0 break-words text-right text-[20px] font-bold leading-7 tabular-nums text-blue-900">
        {money(amount)}
      </span>
    </div>
  );
}
