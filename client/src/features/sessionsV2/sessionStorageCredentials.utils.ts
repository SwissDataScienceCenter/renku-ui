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

import type { DataConnectorConfiguration } from "../dataConnectorsV2/components/useDataConnectorConfiguration.hook";

export function isStorageCredentialTested(
  config: DataConnectorConfiguration,
): boolean {
  if (!config.touched || config.skip) {
    return false;
  }
  const values = Object.values(config.sensitiveFieldValues);
  return values.length > 0 && values.every((value) => value !== "");
}

export function isStorageCredentialResolved(
  config: DataConnectorConfiguration,
): boolean {
  return config.skip || isStorageCredentialTested(config);
}

export function storageCredentialList(
  otherConfigs: DataConnectorConfiguration[],
  credentialConfigs: DataConnectorConfiguration[],
): DataConnectorConfiguration[] {
  return [...otherConfigs, ...credentialConfigs];
}

export function sameFieldNames(
  left: readonly string[],
  right: readonly string[],
): boolean {
  if (left.length !== right.length) {
    return false;
  }
  const rightNames = new Set(right);
  return left.every((name) => rightNames.has(name));
}

/** Copies `skip` and saved field names onto the open form without replacing typed values. */
export function mergeStorageCredentialServerFields(
  current: DataConnectorConfiguration[],
  incoming: readonly DataConnectorConfiguration[],
): DataConnectorConfiguration[] {
  let changed = false;
  const next = current.map((config) => {
    const fresh = incoming.find(
      (candidate) => candidate.dataConnector.id === config.dataConnector.id,
    );
    if (fresh == null) {
      return config;
    }
    const sameSaved = sameFieldNames(
      config.savedCredentialFields,
      fresh.savedCredentialFields,
    );
    if (config.skip === fresh.skip && sameSaved) {
      return config;
    }
    changed = true;
    return {
      ...config,
      savedCredentialFields: fresh.savedCredentialFields,
      skip: fresh.skip,
    };
  });
  return changed ? next : current;
}

export function applyStorageCredentialUpdate(
  configs: DataConnectorConfiguration[],
  id: string,
  nextConfig: DataConnectorConfiguration,
): DataConnectorConfiguration[] {
  if (
    configs.some(
      (config) =>
        config.dataConnector.id === id && isStorageCredentialTested(config),
    )
  ) {
    return configs;
  }
  let changed = false;
  const next = configs.map((config) => {
    if (config.dataConnector.id !== id) {
      return config;
    }
    changed = true;
    return nextConfig;
  });
  return changed ? next : configs;
}
