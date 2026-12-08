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

import cx from "classnames";
import { useEffect, useMemo, useRef, useState } from "react";

import { WarnAlert } from "~/components/Alert";
import RtkOrDataServicesError from "~/components/errors/RtkOrDataServicesError";
import ProgressStepsIndicator, {
  ProgressStyle,
  ProgressType,
  StatusStepProgressBar,
  StepsProgressBar,
} from "~/components/progress/ProgressSteps";
import { configsAfterCredentialSave } from "../cloudStorage/projectCloudStorage.utils";
import { usePatchDataConnectorsByDataConnectorIdSecretsMutation } from "../dataConnectorsV2/api/data-connectors.enhanced-api";
import { shouldCloudStorageSaveCredentials } from "./sessionLaunchValidation.utils";
import type { SessionStartDataConnectorConfiguration } from "./startSessionOptionsV2.types";

import progressBoxStyles from "~/components/progress/ProgressBox.module.scss";

export interface CredentialSaveResult {
  failedIds: readonly string[];
  error?: CredentialSaveError;
}

export type CredentialSaveError = NonNullable<
  ReturnType<
    typeof usePatchDataConnectorsByDataConnectorIdSecretsMutation
  >[1]["error"]
>;

function isAbortError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error != null &&
    "name" in error &&
    error.name === "AbortError"
  );
}

export function retainFailedCredentialSaves(
  configs: SessionStartDataConnectorConfiguration[],
  failedIds: readonly string[],
): SessionStartDataConnectorConfiguration[] {
  const failed = new Set(failedIds);
  return configs.map((config) =>
    failed.has(config.dataConnector.id)
      ? { ...config, saveCredentials: true }
      : config,
  );
}

export function CredentialSaveFailure({
  error,
}: {
  error?: CredentialSaveError;
}) {
  return (
    <div
      className={cx("d-flex", "flex-column", "gap-3")}
      data-cy="credential-save-error"
    >
      <WarnAlert className="mb-0" dismissible={false}>
        <p className="mb-0">
          Credentials could not be saved, so the data connector will not be
          mounted. Check the error and try again.
        </p>
      </WarnAlert>
      {error != null && (
        <RtkOrDataServicesError dismissible={false} error={error as never} />
      )}
    </div>
  );
}

interface SaveCloudStorageCredentialsProps {
  dataConnectors: SessionStartDataConnectorConfiguration[];
  onComplete: (
    configs: SessionStartDataConnectorConfiguration[],
    result: CredentialSaveResult,
  ) => void;
  title?: string;
}

export default function SaveCloudStorageCredentials({
  dataConnectors,
  onComplete,
  title = "Saving credentials",
}: SaveCloudStorageCredentialsProps) {
  const [steps, setSteps] = useState<StepsProgressBar[]>([]);
  const [saveCredentials, saveCredentialsResult] =
    usePatchDataConnectorsByDataConnectorIdSecretsMutation();

  const credentialsToSave = useMemo(() => {
    return dataConnectors
      .filter(shouldCloudStorageSaveCredentials)
      .map((cs) => ({
        storageName: cs.dataConnector.name,
        storageId: cs.dataConnector.id,
        secrets: cs.sensitiveFieldValues,
      }));
  }, [dataConnectors]);

  const [results, setResults] = useState<StatusStepProgressBar[]>(
    credentialsToSave.map(() => StatusStepProgressBar.WAITING),
  );

  const [index, setIndex] = useState(0);
  const [failedIds, setFailedIds] = useState<string[]>([]);
  const [failedError, setFailedError] =
    useState<typeof saveCredentialsResult.error>(undefined);
  const hasCompletedRef = useRef(false);

  useEffect(() => {
    const theSteps = credentialsToSave.map((cs, i) => ({
      id: i,
      status: results[i],
      step: `Saving credentials for ${cs.storageName}`,
    }));
    // TODO: fix react-hooks/set-state-in-effect
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSteps(theSteps);
  }, [credentialsToSave, results]);

  const storageToSave = credentialsToSave[index];

  useEffect(() => {
    if (storageToSave == null || index >= credentialsToSave.length) {
      return;
    }
    // TODO: fix react-hooks/set-state-in-effect
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setResults((prev) => {
      const newResults = [...prev];
      newResults[index] = StatusStepProgressBar.EXECUTING;
      return newResults;
    });
    const request = saveCredentials({
      dataConnectorId: storageToSave.storageId,
      dataConnectorSecretPatchList: Object.entries(storageToSave.secrets).map(
        ([key, value]) => ({
          name: key,
          value,
        }),
      ),
    });
    // The app runs in StrictMode, which repeats this effect on mount. Abort the
    // first request so only the second one is sent.
    return () => {
      request.abort();
    };
  }, [credentialsToSave.length, index, saveCredentials, storageToSave]);

  useEffect(() => {
    if (
      saveCredentialsResult.isUninitialized ||
      saveCredentialsResult.isLoading
    )
      return;
    if (saveCredentialsResult.data != null) {
      // TODO: fix react-hooks/set-state-in-effect
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setResults((prev) => {
        const newResults = [...prev];
        newResults[index] = StatusStepProgressBar.READY;
        return newResults;
      });
      saveCredentialsResult.reset();
      setIndex((prev) => prev + 1);
      return;
    }
    if (
      saveCredentialsResult.error != null &&
      !isAbortError(saveCredentialsResult.error)
    ) {
      if (hasCompletedRef.current) {
        return;
      }
      const failedId =
        credentialsToSave[index]?.storageId ??
        saveCredentialsResult.originalArgs?.dataConnectorId;
      const nextFailedIds =
        failedId != null && !failedIds.includes(failedId)
          ? [...failedIds, failedId]
          : failedIds;
      hasCompletedRef.current = true;
      setResults((prev) => {
        const newResults = [...prev];
        newResults[index] = StatusStepProgressBar.FAILED;
        return newResults;
      });
      setFailedError(saveCredentialsResult.error);
      setFailedIds(nextFailedIds);
      onComplete(
        configsAfterCredentialSave(dataConnectors, new Set(nextFailedIds)),
        {
          failedIds: nextFailedIds,
          error: saveCredentialsResult.error,
        },
      );
      saveCredentialsResult.reset();
    }
  }, [
    credentialsToSave,
    dataConnectors,
    failedIds,
    index,
    onComplete,
    saveCredentialsResult,
  ]);

  useEffect(() => {
    if (
      saveCredentialsResult.isLoading ||
      hasCompletedRef.current ||
      (saveCredentialsResult.error != null &&
        !isAbortError(saveCredentialsResult.error))
    ) {
      return;
    }
    if (index >= credentialsToSave.length) {
      hasCompletedRef.current = true;
      onComplete(
        configsAfterCredentialSave(dataConnectors, new Set(failedIds)),
        {
          failedIds,
          error: failedError,
        },
      );
    }
  }, [
    credentialsToSave.length,
    dataConnectors,
    failedError,
    failedIds,
    index,
    onComplete,
    saveCredentialsResult.error,
    saveCredentialsResult.isLoading,
  ]);

  return (
    <div
      className={cx(
        progressBoxStyles.progressBoxSmall,
        progressBoxStyles.progressBoxSmallSteps,
      )}
    >
      {failedError != null && (
        <RtkOrDataServicesError
          dismissible={false}
          error={failedError as never}
        />
      )}
      <ProgressStepsIndicator
        description="Saving credentials..."
        type={ProgressType.Determinate}
        style={ProgressStyle.Light}
        title={title}
        status={steps}
      />
    </div>
  );
}
