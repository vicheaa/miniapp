import { useId, useState, type ReactNode } from 'react';
import { ChevronDown, Minus, Plus, Square, SquareCheck } from 'lucide-react';
import { taskDetailStyles } from '@/components/workflow/task-detail-styles';
import { useTranslation } from '@/hooks/useTranslation';
import type {
  PurchaseOrderDetail,
  PurchaseOrderItem,
  PurchaseOrderRelatedDocument,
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

const dateFormatter = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'Asia/Phnom_Penh',
});
const cardClass = `${taskDetailStyles.card} px-4 py-3`;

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

function RelatedDocument({ document }: { document: PurchaseOrderRelatedDocument }) {
  const fields: Field[] = [
    ['Date', formatOrderDate(document.date)],
    ['Requested By', document.requester],
    ['Valid Until', formatOrderDate(document.validUntil)],
    ['SAP Document No.', document.sapDocNo],
    ['Vendor', document.vendorName, true],
    ['Description', document.description, true],
  ];
  const documentFields = fields.filter(([, value]) => value != null);

  return (
    <Disclosure title={`${document.type} · ${document.code}`}>
      {documentFields.length > 0 && <Fields fields={documentFields} />}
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
    </Disclosure>
  );
}

function OrderItem({ item }: { item: PurchaseOrderItem }) {
  const { t } = useTranslation();
  const [isExpanded, setIsExpanded] = useState(false);
  const detailsId = useId();
  const referenceCount = (item.linkedItems?.length ?? 0) + (item.relatedObjects?.length ?? 0);
  const priceConfirmed = Boolean(item.priceConfirmedBy || item.priceConfirmedDate);
  const priceDetails: Field[] = [
    ['Line number', item.seq],
    ['Source Price', money(item.sourcePrice)],
    ['Source Reference', item.sourceReference],
    ['Confirmed By', item.priceConfirmedBy],
    ['Confirmed On', formatOrderDate(item.priceConfirmedDate, true)],
    ['Discount Amount', money(item.discountAmount)],
    ['Over Quantity', item.overQty],
    ['Over Quantity Reason', item.overReason, true],
  ];
  const availablePriceDetails = priceDetails.filter(([, value]) => value != null);
  const hasDetails = availablePriceDetails.length > 0 || referenceCount > 0;
  const quantityAndPrice = `${item.qty ?? '–'}${item.uomName ? ` ${item.uomName}` : ''} x ${money(item.price) ?? '–'}`;
  const itemFields = [
    [t('workflow.description'), item.description],
    [t('workflow.remarks'), item.remarks],
    ['Discount', percentage(item.discountPercentage)],
    ['Amount after discount', money(item.amountAfterDiscount)],
  ];

  return (
    <article className={cardClass}>
      <div className={`flex items-start justify-between gap-3 ${taskDetailStyles.heading}`}>
        <h3 className="min-w-0 break-words">{item.itemName}</h3>
        <span className="max-w-[45%] shrink-0 break-words text-right tabular-nums">{money(item.amount) ?? '–'}</span>
      </div>
      <div className={`mt-1 flex items-start justify-between gap-3 ${taskDetailStyles.label}`}>
        <span className="min-w-0 break-words">{item.itemCode}</span>
        <span className="min-w-0 break-words text-right">{quantityAndPrice}</span>
      </div>
      <dl className={`${taskDetailStyles.divider} mt-3 space-y-2 pt-1`}>
        {itemFields.map(([label, value]) => (
          <div key={label} className="break-words">
            <dt className={`inline ${taskDetailStyles.label}`}>{label}: </dt>
            <dd className={`inline whitespace-pre-wrap ${taskDetailStyles.value}`}>{value || '–'}</dd>
          </div>
        ))}
      </dl>
      {(priceConfirmed || hasDetails) && (
        <div className={`${taskDetailStyles.divider} mt-2.5 flex min-h-11 items-center gap-2 pt-1`}>
          {priceConfirmed && (
            <span className="rounded bg-amber-100/70 px-2.5 py-0.5 text-[11px] font-medium text-amber-800">
              Price confirmed
            </span>
          )}
          {hasDetails && (
            <button
              type="button"
              aria-label={`${isExpanded ? 'Hide' : 'Show'} details for ${item.itemName}`}
              aria-expanded={isExpanded}
              aria-controls={detailsId}
              onClick={() => setIsExpanded((expanded) => !expanded)}
              className="ml-auto grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-md text-blue-700 hover:bg-blue-50 active:bg-blue-100"
            >
              {isExpanded ? <Minus size={17} aria-hidden="true" /> : <Plus size={17} aria-hidden="true" />}
            </button>
          )}
        </div>
      )}
      {hasDetails && (
        <div id={detailsId} hidden={!isExpanded}>
          {isExpanded && (
            <div className="mt-2 space-y-3 rounded-lg bg-gray-50 p-3">
              {availablePriceDetails.length > 0 && (
                <div>
                  <h4 className={`mb-2 ${taskDetailStyles.heading}`}>Price and quantity details</h4>
                  <Fields fields={availablePriceDetails} />
                </div>
              )}
              {referenceCount > 0 && (
                <div className="space-y-2">
                  <h4 className={taskDetailStyles.heading}>
                    Linked items and related documents ({referenceCount})
                  </h4>
                  {item.linkedItems?.map((linked) => (
                    <Disclosure key={linked.id} title={`Linked item · ${linked.type} · ${linked.code}`}>
                      <Fields fields={[
                        ['Item Code', linked.itemCode],
                        ['Integrated Code', linked.integratedCode],
                        ['Item Name', linked.itemName, true],
                        ['Quantity', linked.qty],
                        ['Unit of Measure', linked.uomName],
                        ['Unit Price', money(linked.price)],
                        ['Discount', linked.discount],
                        ['Amount', money(linked.amount)],
                        ['Amount After Discount', money(linked.amountAfterDiscount)],
                        ['Description', linked.description, true],
                      ]} />
                    </Disclosure>
                  ))}
                  {item.relatedObjects?.map((document) => (
                    <RelatedDocument key={`${document.type}-${document.id}`} document={document} />
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </article>
  );
}

export default function PurchaseOrderForm({ detail, instanceData, selectedTask }: PurchaseOrderFormProps) {
  const { t } = useTranslation();
  const employees = [
    instanceData?.requestor?.employee,
    instanceData?.task?.assigneeInfo?.employee,
    selectedTask.assigneeInfo?.employee,
    ...(selectedTask.assigneeInfo?.employeeList ?? []),
  ];
  const company = detail.buName
    || employees.find((employee) => employee?.buId === detail.buId && employee?.buName)?.buName
    || (detail.buId == null ? null : `BU #${detail.buId}`);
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
  const totalFields: Field[] = [
    [t('workflow.total_amount'), money(detail.totalAmount)],
    ['Payment Due', money(detail.paymentDue)],
    ['Discount (−)', moneyWithRate(detail.discountAmount, detail.discountPercentage)],
    ['Tax (+)', moneyWithRate(detail.taxAmount, detail.tax)],
  ];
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

      <OrderSection title="Payment and Shipping">
        <Fields singleColumn fields={[
          ['Pay To', [detail.payToCode, detail.billToAddressName].filter(Boolean).join(' · ') || null],
          ['Pay To Address', detail.billToAddress],
          ['Ship To', detail.shipToAddressName],
          ['Ship To Address', detail.shipToAddress],
        ]} />
      </OrderSection>

      <section className="mt-1 flex min-w-0 flex-col gap-2.5" aria-labelledby="po-items-heading">
        <h2 id="po-items-heading" className={taskDetailStyles.heading}>
          {t('workflow.items_list')}
        </h2>
        {items.length ? (
          items.map((item) => <OrderItem key={item.id} item={item} />)
        ) : (
          <p className={`${cardClass} ${taskDetailStyles.value}`}>No items available.</p>
        )}
      </section>

      <OrderSection title="Summary">
        <Fields fields={totalFields} />
      </OrderSection>

      <OrderSection title="Other Details">
        <Fields fields={[
          ['Owner Function', detail.ownerFunction],
          ['Company', company],
          ['PRO Unit Manager', detail.proUnitManagerName || detail.proUnitManager],
          ['Remarks', detail.remarks],
        ]} />
      </OrderSection>
    </div>
  );
}

export function PurchaseOrderApprovalDetails({ detail }: { detail: PurchaseOrderDetail }) {
  const items = detail.items ?? [];

  return (
    <div className="space-y-2.5">
      <OrderSection title={detail.formNo || 'Purchase Order'}>
        <Fields fields={[
          ['Vendor', [detail.vendorCode, detail.vendorName].filter(Boolean).join(' · ')],
          ['Company', detail.buName || (detail.buId == null ? null : `BU #${detail.buId}`)],
        ]} />
      </OrderSection>
      <OrderSection title="Items">
        {items.length ? (
          <div className="divide-y divide-gray-100">
            {items.map((item) => {
              const source = item.sourceReference
                ? item.linkedItems?.find((linked) =>
                  linked.code === item.sourceReference || linked.integratedCode === item.sourceReference)
                : undefined;
              return (
                <div key={item.id} className="space-y-2 py-2">
                  <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
                    <div className="min-w-0 break-words">
                      <p className={taskDetailStyles.value}>{item.itemName}</p>
                      <p className={taskDetailStyles.label}>{item.itemCode}</p>
                    </div>
                    <div className="min-w-0 break-words text-right">
                      <p className={taskDetailStyles.label}>Line net</p>
                      <p className={taskDetailStyles.value}>{money(item.amountAfterDiscount) ?? '–'}</p>
                    </div>
                  </div>
                  <Fields fields={[
                    ['Source', item.sourceReference],
                    ['Unit of Measure', item.uomName],
                    ['Unit Price', money(item.price)],
                    ['Discount', percentage(item.discountPercentage)],
                    ['Quantity', item.qty],
                    ['Source Quantity', source?.qty],
                  ]} />
                </div>
              );
            })}
          </div>
        ) : <p className={taskDetailStyles.value}>No items available.</p>}
      </OrderSection>
      <OrderSection title="Changes">
        <p className={taskDetailStyles.value}>No changes. This approval uses the current purchase order.</p>
      </OrderSection>
      <OrderSection title="Totals">
        <Fields fields={[
          ['Total before discount', money(detail.totalAmount)],
          ['Discount (−)', moneyWithRate(detail.discountAmount, detail.discountPercentage)],
          ['Tax (+)', moneyWithRate(detail.taxAmount, detail.tax)],
          ['Total payment due', money(detail.paymentDue)],
        ]} />
      </OrderSection>
    </div>
  );
}

export function PurchaseOrderTotal({ amount }: { amount: number }) {
  const { t } = useTranslation();

  return (
    <div className="flex shrink-0 items-center justify-between gap-3 border-t border-gray-200 bg-white px-4 pt-3.5">
      <span className="min-w-0 break-words text-sm font-semibold text-gray-900">{t('workflow.total_amount')}</span>
      <span className="min-w-0 break-words text-right text-[20px] font-bold tabular-nums text-blue-900">
        {money(amount)}
      </span>
    </div>
  );
}
