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

import type { SessionSecretSlotWithSecret } from "../../../ProjectPageV2/ProjectPageContent/SessionSecrets/sessionSecrets.types";
import type { GetRepositoriesApiResponse } from "../../../repositories/api/repositories.api";
import {
  dataConnectorsNeedCredentials,
  dataConnectorsShouldSaveCredentials,
} from "../../sessionLaunchValidation.utils";
import {
  buildSharedPrerequisiteSteps,
  sharedPrerequisiteStepItems,
  type SharedPrerequisiteStep,
  type SharedPrerequisiteStepsInput,
} from "../../sessionLaunchWizard.utils";
import type { SessionStartDataConnectorConfiguration } from "../../startSessionOptionsV2.types";

export interface JobSubmitSnapshot {
  steps: SharedPrerequisiteStep[];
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

export function buildJobSubmitSnapshot(
  input: SharedPrerequisiteStepsInput,
): JobSubmitSnapshot {
  return { steps: buildSharedPrerequisiteSteps(input) };
}

export function jobSubmitSnapshotInput(
  source: JobSubmitSnapshotSource,
): SharedPrerequisiteStepsInput | null {
  if (
    !source.settled ||
    source.dataConnectors == null ||
    source.launcherResourcesError != null
  ) {
    return null;
  }
  return sharedPrerequisiteStepItems({
    dataConnectors: source.dataConnectors,
    hasWritePermission: source.hasWritePermission,
    repositories: source.repositories,
    sessionSecretSlotsWithSecrets: source.sessionSecretSlotsWithSecrets,
  });
}

export function jobCredentialsReadyToSave(
  configs: SessionStartDataConnectorConfiguration[] | undefined,
): boolean {
  return (
    configs != null &&
    !dataConnectorsNeedCredentials(configs) &&
    dataConnectorsShouldSaveCredentials(configs)
  );
}
