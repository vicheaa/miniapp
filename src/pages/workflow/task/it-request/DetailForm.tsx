import { taskDetailStyles as styles } from '@/components/workflow/task-detail-styles';
import type { ItRequestDetail } from '@/types/workflow-detail';

const requestTypes: Record<number, string> = {
  1: 'General Request',
  2: 'CCTV Review Request',
  3: 'SAP, Reporting',
  4: 'Internal System',
};

export default function ItRequestDetailForm({ detail }: { detail: ItRequestDetail }) {
  const items = detail.items ?? [];
  const isCctv = detail.requestTypeId === 2;
  const itemsTable = (
    <table aria-label="Requested items" className="mt-3 w-full table-fixed text-left text-gray-800">
      <thead className="bg-gray-50">
        <tr>
          <th scope="col" className="w-1/3 px-2 py-2 font-semibold">Category</th>
          <th scope="col" className="w-[39%] border-x border-gray-100 px-2 py-2 font-semibold">Item Name</th>
          <th scope="col" className="px-2 py-2 font-semibold">Remarks</th>
        </tr>
      </thead>
      <tbody>
        {items.map(item => (
          <tr key={item.id} className="border-y border-gray-100 align-top">
            <td className="p-2">{item.category}</td>
            <td className="p-2">{item.itemName}</td>
            <td className="whitespace-pre-wrap p-2">{item.remarks}</td>
          </tr>
        ))}
        {!items.length && (
          <tr><td colSpan={3} className="p-2 text-gray-500">No items requested.</td></tr>
        )}
      </tbody>
    </table>
  );

  return (
    <div className="flex flex-col gap-3 break-words">
      <section className={`${styles.card} space-y-3 px-4 py-3`}>
        <h3 className={styles.heading}>IT request</h3>
        <dl className="grid grid-cols-2 gap-x-4 gap-y-2">
          <div>
            <dt className={styles.label}>Request type</dt>
            <dd className={styles.value}>{requestTypes[detail.requestTypeId] ?? detail.requestTypeId}</dd>
          </div>
          <div className="-ml-2 border-l border-gray-200 pl-2">
            <dt className={styles.label}>Reason</dt>
            <dd className={`${styles.value} whitespace-pre-wrap`}>{detail.reason || '—'}</dd>
          </div>
          {detail.completedBy && <div>
            <dt className={styles.label}>Completed by</dt>
            <dd className={styles.value}>{detail.completedBy}</dd>
          </div>}
          {detail.completedDate && <div>
            <dt className={styles.label}>Completed date</dt>
            <dd className={styles.value}>{detail.completedDate}</dd>
          </div>}
        </dl>
        {isCctv && itemsTable}
      </section>
      {!isCctv && (
        <section className={`${styles.card} px-4 py-3`}>
          <h3 className={styles.heading}>Requested items ({items.length})</h3>
          {itemsTable}
        </section>
      )}
    </div>
  );
}
