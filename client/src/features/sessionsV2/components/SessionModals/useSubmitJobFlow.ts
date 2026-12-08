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

import { useCallback, useEffect, useRef, useState } from "react";

import type { Project } from "~/features/projectsV2/api/projectV2.api";
import type { SessionLauncher } from "../../api/sessionLaunchersV2.api";
import { usePostSessionsMutation } from "../../api/sessionsV2.api";
import {
  retainFailedCredentialSaves,
  type CredentialSaveResult,
} from "../../SaveCloudStorageCredentials";
import { buildJobSessionPostRequest } from "../../session.utils";
import type { SessionStartDataConnectorConfiguration } from "../../startSessionOptionsV2.types";
import useSessionLaunchPrerequisites from "../../useSessionLaunchPrerequisites.hook";
import {
  buildJobSubmitSnapshot,
  jobCredentialsReadyToSave,
  jobSubmitSnapshotInput,
  type JobSubmitSnapshot,
} from "./jobSubmitWizard.utils";
import type { SubmitJobForm } from "./useSubmitJobForm";

interface UseSubmitJobFlowArgs {
  launcher: SessionLauncher;
  project: Project;
}

export default function useSubmitJobFlow({
  launcher,
  project,
}: UseSubmitJobFlowArgs) {
  const prerequisites = useSessionLaunchPrerequisites({
    launcherId: launcher.id,
    project,
  });
  const [postSession, postSessionResult] = usePostSessionsMutation();
  const { reset: resetPostSession } = postSessionResult;
  const hasSubmittedRef = useRef(false);
  const [dataConnectorConfigs, setDataConnectorConfigs] = useState<
    SessionStartDataConnectorConfiguration[] | undefined
  >();
  const [snapshot, setSnapshot] = useState<JobSubmitSnapshot | null>(null);
  const [pendingSubmit, setPendingSubmit] = useState<SubmitJobForm | null>(
    null,
  );
  const [submitRequested, setSubmitRequested] = useState(false);
  const [buildRequestError, setBuildRequestError] = useState<string | null>(
    null,
  );
  const [credentialSaveError, setCredentialSaveError] =
    useState<CredentialSaveResult["error"]>(undefined);

  const settled =
    !prerequisites.isInitialLoading &&
    (prerequisites.isLauncherResourcesError ||
      prerequisites.isReadyDataConnectorConfigs);

  const settledConfigs = settled
    ? prerequisites.dataConnectorConfigs
    : undefined;
  if (dataConnectorConfigs == null && settledConfigs != null) {
    setDataConnectorConfigs(settledConfigs);
  }

  const snapshotInput = jobSubmitSnapshotInput({
    dataConnectors: dataConnectorConfigs ?? settledConfigs,
    hasWritePermission: prerequisites.hasWritePermission,
    launcherResourcesError: prerequisites.launcherResourcesError,
    repositories: prerequisites.repositories,
    sessionSecretSlotsWithSecrets: prerequisites.sessionSecretSlotsWithSecrets,
    settled,
  });
  let activeSnapshot = snapshot;
  if (activeSnapshot == null && snapshotInput != null) {
    activeSnapshot = buildJobSubmitSnapshot(snapshotInput);
    setSnapshot(activeSnapshot);
  }

  const configs = dataConnectorConfigs ?? prerequisites.dataConnectorConfigs;
  const saveCredentials = jobCredentialsReadyToSave(configs);
  const showSaveCredentials = submitRequested && saveCredentials;

  useEffect(() => {
    resetPostSession();
    // Clear stale mutation state when the submit dialog opens.
    // resetPostSession is intentionally omitted from deps: RTK Query recreates
    // reset when requestId/promise change, which would wipe success right after submit.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (
      !submitRequested ||
      saveCredentials ||
      pendingSubmit?.resourceClass == null
    ) {
      return;
    }
    if (
      hasSubmittedRef.current ||
      postSessionResult.isLoading ||
      postSessionResult.isSuccess ||
      postSessionResult.isError
    ) {
      return;
    }

    let request;
    try {
      request = buildJobSessionPostRequest({
        launcher,
        submissionId: pendingSubmit.submissionId,
        resourceClass: pendingSubmit.resourceClass,
        diskStorage: pendingSubmit.diskStorage,
        command: pendingSubmit.command,
        args: pendingSubmit.args,
        dataConnectors: configs,
      });
    } catch (error) {
      hasSubmittedRef.current = false;
      setBuildRequestError(
        error instanceof Error ? error.message : "Unable to submit job",
      );
      setSubmitRequested(false);
      return;
    }

    hasSubmittedRef.current = true;
    setBuildRequestError(null);
    postSession({ sessionPostRequest: request });
  }, [
    configs,
    launcher,
    pendingSubmit,
    postSession,
    postSessionResult.isError,
    postSessionResult.isLoading,
    postSessionResult.isSuccess,
    saveCredentials,
    submitRequested,
  ]);

  useEffect(() => {
    if (postSessionResult.isError && submitRequested) {
      hasSubmittedRef.current = false;
      setSubmitRequested(false);
    }
  }, [postSessionResult.isError, submitRequested]);

  const requestSubmit = useCallback(
    (
      data: SubmitJobForm,
      nextConfigs: SessionStartDataConnectorConfiguration[],
    ) => {
      if (postSessionResult.isError) {
        resetPostSession();
      }
      hasSubmittedRef.current = false;
      setBuildRequestError(null);
      setCredentialSaveError(undefined);
      setPendingSubmit(data);
      setDataConnectorConfigs(nextConfigs);
      setSubmitRequested(true);
    },
    [postSessionResult.isError, resetPostSession],
  );

  const onSaveCredentialsComplete = useCallback(
    (
      nextConfigs: SessionStartDataConnectorConfiguration[],
      result: CredentialSaveResult,
    ) => {
      if (result.failedIds.length > 0) {
        setDataConnectorConfigs(
          retainFailedCredentialSaves(nextConfigs, result.failedIds),
        );
        setCredentialSaveError(
          result.error ?? { message: "Credentials could not be saved." },
        );
        setSubmitRequested(false);
        return;
      }
      setCredentialSaveError(undefined);
      setDataConnectorConfigs(nextConfigs);
    },
    [],
  );

  const isSubmitting =
    submitRequested &&
    !saveCredentials &&
    buildRequestError == null &&
    !postSessionResult.isError &&
    (postSessionResult.isLoading ||
      (pendingSubmit != null && !postSessionResult.isSuccess));

  return {
    buildRequestError,
    credentialSaveError,
    dataConnectorConfigs: configs,
    isCheckingLaunchPrerequisites: !settled,
    isLauncherResourcesError: prerequisites.isLauncherResourcesError,
    isPermissionsError: prerequisites.isPermissionsError,
    isSubmitting,
    launcherResourcesError: prerequisites.launcherResourcesError,
    onSaveCredentialsComplete,
    permissionsError: prerequisites.permissionsError,
    postSessionResult,
    repositories: prerequisites.repositories,
    requestSubmit,
    submissionId: pendingSubmit?.submissionId,
    sessionSecretSlotsWithSecrets: prerequisites.sessionSecretSlotsWithSecrets,
    setDataConnectorConfigs,
    showSaveCredentials,
    hasWritePermission: prerequisites.hasWritePermission,
    snapshot: activeSnapshot,
  };
}

export type SubmitJobFlow = ReturnType<typeof useSubmitJobFlow>;
