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

import { getRepositoryName } from "../ProjectPageV2/ProjectPageContent/CodeRepositories/repositories.utils";
import type { SessionSecretSlotWithSecret } from "../ProjectPageV2/ProjectPageContent/SessionSecrets/sessionSecrets.types";
import type { GetRepositoriesApiResponse } from "../repositories/api/repositories.api";
import {
  doesCloudStorageNeedCredentials,
  isDataConnectorExpired,
  repositoriesNeedAttention,
} from "./sessionLaunchValidation.utils";
import { sameFieldNames } from "./sessionStorageCredentials.utils";
import type { SessionStartDataConnectorConfiguration } from "./startSessionOptionsV2.types";

export const SHARED_PREREQUISITE_STEP_IDS = [
  "repositories",
  "expiredDataConnectors",
  "sessionSecrets",
  "storageCredentials",
] as const;

export type SharedPrerequisiteStepId =
  (typeof SHARED_PREREQUISITE_STEP_IDS)[number];

export function isSharedPrerequisiteStepId(
  stepId: string,
): stepId is SharedPrerequisiteStepId {
  return (SHARED_PREREQUISITE_STEP_IDS as readonly string[]).includes(stepId);
}

export interface SessionLaunchSnapshotItem {
  id: string;
  label: string;
}

export interface SharedPrerequisiteStep {
  id: SharedPrerequisiteStepId;
  items: SessionLaunchSnapshotItem[];
}

export type SharedPrerequisiteStepsInput = Record<
  SharedPrerequisiteStepId,
  SessionLaunchSnapshotItem[]
>;

export function stepsWithItems<StepId extends string>(
  order: readonly StepId[],
  itemsByStep: Record<StepId, SessionLaunchSnapshotItem[]>,
): { id: StepId; items: SessionLaunchSnapshotItem[] }[] {
  return order.flatMap((id) => {
    const items = itemsByStep[id];
    return items.length > 0 ? [{ id, items }] : [];
  });
}

export function buildSharedPrerequisiteSteps(
  input: SharedPrerequisiteStepsInput,
): SharedPrerequisiteStep[] {
  return stepsWithItems(SHARED_PREREQUISITE_STEP_IDS, input);
}

export function withCredentialsSkipped(
  configs: SessionStartDataConnectorConfiguration[],
): SessionStartDataConnectorConfiguration[] {
  return configs.map((config) =>
    doesCloudStorageNeedCredentials(config)
      ? { ...config, active: false, saveCredentials: false, skip: true }
      : config,
  );
}

export function applyLaunchSkips(
  configs: SessionStartDataConnectorConfiguration[],
  stepIds: readonly SharedPrerequisiteStepId[],
): SessionStartDataConnectorConfiguration[] {
  const withExpired = stepIds.includes("expiredDataConnectors")
    ? withExpiredConnectorsSkipped(configs)
    : configs;
  return stepIds.includes("storageCredentials")
    ? withCredentialsSkipped(withExpired)
    : withExpired;
}

export function sharedPrerequisiteStepItems(source: {
  dataConnectors: SessionStartDataConnectorConfiguration[];
  hasWritePermission: boolean;
  repositories: GetRepositoriesApiResponse[] | undefined;
  sessionSecretSlotsWithSecrets:
    | SessionSecretSlotWithSecret[]
    | null
    | undefined;
}): SharedPrerequisiteStepsInput {
  return {
    repositories: repositoryItems(
      source.repositories,
      source.hasWritePermission,
    ),
    expiredDataConnectors: connectorItems(
      source.dataConnectors,
      isDataConnectorExpired,
    ),
    sessionSecrets: secretItems(source.sessionSecretSlotsWithSecrets),
    storageCredentials: connectorItems(
      source.dataConnectors,
      doesCloudStorageNeedCredentials,
    ),
  };
}

export function countResolvedRepositories(
  items: readonly SessionLaunchSnapshotItem[],
  repositories: GetRepositoriesApiResponse[] | undefined,
  hasWritePermission: boolean,
): number {
  return items.filter((item) => {
    const matches = repositories?.filter(
      (repository) => repository.url === item.id,
    );
    return (
      matches != null &&
      matches.length > 0 &&
      !repositoriesNeedAttention(matches, hasWritePermission)
    );
  }).length;
}

export function countResolvedConnectors(
  items: readonly SessionLaunchSnapshotItem[],
  configs: SessionStartDataConnectorConfiguration[] | undefined,
  needsAttention: (config: SessionStartDataConnectorConfiguration) => boolean,
): number {
  return items.filter((item) => {
    const config = configs?.find(
      (candidate) => candidate.dataConnector.id === item.id,
    );
    return config != null && !needsAttention(config);
  }).length;
}

export function countResolvedSecrets(
  items: readonly SessionLaunchSnapshotItem[],
  slots: SessionSecretSlotWithSecret[] | null | undefined,
): number {
  return items.filter((item) =>
    slots?.some(
      (slot) => slot.secretSlot.id === item.id && slot.secretId != null,
    ),
  ).length;
}

export interface SharedStepProgress {
  dataConnectors: SessionStartDataConnectorConfiguration[] | undefined;
  hasWritePermission: boolean;
  repositories: GetRepositoriesApiResponse[] | undefined;
  sessionSecretSlotsWithSecrets:
    | SessionSecretSlotWithSecret[]
    | null
    | undefined;
  skipped: boolean;
}

export function countResolvedSharedStep(
  step: SharedPrerequisiteStep,
  progress: SharedStepProgress,
): number {
  if (progress.skipped) {
    return step.items.length;
  }
  switch (step.id) {
    case "repositories":
      return countResolvedRepositories(
        step.items,
        progress.repositories,
        progress.hasWritePermission,
      );
    case "expiredDataConnectors":
      return countResolvedConnectors(
        step.items,
        progress.dataConnectors,
        isDataConnectorExpired,
      );
    case "sessionSecrets":
      return countResolvedSecrets(
        step.items,
        progress.sessionSecretSlotsWithSecrets,
      );
    case "storageCredentials":
      return countResolvedConnectors(
        step.items,
        progress.dataConnectors,
        doesCloudStorageNeedCredentials,
      );
    default: {
      const unhandled: never = step.id;
      throw new Error(`Unknown prerequisite step: ${unhandled}`);
    }
  }
}

export function repositoryItems(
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

export function connectorItems(
  configs: SessionStartDataConnectorConfiguration[],
  needsAttention: (config: SessionStartDataConnectorConfiguration) => boolean,
): SessionLaunchSnapshotItem[] {
  return configs.filter(needsAttention).map((config) => ({
    id: config.dataConnector.id,
    label: config.dataConnector.name,
  }));
}

export function secretItems(
  slots: SessionSecretSlotWithSecret[] | null | undefined,
): SessionLaunchSnapshotItem[] {
  return (slots ?? [])
    .filter((slot) => slot.secretId == null)
    .map((slot) => ({
      id: slot.secretSlot.id,
      label: slot.secretSlot.name,
    }));
}

export function mergeConnectorServerFields(
  current: SessionStartDataConnectorConfiguration[],
  incoming: readonly SessionStartDataConnectorConfiguration[],
): SessionStartDataConnectorConfiguration[] {
  let changed = false;
  const next = current.map((config) => {
    const fresh = incoming.find(
      (candidate) => candidate.dataConnector.id === config.dataConnector.id,
    );
    if (fresh == null) {
      return config;
    }
    const sameExpiry =
      config.dataConnector.expires_at === fresh.dataConnector.expires_at;
    const sameSaved = sameFieldNames(
      config.savedCredentialFields,
      fresh.savedCredentialFields,
    );
    if (sameExpiry && sameSaved) {
      return config;
    }
    changed = true;
    return {
      ...config,
      dataConnector: {
        ...config.dataConnector,
        expires_at: fresh.dataConnector.expires_at,
      },
      savedCredentialFields: fresh.savedCredentialFields,
    };
  });
  return changed ? next : current;
}

export function withExpiredConnectorsSkipped(
  configs: SessionStartDataConnectorConfiguration[],
): SessionStartDataConnectorConfiguration[] {
  return configs.map((config) =>
    isDataConnectorExpired(config)
      ? { ...config, active: false, skip: true }
      : config,
  );
}
