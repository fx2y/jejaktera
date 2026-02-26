import { getAppPool } from "../db/pools.js";

export interface SearchRow {
  id: number;
  content: string;
  score: number;
}

const vectorLiteral = (embedding: readonly number[]): string => `[${embedding.join(",")}]`;

export const hybridSearch = async (
  query: string,
  embedding: readonly number[],
  limit = 10,
): Promise<SearchRow[]> => {
  const bounded = Math.max(1, Math.min(limit, 50));
  const result = await getAppPool().query<SearchRow>(
    `select id,
            content,
            ((content <@> $1) + (embedding <-> $2::vector)) as score
       from chunks
      order by score asc
      limit $3`,
    [query, vectorLiteral(embedding), bounded],
  );
  return result.rows;
};
