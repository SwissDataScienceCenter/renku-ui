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

import { describe, expect, it } from "vitest";

import { getBindingQuota, quotaPercentLeft } from "./resourceUsage.utils";

const weekly = "2026-12-14T00:00:00Z";

describe("getBindingQuota", () => {
  it("returns null when both limits are unlimited", () => {
    expect(
      getBindingQuota({
        pool_id: 1,
        user_limit: { limit: -1, usage: 5 },
        total_limit: { limit: -1, usage: 50 },
      }),
    ).toBeNull();
  });

  it("picks the limit with fewer credits left, not the lower percentage", () => {
    // user: 60% left = 60 credits, pool: 10% left = 100 credits -> user binds
    expect(
      getBindingQuota({
        pool_id: 1,
        user_limit: { limit: 100, usage: 40, end_date: weekly },
        total_limit: { limit: 1000, usage: 900 },
      }),
    ).toEqual({ scope: "user", limit: 100, remaining: 60, resetsAt: weekly });
  });

  it("picks the pool when it has fewer credits left and clamps overuse to 0", () => {
    expect(
      getBindingQuota({
        pool_id: 1,
        user_limit: { limit: 100, usage: 10, end_date: weekly },
        total_limit: { limit: 1000, usage: 1200 },
      }),
    ).toEqual({
      scope: "pool",
      limit: 1000,
      remaining: 0,
      resetsAt: undefined,
    });
  });

  it("ignores a positive limit with unknown usage but keeps a zero allowance", () => {
    expect(
      getBindingQuota({
        pool_id: 1,
        user_limit: { limit: 0 },
        total_limit: { limit: 1000 },
      }),
    ).toEqual({ scope: "user", limit: 0, remaining: 0, resetsAt: undefined });
  });
});

describe("quotaPercentLeft", () => {
  it("formats the remaining share", () => {
    expect(quotaPercentLeft({ scope: "user", limit: 100, remaining: 40 })).toBe(
      "40%",
    );
    expect(quotaPercentLeft({ scope: "user", limit: 1000, remaining: 1 })).toBe(
      "<1%",
    );
    expect(quotaPercentLeft({ scope: "pool", limit: 0, remaining: 0 })).toBe(
      "0%",
    );
  });
});
