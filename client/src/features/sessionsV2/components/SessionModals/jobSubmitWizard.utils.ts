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

import { getRepositoryName } from "../../../ProjectPageV2/ProjectPageContent/CodeRepositories/repositories.utils";
import type { SessionSecretSlotWithSecret } from "../../../ProjectPageV2/ProjectPageContent/SessionSecrets/sessionSecrets.types";
import type { GetRepositoriesApiResponse } from "../../../repositories/api/repositories.api";
import {
  dataConnectorsNeedCredentials,
  dataConnectorsShouldSaveCredentials,
  doesCloudStorageNeedCredentials,
  isDataConnectorExpired,
  repositoriesNeedAttention,
} from "../../sessionLaunchValidation.utils";
import {
  applyLaunchSkips,
  type SessionLaunchSnapshotItem,
  type SessionLaunchStepId,
} from "../../sessionLaunchWizard.utils";
import type { SessionStartDataConnectorConfiguration } from "../../startSessionOptionsV2.types";

export type JobSubmitStepId =
  | "repositories"
  | "expiredDataConnectors"
  | "sessionSecrets"
  | "storageCredentials";

export interface JobSubmitSnapshotStep {
  id: JobSubmitStepId;
  items: SessionLaunchSnapshotItem[];
}

export interface JobSubmitSnapshot {
  steps: JobSubmitSnapshotStep[];
}

export interface JobSubmitSnapshotInput {
  repositories: SessionLaunchSnapshotItem[];
  expiredConnectors: SessionLaunchSnapshotItem[];
  secrets: SessionLaunchSnapshotItem[];
  credentials: SessionLaunchSnapshotItem[];
}

const STEP_ORDER: JobSubmitStepId[] = [
  "repositories",
  "expiredDataConnectors",
  "sessionSecrets",
  "storageCredentials",
];

export function buildJobSubmitSnapshot(
  input: JobSubmitSnapshotInput,
): JobSubmitSnapshot {
  const itemsByStep: Record<JobSubmitStepId, SessionLaunchSnapshotItem[]> = {
    repositories: input.repositories,
    expiredDataConnectors: input.expiredConnectors,
    sessionSecrets: input.secrets,
    storageCredentials: input.credentials,
  };
  return {
    steps: STEP_ORDER.flatMap((id) => {
      const items = itemsByStep[id];
      return items.length > 0 ? [{ id, items }] : [];
    }),
  };
}

export interface JobSubmitSnapshotSource {
  dataConnectors: SessionStartDataConnectorConfiguration[] | undefined;
  hasWritePermission: boolean;
  launcherResourcesError: unknown;
  repositories: GetRepositoriesApiResponse[] | undefined;
  sessionSecretSlotsWithSecrets:
    | SessionSecretSlotWithSecret[]
    | null
    | undefined;
  settled: boolean;
}

export function jobSubmitSnapshotInput(
  source: JobSubmitSnapshotSource,
): JobSubmitSnapshotInput | null {
  if (
    !source.settled ||
    source.dataConnectors == null ||
    source.launcherResourcesError != null
  ) {
    return null;
  }
  return {
    repositories: repositoryItems(
      source.repositories,
      source.hasWritePermission,
    ),
    expiredConnectors: connectorItems(
      source.dataConnectors,
      isDataConnectorExpired,
    ),
    secrets: secretItems(source.sessionSecretSlotsWithSecrets),
    credentials: connectorItems(
      source.dataConnectors,
      doesCloudStorageNeedCredentials,
    ),
  };
}

export function applyJobSubmitSkips(
  configs: SessionStartDataConnectorConfiguration[],
  stepIds: JobSubmitStepId[],
): SessionStartDataConnectorConfiguration[] {
  return applyLaunchSkips(configs, stepIds as SessionLaunchStepId[]);
}

/** True once credentials are filled and at least one connector asked to save them. */
export function jobCredentialsReadyToSave(
  configs: SessionStartDataConnectorConfiguration[] | undefined,
): boolean {
  return (
    configs != null &&
    !dataConnectorsNeedCredentials(configs) &&
    dataConnectorsShouldSaveCredentials(configs)
  );
}

function repositoryItems(
  repositories: GetRepositoriesApiResponse[] | undefined,
  hasWritePermission: boolean,
): SessionLaunchSnapshotItem[] {
  return (repositories ?? [])
    .filter((repository) =>
      repositoriesNeedAttention([repository], hasWritePermission),
    )
    .map((repository) => ({
      id: repository.url,
      label: getRepositoryName(repository.url),
    }));
}

function connectorItems(
  configs: SessionStartDataConnectorConfiguration[],
  needsAttention: (config: SessionStartDataConnectorConfiguration) => boolean,
): SessionLaunchSnapshotItem[] {
  return configs.filter(needsAttention).map((config) => ({
    id: config.dataConnector.id,
    label: config.dataConnector.name,
  }));
}

function secretItems(
  slots: SessionSecretSlotWithSecret[] | null | undefined,
): SessionLaunchSnapshotItem[] {
  return (slots ?? [])
    .filter((slot) => slot.secretId == null)
    .map((slot) => ({
      id: slot.secretSlot.id,
      label: slot.secretSlot.name,
    }));
}
