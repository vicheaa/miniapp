import { taskDetailStyles as styles } from '@/components/workflow/task-detail-styles';
import type { ItRequestDetail } from '@/types/workflow-detail';

const footageTime = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Phnom_Penh',
  day: '2-digit', month: 'short', year: '2-digit',
  hour: '2-digit', minute: '2-digit', hour12: false,
});

function formatFootageTime(value?: string | null) {
  if (!value) return '';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : footageTime.format(date).replace(/\s/g, '\u00a0');
}

function formatFootageRange(from?: string | null, to?: string | null) {
  const start = formatFootageTime(from);
  const end = formatFootageTime(to);
  if (!start) return end ? `Until ${end}` : '—';
  return end ? `${start} – ${end}` : start;
}

const requestTypes: Record<number, string> = {
  1: 'General Request',
  2: 'CCTV Review Request',
  3: 'SAP, Reporting',
  4: 'Internal System',
};

export default function ItRequestDetailForm({ detail }: { detail: ItRequestDetail }) {
  const items = detail.items ?? [];
  if (detail.requestTypeId === 2) {
    const locations = items.length ? items : [null];
    const rows = locations.flatMap(item => [
      ['CCTV Location', item?.itemName],
      ['Footage Date', formatFootageRange(item?.requestedDate ?? detail.footageDate, item?.requestedDateTo)],
      ['Reason', detail.reason],
      ['Remarks', item?.remarks],
    ]);

    return (
      <section className={`${styles.card} break-words px-4 py-3`}>
        <h3 className={styles.heading}>{requestTypes[2]}</h3>
        <dl className="mt-2 divide-y divide-gray-100">
          {rows.map(([label, value], index) => (
            <div key={index} className="grid grid-cols-[37.5%_1fr] py-2">
              <dt className="pr-2 text-gray-500">{label}</dt>
              <dd className="min-w-0 whitespace-pre-wrap text-gray-800">{value || '—'}</dd>
            </div>
          ))}
        </dl>
      </section>
    );
  }

  return (
    <div className="flex flex-col gap-3 break-words">
      <section className={`${styles.card} px-4 py-3`}>
        <h3 className={styles.heading}>{requestTypes[detail.requestTypeId] ?? 'IT request'}</h3>
        <dl className="mt-3 space-y-2">
          <DetailRow label="Reason" value={detail.reason} />
          {detail.completedBy && <DetailRow label="Completed by" value={detail.completedBy} />}
          {detail.completedDate && <DetailRow label="Completed date" value={detail.completedDate} />}
        </dl>
      </section>
      <section className={`${styles.card} px-4 py-3`}>
        <h3 className={styles.heading}>Requested items ({items.length})</h3>
        <ul className="mt-1 divide-y divide-gray-100">
          {items.map(item => (
            <li key={item.id} className="py-3 pl-2 last:pb-0">
              <h4 className={styles.heading}>{item.itemName || '—'}</h4>
              <dl className="mt-2 space-y-2">
                <DetailRow label="Category" value={item.category} />
                <DetailRow label="Remarks" value={item.remarks} />
              </dl>
            </li>
          ))}
        </ul>
        {!items.length && <p className="mt-2 text-gray-500">No items requested.</p>}
      </section>
    </div>
  );
}

function DetailRow({ label, value }: { label: string; value: string | null }) {
  return (
    <div className="grid grid-cols-[47%_1fr]">
      <dt className="pr-2 text-gray-500">{label}</dt>
      <dd className="min-w-0 whitespace-pre-wrap border-l border-gray-200 pl-3 text-gray-800">
        {value || '—'}
      </dd>
    </div>
  );
}
