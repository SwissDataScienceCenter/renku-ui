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

import type { SessionSecretSlotWithSecret } from "../ProjectPageV2/ProjectPageContent/SessionSecrets/sessionSecrets.types";
import type { GetRepositoriesApiResponse } from "../repositories/api/repositories.api";
import type { SshKey } from "../usersV2/api/users.api";
import type { SessionLauncher } from "./api/sessionLaunchersV2.api";
import { sshKeyNeedsAttention } from "./sessionLaunchValidation.utils";
import {
  sharedPrerequisiteStepItems,
  stepsWithItems,
  type SessionLaunchSnapshotItem,
  type SharedPrerequisiteStepId,
  type SharedPrerequisiteStepsInput,
} from "./sharedPrerequisites.utils";
import type { SessionStartDataConnectorConfiguration } from "./startSessionOptionsV2.types";

export type SessionLaunchStepId =
  | "resourceClass"
  | "image"
  | SharedPrerequisiteStepId
  | "sshKey";

export interface SessionLaunchSnapshotStep {
  id: SessionLaunchStepId;
  items: SessionLaunchSnapshotItem[];
}

export interface SessionLaunchSnapshot {
  steps: SessionLaunchSnapshotStep[];
}

export interface SessionLaunchSnapshotInput extends SharedPrerequisiteStepsInput {
  resourceClassRequired: boolean;
  imageRequired: boolean;
  imageLabel: string;
  sshRequired: boolean;
}

const LAUNCH_STEP_ORDER: SessionLaunchStepId[] = [
  "resourceClass",
  "image",
  "repositories",
  "expiredDataConnectors",
  "sessionSecrets",
  "sshKey",
  "storageCredentials",
];

export function isSessionLaunchStepId(
  stepId: string,
): stepId is SessionLaunchStepId {
  return (LAUNCH_STEP_ORDER as readonly string[]).includes(stepId);
}

export function buildSessionLaunchSnapshot(
  input: SessionLaunchSnapshotInput,
): SessionLaunchSnapshot {
  return {
    steps: stepsWithItems(LAUNCH_STEP_ORDER, {
      resourceClass: input.resourceClassRequired
        ? [{ id: "resource-class", label: "Resource class" }]
        : [],
      image: input.imageRequired
        ? [{ id: "environment-image", label: input.imageLabel }]
        : [],
      repositories: input.repositories,
      expiredDataConnectors: input.expiredDataConnectors,
      sessionSecrets: input.sessionSecrets,
      storageCredentials: input.storageCredentials,
      sshKey: input.sshRequired ? [{ id: "ssh-key", label: "SSH key" }] : [],
    }),
  };
}

export interface SessionLaunchSnapshotSource {
  containerImage: string;
  dataConnectors: SessionStartDataConnectorConfiguration[] | undefined;
  hasWritePermission: boolean;
  isCustomLaunch: boolean;
  isExternalImageEnvironment: boolean;
  launcher: SessionLauncher;
  launcherClassAvailable: boolean;
  launcherResourcesError: unknown;
  remotePoolAttention: boolean;
  remotePoolAttentionSettled: boolean;
  repositories: GetRepositoriesApiResponse[] | undefined;
  sessionImageAccessible: boolean | undefined;
  sessionSecretSlotsWithSecrets:
    | SessionSecretSlotWithSecret[]
    | null
    | undefined;
  settled: boolean;
  sshKeys: SshKey[] | undefined;
}

export function sessionLaunchSnapshotInput(
  source: SessionLaunchSnapshotSource,
): SessionLaunchSnapshotInput | null {
  const resourceClassAlreadyRequired =
    source.isCustomLaunch || !source.launcherClassAvailable;
  if (
    !source.settled ||
    source.dataConnectors == null ||
    source.launcherResourcesError != null ||
    (!resourceClassAlreadyRequired && !source.remotePoolAttentionSettled)
  ) {
    return null;
  }
  const dataConnectors = source.dataConnectors;
  return {
    resourceClassRequired:
      resourceClassAlreadyRequired || source.remotePoolAttention,
    imageRequired:
      source.isExternalImageEnvironment &&
      source.sessionImageAccessible !== true,
    imageLabel: source.containerImage || "Environment image",
    sshRequired: sshKeyNeedsAttention(source.launcher, source.sshKeys),
    ...sharedPrerequisiteStepItems({
      dataConnectors,
      hasWritePermission: source.hasWritePermission,
      repositories: source.repositories,
      sessionSecretSlotsWithSecrets: source.sessionSecretSlotsWithSecrets,
    }),
  };
}

export interface ResourceClassStepProgressInput {
  diskValid: boolean;
  hasResourceClass: boolean;
  isCheckUnsettled: boolean;
  warningCount: number;
  warningsSkipped: boolean;
}

export type ResourceClassStepProgress =
  | { state: "required" }
  | { state: "checking" }
  | { state: "pending"; count: number }
  | { state: "done" };

export function getResourceClassStepProgress(
  input: ResourceClassStepProgressInput,
): ResourceClassStepProgress {
  if (!input.hasResourceClass || !input.diskValid) {
    return { state: "required" };
  }
  if (input.isCheckUnsettled) {
    return { state: "checking" };
  }
  if (input.warningsSkipped) {
    return { state: "done" };
  }
  if (input.warningCount > 0) {
    return { state: "pending", count: input.warningCount };
  }
  return { state: "done" };
}
