/*!
 * Copyright 2024 - Swiss Data Science Center (SDSC)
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
 * limitations under the License
 */

import { skipToken } from "@reduxjs/toolkit/query";
import { useMemo } from "react";

import { CLOUD_OPTIONS_OVERRIDE } from "../../cloudStorage/projectCloudStorage.constants";
import type { SessionStartDataConnectorConfiguration } from "../../sessionsV2/startSessionOptionsV2.types";
import { RCloneOption } from "../api/data-connectors.api";
import type { DataConnectorRead } from "../api/data-connectors.api";
import { useGetDataConnectorsListSecretsQuery } from "../api/data-connectors.enhanced-api";

export interface DataConnectorConfiguration extends Omit<
  SessionStartDataConnectorConfiguration,
  "cloudStorage"
> {
  dataConnector: DataConnectorRead;
}

interface UseDataSourceConfigurationArgs {
  dataConnectors: DataConnectorRead[] | undefined;
  refetchOnFocus?: boolean;
}

export default function useDataConnectorConfiguration({
  dataConnectors,
  refetchOnFocus = false,
}: UseDataSourceConfigurationArgs) {
  const {
    data: dataConnectorSecrets,
    isFetching,
    isLoading,
    isUninitialized,
  } = useGetDataConnectorsListSecretsQuery(
    dataConnectors != null
      ? { dataConnectorIds: dataConnectors.map((dc) => dc.id) }
      : skipToken,
    { refetchOnFocus },
  );
  const dataConnectorConfigs = useMemo(
    () =>
      dataConnectors?.map((dataConnector) => {
        const storageDefinition = dataConnector.storage;
        const defSensitiveFieldsMap: Record<string, RCloneOption> = {};
        if (dataConnector.storage.sensitive_fields != null) {
          dataConnector.storage.sensitive_fields.forEach((f) => {
            if (f.name != null) defSensitiveFieldsMap[f.name] = f;
          });
        }
        const configSensitiveFields = Object.keys(
          storageDefinition.configuration,
        ).filter((key) => defSensitiveFieldsMap[key] != null);

        const overrides =
          storageDefinition.storage_type != null
            ? CLOUD_OPTIONS_OVERRIDE[storageDefinition.storage_type]
            : undefined;

        const sensitiveFieldDefinitions = configSensitiveFields
          .filter((key) => defSensitiveFieldsMap[key].name != null)
          .map((key) => {
            const { help, name } = defSensitiveFieldsMap[key];
            return {
              help: overrides?.[key]?.help ?? help ?? "",
              friendlyName: overrides?.[key]?.friendlyName ?? name ?? key,
              name: name ?? key,
              value: "",
            };
          });

        const sensitiveFieldValues: SessionStartDataConnectorConfiguration["sensitiveFieldValues"] =
          {};
        configSensitiveFields.forEach((key) => {
          const { name } = defSensitiveFieldsMap[key];
          if (name == null) return;
          sensitiveFieldValues[name] = "";
        });
        const savedCredentialFields = dataConnectorSecrets
          ? dataConnectorSecrets[dataConnector.id]?.map((s) => s.name)
          : [];
        const result: SessionStartDataConnectorConfiguration = {
          active: true,
          dataConnector,
          saveCredentials: false,
          savedCredentialFields,
          sensitiveFieldDefinitions,
          sensitiveFieldValues,
          skip: false,
          touched: false,
        };
        return result;
      }),
    [dataConnectors, dataConnectorSecrets],
  );

  return {
    dataConnectorConfigs,
    isReadyDataConnectorConfigs:
      dataConnectors != null &&
      !isUninitialized &&
      !isLoading &&
      (dataConnectorSecrets != null || !isFetching),
  };
}
