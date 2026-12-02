import { api } from '../api/client';
import type { ChurchRole } from '../api/types';
import { useAsync } from './useAsync';

/** The church's roles, for pickers and the Roles screen. */
export function useRoles() {
  return useAsync(() => api.get<ChurchRole[]>('/roles'), []);
}
