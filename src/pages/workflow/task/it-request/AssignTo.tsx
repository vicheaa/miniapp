import { useQuery } from '@tanstack/react-query';
import { fetchAvailableCandidates } from '@/services/api/workflow-api';
import { taskDetailStyles } from '@/components/workflow/task-detail-styles';

const taskDefKey = 'it_request_it_support';

interface AssignToProps {
  value: string;
  onChange: (id: string) => void;
  disabled: boolean;
}

export default function AssignTo({ value, onChange, disabled }: AssignToProps) {
  const { data = [], isPending, isError, refetch } = useQuery({
    queryKey: ['available-candidates', taskDefKey],
    queryFn: () => fetchAvailableCandidates(taskDefKey),
    retry: false,
    gcTime: 0,
    refetchOnWindowFocus: false,
  });

  return (
    <div className="space-y-1.5">
      <label htmlFor="itr-assignee" className={taskDetailStyles.value}>
        <span className="text-red-600" aria-hidden="true">* </span>Assign To
      </label>
      <select
        id="itr-assignee"
        required
        disabled={disabled || !data.length}
        value={value}
        onChange={event => onChange(event.target.value)}
        className="min-h-11 w-full rounded-md border border-gray-200 bg-white px-3 text-base text-gray-800"
      >
        <option value="" disabled>{isPending ? 'Loading candidates…' : 'Please select'}</option>
        {data.map(user => <option key={user.id} value={user.id}>{user.name}</option>)}
      </select>
      {!isPending && !data.length && (
        <p role="status" className="text-sm text-gray-600">
          {isError ? 'Could not load candidates.' : 'No candidates available.'}
          <button type="button" className="ml-2 text-blue-700" onClick={() => void refetch()}>Retry</button>
        </p>
      )}
    </div>
  );
}
