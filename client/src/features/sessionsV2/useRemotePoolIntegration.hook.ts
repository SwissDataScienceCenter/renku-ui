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

import {
  useGetOauth2ConnectionsQuery,
  useGetOauth2ProvidersQuery,
} from "../connectedServices/api/connectedServices.api";
import type { ResourcePoolWithIdFiltered } from "./api/computeResources.api";
import { getRemotePoolIntegrationId } from "./session.utils";

export interface RemotePoolIntegration {
  providerId?: string;
  providerName: string;
  isLoading: boolean;
  needsConnection: boolean;
}

export default function useRemotePoolIntegration(
  resourcePool: Pick<ResourcePoolWithIdFiltered, "remote"> | undefined,
): RemotePoolIntegration {
  const providerId = getRemotePoolIntegrationId(resourcePool);
  const { data: providers, isLoading: isLoadingProviders } =
    useGetOauth2ProvidersQuery(providerId ? undefined : skipToken);
  const { data: connections, isLoading: isLoadingConnections } =
    useGetOauth2ConnectionsQuery(providerId ? undefined : skipToken);

  const provider = providers?.find(({ id }) => id === providerId);
  const isConnected =
    connections == null
      ? undefined
      : connections.some(
          (connection) =>
            connection.provider_id === providerId &&
            connection.status === "connected",
        );

  return {
    providerId,
    providerName: provider?.display_name ?? providerId ?? "remote",
    isLoading:
      providerId != null && (isLoadingProviders || isLoadingConnections),
    needsConnection: providerId != null && isConnected === false,
  };
}
