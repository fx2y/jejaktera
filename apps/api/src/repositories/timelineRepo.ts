import { getSystemPool } from "../db/pools.js";

export type TimelineRow = Record<string, unknown>;

export const listWorkflowTimeline = async (limit = 20): Promise<TimelineRow[]> => {
  const bounded = Math.max(1, Math.min(limit, 200));
  const result = await getSystemPool().query<{ row: TimelineRow }>(
    `select to_jsonb(t) as row
       from dbos.workflow_status t
      order by t.created_at desc
      limit $1`,
    [bounded],
  );
  return result.rows.map((r) => r.row);
};
