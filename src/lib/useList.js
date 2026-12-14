import {listRecords} from "./queries"

import { useQuery } from "@tanstack/react-query";

function normalize(result) {
  if (!result) return [];
  return Array.isArray(result) ? result : result.items ?? [];
}

/** A page of records, scoped by the entity's access rules. */
export function useList(entity, query = {}, options = { sort: "-created_date", limit: 200 }) {
  const { enabled = true, ...listOptions } = options;
  const q = useQuery({
    queryKey: ["list", entity, query, listOptions],
    queryFn: async () => normalize(await listRecords({data:{entity,query,...listOptions}})),
    enabled,
    throwOnError: true,
  });
  return { rows: q.data ?? [], isLoading: q.isLoading, refetch: q.refetch };
}

