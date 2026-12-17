import { useInfiniteQuery } from '@tanstack/react-query';
import { DEFAULT_BU_KEYS, useWorkflowStore } from '../store/workflowStore';
import { useMiniAppStore } from '../store/miniAppStore';
import { fetchWorkflowTasks } from '../services/api/workflow-api';
import { useDebounce } from './useDebounce';

const PAGE_SIZE = 20;

export function useWorkflowTasksInfiniteQuery() {
  const isSignedIn = useMiniAppStore((s) => !!s.authToken);
  const superApp = useMiniAppStore((s) => s.superApp);
  const searchQuery = useWorkflowStore((s) => s.searchQuery);
  const filter = useWorkflowStore((s) => s.filter);
  const statusFilter = useWorkflowStore((s) => s.statusFilter);
  const latest = useWorkflowStore((s) => s.latest);
  const myRequest = useWorkflowStore((s) => s.myRequest);
  const buKeys = useWorkflowStore((s) => s.buKeys);
  const debouncedSearchQuery = useDebounce(searchQuery, 300);

  let effectiveFilter: string = filter;
  let taskStatuses: string[] = [];

  if (myRequest) {
    if (statusFilter === 'COMPLETED' || statusFilter === 'REJECTED') {
      effectiveFilter = 'COMPLETED';
      taskStatuses = [statusFilter];
    } else {
      effectiveFilter = statusFilter === 'IN_PROGRESS' ? 'ASSIGNED' : 'AVAILABLE';
    }
  } else if (filter === 'COMPLETED' && statusFilter !== 'ALL') {
    taskStatuses = [statusFilter === 'IN_PROGRESS' ? 'RUNNING' : statusFilter];
  }

  const activeRequest = myRequest && effectiveFilter !== 'COMPLETED';
  const effectiveLatest = activeRequest ? true : latest;
  const effectiveBuKeys = activeRequest ? DEFAULT_BU_KEYS : buKeys;

  return useInfiniteQuery({
    queryKey: [
      'workflowTasks',
      debouncedSearchQuery,
      effectiveFilter,
      taskStatuses,
      statusFilter,
      effectiveLatest,
      myRequest,
      effectiveBuKeys,
    ],
    queryFn: async ({ pageParam = 0 }) => {
      try {
        return await fetchWorkflowTasks(
          pageParam,
          PAGE_SIZE,
          effectiveFilter,
          effectiveLatest,
          myRequest,
          debouncedSearchQuery || undefined,
          taskStatuses,
          effectiveBuKeys
        );
      } catch (err: any) {
        if (superApp) {
          superApp.showToast(err.message, 3000, 'error');
        }
        throw err;
      }
    },
    initialPageParam: 0,
    getNextPageParam: (lastPage, allPages) => {
      const loadedCount = allPages.reduce((acc, p) => acc + p.items.length, 0);
      if (loadedCount < lastPage.total && lastPage.items.length > 0) {
        return allPages.length;
      }
      return undefined;
    },
    enabled: isSignedIn,
  });
}
