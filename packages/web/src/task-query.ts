export interface TaskQuery {
  limit: number;
  offset: number;
  status?: string;
  q?: string;
}

export function buildTaskQuery(page: number, pageSize: number, filter: string, query: string): TaskQuery {
  return {
    limit: pageSize,
    offset: page * pageSize,
    ...(filter !== 'all' ? { status: filter } : {}),
    ...(query.trim() !== '' ? { q: query.trim() } : {}),
  };
}
