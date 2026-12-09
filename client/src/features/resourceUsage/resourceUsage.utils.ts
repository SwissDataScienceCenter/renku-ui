/*!
 * Copyright 2026 - Swiss Data Science Center (SDSC)
 * A partnership between École Polytechnique Fédérale de Lausanne (EPFL) and
 * Eidgenössische Technische Hochschule Zürich (ETHZ).
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *      http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS, WITHOUT
 * WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

import { skipToken } from "@reduxjs/toolkit/query";

import { useGetResourcePoolsQuery } from "../sessionsV2/api/computeResources.api";
import {
  useGetResourcePoolsByResourcePoolIdLimitsQuery,
  type ResourceLimitWithUsage,
  type ResourcePoolLimitsWithUsage,
} from "./api/resourceUsage.api";

export interface PoolQuota {
  /** "user": the weekly per-user limit, "pool": the limit shared by all users of the pool */
  scope: "user" | "pool";
  remaining: number;
  limit: number;
  resetsAt?: string;
}

/** The limit the user will hit first, compared in credits (not percent), or null if unlimited. */
export function getBindingQuota(
  limits: ResourcePoolLimitsWithUsage | undefined,
): PoolQuota | null {
  if (limits == null) return null;
  const candidates: [PoolQuota["scope"], ResourceLimitWithUsage][] = [
    ["user", limits.user_limit],
    ["pool", limits.total_limit],
  ];
  return (
    candidates
      // Negative means unlimited; a positive limit with unknown usage cannot be evaluated.
      .filter(([, l]) => l.limit >= 0 && (l.usage != null || l.limit === 0))
      .map(([scope, l]) => ({
        scope,
        limit: l.limit,
        remaining: Math.max(0, l.limit - (l.usage ?? 0)),
        resetsAt: l.end_date,
      }))
      .sort((a, b) => a.remaining - b.remaining)[0] ?? null
  );
}

export function quotaPercentLeft({ remaining, limit }: PoolQuota): string {
  if (limit <= 0 || remaining <= 0) return "0%";
  const percent = Math.floor((remaining / limit) * 100);
  return percent < 1 ? "<1%" : `${percent}%`;
}

/** Binding quota of the pool that contains the given resource class. */
export function useResourceClassQuota(
  resourceClassId: number | null | undefined,
): PoolQuota | null {
  const { data: resourcePools } = useGetResourcePoolsQuery({});
  const poolId =
    resourceClassId == null
      ? undefined
      : resourcePools?.find((pool) =>
          pool.classes.some((c) => c.id === resourceClassId),
        )?.id;
  const { data: limits } = useGetResourcePoolsByResourcePoolIdLimitsQuery(
    poolId != null ? { resourcePoolId: poolId } : skipToken,
    { pollingInterval: 60 * 1000 },
  );
  return getBindingQuota(limits);
}
