import { getAppPool } from "../db/pools.js";

export const insertSideEffectOnce = async (
  workflowId: string,
  stepName: string,
  payload: Record<string, unknown>,
): Promise<void> => {
  await getAppPool().query(
    `insert into workflow_side_effects (workflow_id, step_name, payload)
     values ($1, $2, $3::jsonb)
     on conflict (workflow_id, step_name) do nothing`,
    [workflowId, stepName, JSON.stringify(payload)],
  );
};

export interface SideEffectCount {
  step_name: string;
  count: number;
}

export const getSideEffectCounts = async (workflowId: string): Promise<SideEffectCount[]> => {
  const result = await getAppPool().query<SideEffectCount>(
    `select step_name, count(*)::int as count
       from workflow_side_effects
      where workflow_id = $1
      group by step_name
      order by step_name`,
    [workflowId],
  );
  return result.rows;
};
