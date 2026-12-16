import { useId, type ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import { taskDetailStyles } from '@/components/workflow/task-detail-styles';
import { cn } from '@/lib/utils';
import { formatCurrency } from '@/utils/format';
import type { PurchaseApprovalDetail } from '@/types/workflow-detail';

type ApprovalItem = PurchaseApprovalDetail['items'][number];
type Quotation = PurchaseApprovalDetail['quotations'][number];

interface VendorOffers {
  id: number;
  name: string;
  first?: number;
  last?: number;
  selected: boolean;
}

const firstOffer = 1;
const lastOffer = 0;
const quantityFormatter = new Intl.NumberFormat('en-US', { maximumFractionDigits: 6 });
const pluralUnits: Record<string, string> = { unit: 'units', piece: 'pieces' };
const labelClass = cn(taskDetailStyles.label, 'text-gray-600');

function money(amount?: number | null, currency = 'USD') {
  if (amount == null || !Number.isFinite(amount)) return '—';
  const formatted = formatCurrency(amount);
  return !currency || currency === 'USD' ? `$${formatted}` : `${currency} ${formatted}`;
}

function compareOffers(quotes: Quotation[]): VendorOffers[] {
  const vendors = new Map<number, VendorOffers>();
  for (const quote of quotes) {
    const vendor = vendors.get(quote.vendorId) ?? {
      id: quote.vendorId,
      name: quote.vendorName,
      selected: false,
    };
    if (quote.priceOffer === firstOffer && (vendor.first == null || quote.selected)) vendor.first = quote.price;
    if (quote.priceOffer === lastOffer && (vendor.last == null || quote.selected)) vendor.last = quote.price;
    vendor.selected ||= quote.selected;
    vendors.set(vendor.id, vendor);
  }
  return [...vendors.values()].sort((a, b) =>
    Number(b.selected) - Number(a.selected) ||
    (a.last ?? Infinity) - (b.last ?? Infinity) ||
    a.name.localeCompare(b.name),
  );
}

function ItemCard({ item }: { item: ApprovalItem }) {
  const headingId = useId();
  const title = item.description?.trim() || item.itemName || item.itemCode || `Item ${item.seq}`;
  const unit = item.uomName?.trim() || '';
  const plural = pluralUnits[unit.toLowerCase()];
  const unitLabel = plural ? (item.qty === 1 ? unit.toLowerCase() : plural) : unit;
  const fields = [
    ['Quantity', item.qty == null ? '—' : [quantityFormatter.format(item.qty), unitLabel].filter(Boolean).join(' ')],
    ['Previous price', money(item.previousPrice, item.previousPriceCurr)],
    ['Target price', item.targetPrice > 0 ? money(item.targetPrice) : 'Not set'],
  ];
  const vendors = compareOffers(item.items ?? []);

  return (
    <article aria-labelledby={headingId} className={`${taskDetailStyles.card} space-y-3.5 p-3`}>
      <header className="space-y-0.5">
        <h3 id={headingId} className={`break-words ${taskDetailStyles.heading}`}>{title}</h3>
        <p className={`${labelClass} break-words`}>
          {[`Item ${item.seq}`, item.itemCode, item.itemName].filter(Boolean).join(' · ')}
        </p>
      </header>

      <dl className="grid grid-cols-3 divide-x divide-gray-200">
        {fields.map(([label, value]) => (
          <div key={label} className="min-w-0 break-words px-2.5 first:pl-0 last:pr-0">
            <dt className={labelClass}>{label}</dt>
            <dd className={`${taskDetailStyles.value} tabular-nums`}>{value}</dd>
          </div>
        ))}
      </dl>

      {vendors.length > 0 ? (
        <div className="overflow-x-auto rounded-md">
          <table aria-label="Unit price comparison" className="w-full text-left">
            <thead className={cn(labelClass, 'bg-gray-100 text-gray-800')}>
              <tr>
                <th scope="col" className="w-full px-2 py-2 font-bold">Vendor (USD)</th>
                <th scope="col" className="whitespace-nowrap px-1.5 py-2 text-right font-bold">First offer</th>
                <th scope="col" className="whitespace-nowrap px-2 py-2 text-right font-bold">Last offer</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 text-gray-800">
              {vendors.map((vendor) => (
                <tr key={vendor.id}>
                  <th scope="row" className={`break-words px-2 py-2 text-left ${vendor.selected ? 'font-semibold' : 'font-normal'}`}>
                    <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1">
                      <span className="min-w-0 [overflow-wrap:anywhere]">{vendor.name}</span>
                      {vendor.selected && <span className="rounded-full bg-green-100 px-1.5 text-[11px] font-medium text-green-800">Selected</span>}
                    </div>
                  </th>
                  <td className="whitespace-nowrap px-1.5 py-2 text-right tabular-nums text-gray-600">{money(vendor.first)}</td>
                  <td className="whitespace-nowrap px-2 py-2 text-right font-semibold tabular-nums">{money(vendor.last)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : <p className={labelClass}>No vendor offers available.</p>}
    </article>
  );
}

function SummarySection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details open className={`${taskDetailStyles.card} [&[open]>summary>svg]:rotate-180`}>
      <summary className={`flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 px-3 py-2 ${taskDetailStyles.heading} [&::-webkit-details-marker]:hidden`}>
        {title}
        <ChevronDown size={16} aria-hidden="true" className="shrink-0 text-gray-500" />
      </summary>
      <div className={`${taskDetailStyles.divider} space-y-3 px-3 py-2.5`}>{children}</div>
    </details>
  );
}

function formatTerm(text: string) {
  if (text.toUpperCase() === 'COD') return 'Cash on delivery';
  const creditDays = text.match(/^CR\s*(\d+)$/i)?.[1];
  return creditDays == null ? text : `Credit ${creditDays} ${Number(creditDays) === 1 ? 'day' : 'days'}`;
}

export default function PurchaseApprovalForm({ detail }: { detail: PurchaseApprovalDetail }) {
  const headingId = useId();
  const items = detail.items ?? [];
  const costs = detail.otherCosts ?? [];
  const vendorNames = new Map<number, string>();
  for (const quote of [...(detail.quotations ?? []), ...items.flatMap((item) => item.items ?? [])]) {
    vendorNames.set(quote.vendorId, quote.vendorName);
  }
  const vendorName = (id: number) => vendorNames.get(id) || `Vendor #${id}`;

  const totals = costs.find((cost) => cost.type === 'total')?.items ?? [];
  const totalStage = totals.some((entry) => entry.priceOffer === firstOffer && entry.amount != null) ? firstOffer : lastOffer;
  const vendorTotals = totals.filter((entry) => entry.priceOffer === totalStage && entry.amount != null)
    .sort((a, b) => (a.amount ?? Infinity) - (b.amount ?? Infinity));
  const criteria = costs.filter((cost) => cost.type === 'term').map((cost) => {
    const entries = new Map<number, string>();
    for (const entry of cost.items ?? []) {
      const text = entry.text?.trim();
      if (text && (!entries.has(entry.vendorId) || entry.priceOffer === lastOffer)) entries.set(entry.vendorId, text);
    }
    return { id: cost.id, label: cost.providerName, entries: [...entries] };
  }).filter(({ entries }) => entries.length > 0);
  const recommendation = detail.justifications?.trim();

  return (
    <div className="flex min-w-0 flex-col gap-2.5">
      <section aria-labelledby={headingId} className="flex min-w-0 flex-col gap-2.5">
        <div className="px-1">
          <h2 id={headingId} className={taskDetailStyles.heading}>Offer Comparison</h2>
          <p className={labelClass}>
            {items.length} {items.length === 1 ? 'item' : 'items'} · {vendorNames.size} {vendorNames.size === 1 ? 'vendor' : 'vendors'}
          </p>
        </div>
        {items.length > 0 ? [...items].sort((a, b) => a.seq - b.seq).map((item) => (
          <ItemCard key={item.id} item={item} />
        )) : <p className={`${taskDetailStyles.card} p-3 text-gray-600`}>No items available.</p>}
      </section>

      {vendorTotals.length > 0 && (
        <SummarySection title="Totals and Vendor Summary">
          <p className={labelClass}>{totalStage === firstOffer ? 'First offer totals' : 'Last offer totals'}</p>
          <dl className="space-y-2 text-gray-800">
            {vendorTotals.map(({ id, vendorId, amount }) => (
              <div key={id} className="flex items-baseline justify-between gap-3">
                <dt className="min-w-0 break-words">{vendorName(vendorId)}</dt>
                <dd className="shrink-0 font-semibold tabular-nums">{money(amount)}</dd>
              </div>
            ))}
          </dl>
        </SummarySection>
      )}

      {(criteria.length > 0 || recommendation) && (
        <SummarySection title="Non-Price Criteria and Recommendation">
          {criteria.map(({ id, label, entries }) => (
            <section key={id} className="space-y-1.5">
              <h3 className={`${taskDetailStyles.value} font-semibold`}>{label}</h3>
              <dl className="space-y-1 text-gray-700">
                {entries.map(([vendorId, value]) => (
                  <div key={vendorId} className="grid grid-cols-2 gap-x-3">
                    <dt className="min-w-0 break-words">{vendorName(vendorId)}</dt>
                    <dd className="min-w-0 break-words text-right">{formatTerm(value)}</dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}
          {recommendation && (
            <section className="space-y-1">
              <h3 className={`${taskDetailStyles.value} font-semibold`}>Recommendation</h3>
              <p className="whitespace-pre-wrap break-words text-gray-700">{recommendation}</p>
            </section>
          )}
        </SummarySection>
      )}
    </div>
  );
}
