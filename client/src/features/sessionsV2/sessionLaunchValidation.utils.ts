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

import { DateTime } from "luxon";

import { ensureDateTime } from "~/utils/helpers/DateTimeUtils";
import { shouldInterrupt } from "../ProjectPageV2/ProjectPageContent/CodeRepositories/repositories.utils";
import type { SessionSecretSlotWithSecret } from "../ProjectPageV2/ProjectPageContent/SessionSecrets/sessionSecrets.types";
import type { GetRepositoriesApiResponse } from "../repositories/api/repositories.api";
import { storageSecretNameToFieldName } from "../secretsV2/secrets.utils";
import type { SshKey } from "../usersV2/api/users.api";
import type { SessionLauncher } from "./api/sessionLaunchersV2.api";
import type { RemotePoolRequiredEnvVariable } from "./session.constants";
import type { SessionStartDataConnectorConfiguration } from "./startSessionOptionsV2.types";

export function doesCloudStorageNeedCredentials(
  config: SessionStartDataConnectorConfiguration,
): boolean {
  if (!config.active || config.skip) {
    return false;
  }

  const sensitiveFields = Object.keys(config.sensitiveFieldValues);
  const credentialFieldDict = config.savedCredentialFields
    ? Object.fromEntries(
        config.savedCredentialFields?.map((field) => [
          storageSecretNameToFieldName({ name: field }),
          true,
        ]),
      )
    : {};
  if (sensitiveFields.every((key) => credentialFieldDict[key] != null)) {
    return false;
  }
  return Object.values(config.sensitiveFieldValues).some(
    (value) => value === "",
  );
}

export function shouldCloudStorageSaveCredentials(
  config: SessionStartDataConnectorConfiguration,
): boolean {
  return config.saveCredentials;
}

export function repositoriesNeedAttention(
  repositories: GetRepositoriesApiResponse[] | undefined,
  hasWritePermission: boolean,
): boolean {
  if (!repositories) {
    return false;
  }
  return repositories.some(
    (repo) =>
      repo.error ||
      (repo.data && shouldInterrupt(repo.data, hasWritePermission)),
  );
}

export function allSessionSecretsReady(
  sessionSecretSlotsWithSecrets: SessionSecretSlotWithSecret[] | null,
): boolean {
  if (!sessionSecretSlotsWithSecrets?.length) {
    return true;
  }
  return sessionSecretSlotsWithSecrets.every(({ secretId }) => secretId);
}

export function secretsNeedAttention(
  sessionSecretSlotsWithSecrets: SessionSecretSlotWithSecret[] | null,
): boolean {
  if (!sessionSecretSlotsWithSecrets?.length) {
    return false;
  }
  return !allSessionSecretsReady(sessionSecretSlotsWithSecrets);
}

export function dataConnectorsNeedCredentials(
  configs: SessionStartDataConnectorConfiguration[] | undefined,
): boolean {
  return configs?.some(doesCloudStorageNeedCredentials) ?? false;
}

export function dataConnectorsShouldSaveCredentials(
  configs: SessionStartDataConnectorConfiguration[] | undefined,
): boolean {
  return configs?.some(shouldCloudStorageSaveCredentials) ?? false;
}

export function isDataConnectorExpired(
  config: SessionStartDataConnectorConfiguration,
): boolean {
  if (!config.active || config.skip) {
    return false;
  }
  const { dataConnector } = config;
  return (
    !!dataConnector.expires_at &&
    ensureDateTime(dataConnector.expires_at) < DateTime.now()
  );
}

export function dataConnectorsHaveExpired(
  configs: SessionStartDataConnectorConfiguration[] | undefined,
): boolean {
  return configs?.some(isDataConnectorExpired) ?? false;
}

/**
 * Image mismatch, missing variables and a missing integration connection each
 * count as one warning.
 */
export function countRemotePoolWarningCategories(
  missingEnvVariables: readonly RemotePoolRequiredEnvVariable[],
  isImageCompatible: boolean | undefined,
  needsIntegration?: boolean,
): number {
  const missingVariables = missingEnvVariables.length > 0 ? 1 : 0;
  const incompatibleImage = isImageCompatible === false ? 1 : 0;
  const missingIntegration = needsIntegration === true ? 1 : 0;
  return missingVariables + incompatibleImage + missingIntegration;
}

export function remotePoolNeedsAttention(
  missingEnvVariables: RemotePoolRequiredEnvVariable[],
  isImageCompatible: boolean | undefined,
  needsIntegration?: boolean,
): boolean {
  return (
    countRemotePoolWarningCategories(
      missingEnvVariables,
      isImageCompatible,
      needsIntegration,
    ) > 0
  );
}

export function sshKeyNeedsAttention(
  launcher: SessionLauncher,
  sshKeys: SshKey[] | undefined,
): boolean {
  if (
    !("build_parameters" in launcher.environment) ||
    launcher.environment.build_parameters?.frontend_variant !== "ssh"
  ) {
    return false;
  }
  return !sshKeys || sshKeys.length === 0;
}
