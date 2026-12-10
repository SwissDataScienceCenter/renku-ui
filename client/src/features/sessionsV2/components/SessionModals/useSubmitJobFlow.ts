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

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import type { Project } from "~/features/projectsV2/api/projectV2.api";
import { useGetNamespacesByNamespaceProjectsAndSlugQuery } from "~/features/projectsV2/api/projectV2.enhanced-api";
import useFrozenValue from "~/utils/customHooks/useFrozenValue.hook";
import type { SessionLauncher } from "../../api/sessionLaunchersV2.api";
import { usePostSessionsMutation } from "../../api/sessionsV2.api";
import {
  retainFailedCredentialSaves,
  type CredentialSaveResult,
} from "../../SaveCloudStorageCredentials";
import { buildJobSessionPostRequest } from "../../session.utils";
import {
  buildSharedPrerequisiteSteps,
  mergeConnectorServerFields,
  type SharedPrerequisiteStepId,
} from "../../sessionLaunchWizard.utils";
import type { SessionStartDataConnectorConfiguration } from "../../startSessionOptionsV2.types";
import useSessionLaunchPrerequisites from "../../useSessionLaunchPrerequisites.hook";
import {
  jobCredentialsReadyToSave,
  jobSubmitSnapshotInput,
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
  const { currentData: refreshedProject } =
    useGetNamespacesByNamespaceProjectsAndSlugQuery(
      { namespace: project.namespace, slug: project.slug },
      { refetchOnFocus: true },
    );
  const currentProject = refreshedProject ?? project;
  const prerequisites = useSessionLaunchPrerequisites({
    launcherId: launcher.id,
    project: currentProject,
    refetchOnFocus: true,
  });
  const [postSession, postSessionResult] = usePostSessionsMutation();
  const { reset: resetPostSession } = postSessionResult;
  const hasSubmittedRef = useRef(false);
  const [pendingSubmit, setPendingSubmit] = useState<SubmitJobForm | null>(
    null,
  );
  const [submitRequested, setSubmitRequested] = useState(false);
  const [buildRequestError, setBuildRequestError] = useState<string | null>(
    null,
  );
  const [credentialSaveError, setCredentialSaveError] =
    useState<CredentialSaveResult["error"]>(undefined);
  const [dataConnectorConfigs, setDataConnectorConfigs] = useState<
    SessionStartDataConnectorConfiguration[] | null
  >(null);
  const [skippedStepIds, setSkippedStepIds] = useState<
    SharedPrerequisiteStepId[]
  >([]);

  const settled =
    !prerequisites.isInitialLoading &&
    (prerequisites.isLauncherResourcesError ||
      prerequisites.isReadyDataConnectorConfigs);

  const incomingConnectorConfigs =
    settled && prerequisites.dataConnectorConfigs != null
      ? prerequisites.dataConnectorConfigs
      : null;
  const nextConnectorConfigs = useMemo(() => {
    if (dataConnectorConfigs == null) {
      return incomingConnectorConfigs;
    }
    if (incomingConnectorConfigs == null) {
      return dataConnectorConfigs;
    }
    return mergeConnectorServerFields(
      dataConnectorConfigs,
      incomingConnectorConfigs,
    );
  }, [dataConnectorConfigs, incomingConnectorConfigs]);
  if (nextConnectorConfigs !== dataConnectorConfigs) {
    setDataConnectorConfigs(nextConnectorConfigs);
  }
  const [snapshot] = useFrozenValue(
    jobSubmitSnapshotInput({
      dataConnectors: nextConnectorConfigs ?? dataConnectorConfigs ?? undefined,
      hasWritePermission: prerequisites.hasWritePermission,
      launcherResourcesError: prerequisites.launcherResourcesError,
      repositories: prerequisites.repositories,
      repositoriesError: prerequisites.repositoriesError,
      sessionSecretSlotsWithSecrets:
        prerequisites.sessionSecretSlotsWithSecrets,
      settled,
    }),
    (input) => ({ steps: buildSharedPrerequisiteSteps(input) }),
  );

  const configs = nextConnectorConfigs ?? prerequisites.dataConnectorConfigs;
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

  const skipPrerequisiteSteps = useCallback(
    (stepIds: readonly SharedPrerequisiteStepId[]) => {
      setSkippedStepIds((current) => {
        const next = new Set(current);
        for (const stepId of stepIds) {
          next.add(stepId);
        }
        if (next.size === current.length) {
          return current;
        }
        return [...next];
      });
    },
    [],
  );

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
    [postSessionResult.isError, resetPostSession, setDataConnectorConfigs],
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
    [setDataConnectorConfigs],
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
    repositoriesError: prerequisites.repositoriesError,
    requestSubmit,
    skipPrerequisiteSteps,
    skippedStepIds,
    submissionId: pendingSubmit?.submissionId,
    sessionSecretSlotsWithSecrets: prerequisites.sessionSecretSlotsWithSecrets,
    setDataConnectorConfigs,
    showSaveCredentials,
    hasWritePermission: prerequisites.hasWritePermission,
    snapshot,
  };
}

export type SubmitJobFlow = ReturnType<typeof useSubmitJobFlow>;
