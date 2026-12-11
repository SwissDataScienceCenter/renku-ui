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

import type { DataConnectorRead } from "../dataConnectorsV2/api/data-connectors.api";
import type { DataConnectorConfiguration } from "../dataConnectorsV2/components/useDataConnectorConfiguration.hook";
import {
  applyStorageCredentialUpdate,
  isStorageCredentialResolved,
  mergeStorageCredentialServerFields,
} from "./sessionStorageCredentials.utils";

function connector(
  id: string,
  overrides: Partial<DataConnectorConfiguration> = {},
): DataConnectorConfiguration {
  return {
    active: true,
    skip: false,
    touched: false,
    dataConnector: { id, name: id } as DataConnectorRead,
    sensitiveFieldDefinitions: [],
    sensitiveFieldValues: { password: "" },
    saveCredentials: false,
    savedCredentialFields: [],
    ...overrides,
  };
}

function tested(id: string, password: string): DataConnectorConfiguration {
  return connector(id, {
    touched: true,
    sensitiveFieldValues: { password },
  });
}

describe("isStorageCredentialResolved", () => {
  it("is true when the config is skipped or touched with every value filled", () => {
    expect(isStorageCredentialResolved(connector("a"))).toBe(false);
    expect(isStorageCredentialResolved(tested("a", "secret"))).toBe(true);
    expect(isStorageCredentialResolved(connector("a", { skip: true }))).toBe(
      true,
    );
    expect(
      isStorageCredentialResolved(
        connector("a", {
          touched: true,
          sensitiveFieldValues: { password: "" },
        }),
      ),
    ).toBe(false);
  });
});

describe("mergeStorageCredentialServerFields", () => {
  it("keeps the same list when skip and saved fields are unchanged", () => {
    const current = [connector("a", { savedCredentialFields: ["token"] })];
    const incoming = [
      connector("a", {
        savedCredentialFields: ["token"],
        sensitiveFieldValues: { password: "server" },
      }),
    ];

    expect(mergeStorageCredentialServerFields(current, incoming)).toBe(current);
  });

  it("copies skip and saved fields without replacing typed values", () => {
    const current = [
      connector("a", { sensitiveFieldValues: { password: "typed" } }),
    ];
    const incoming = [
      connector("a", {
        savedCredentialFields: ["password"],
        sensitiveFieldValues: { password: "" },
        skip: true,
      }),
      connector("other"),
    ];

    const next = mergeStorageCredentialServerFields(current, incoming);

    expect(next).not.toBe(current);
    expect(next[0]?.skip).toBe(true);
    expect(next[0]?.savedCredentialFields).toEqual(["password"]);
    expect(next[0]?.sensitiveFieldValues.password).toBe("typed");
  });
});

describe("storage credential list updates", () => {
  it("keeps an earlier success when a later success is applied to that result", () => {
    const initial = [connector("a"), connector("b")];
    const afterA = applyStorageCredentialUpdate(
      initial,
      "a",
      tested("a", "one"),
    );
    const afterB = applyStorageCredentialUpdate(
      afterA,
      "b",
      tested("b", "two"),
    );

    expect(
      afterB.map((config) => config.sensitiveFieldValues.password),
    ).toEqual(["one", "two"]);
    expect(afterB.every(isStorageCredentialResolved)).toBe(true);
  });

  it("leaves an already tested connector unchanged", () => {
    const initial = [tested("a", "one")];
    const next = applyStorageCredentialUpdate(
      initial,
      "a",
      tested("a", "other"),
    );

    expect(next).toBe(initial);
  });
});
