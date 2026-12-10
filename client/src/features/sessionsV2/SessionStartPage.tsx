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
import cx from "classnames";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  generatePath,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router";
import { Button } from "reactstrap";

import RtkOrDataServicesError from "../../components/errors/RtkOrDataServicesError";
import PageLoader from "../../components/PageLoader";
import ProgressStepsIndicator, {
  ProgressStyle,
  ProgressType,
  StatusStepProgressBar,
  StepsProgressBar,
} from "../../components/progress/ProgressSteps";
import { ABSOLUTE_ROUTES } from "../../routing/routes.constants";
import useAppDispatch from "../../utils/customHooks/useAppDispatch.hook";
import useAppSelector from "../../utils/customHooks/useAppSelector.hook";
import useFrozenValue from "../../utils/customHooks/useFrozenValue.hook";
import { dataConnectorsOverrideFromConfig } from "../cloudStorage/projectCloudStorage.utils";
import { resetFavicon, setFavicon } from "../display/displaySlice";
import type { Project } from "../projectsV2/api/projectV2.api";
import { useGetNamespacesByNamespaceProjectsAndSlugQuery } from "../projectsV2/api/projectV2.enhanced-api";
import { useGetResourcePoolsQuery } from "./api/computeResources.generated-api";
import type { SessionLauncher } from "./api/sessionLaunchersV2.api";
import { useGetProjectsByProjectIdSessionLaunchersQuery as useGetProjectSessionLaunchersQuery } from "./api/sessionLaunchersV2.api";
import {
  usePostSessionsMutation as useLaunchSessionMutation,
  type SessionPostRequest,
} from "./api/sessionsV2.api";
import SaveCloudStorageCredentials, {
  CredentialSaveFailure,
  retainFailedCredentialSaves,
  type CredentialSaveError,
  type CredentialSaveResult,
} from "./SaveCloudStorageCredentials";
import { CUSTOM_LAUNCH_SEARCH_PARAM } from "./session.constants";
import {
  getEnvVariableOverridesFromSearchParams,
  getLauncherImageToCheck,
  UsageAvailable,
} from "./session.utils";
import {
  countRemotePoolWarningCategories,
  dataConnectorsNeedCredentials,
  dataConnectorsShouldSaveCredentials,
} from "./sessionLaunchValidation.utils";
import SessionLaunchWizard from "./SessionLaunchWizard";
import {
  buildSessionLaunchSnapshot,
  sessionLaunchSnapshotInput,
  type SessionLaunchStepId,
} from "./sessionLaunchWizard.utils";
import { resolveLaunchScreen } from "./sessionStartFlow.utils";
import startSessionOptionsV2Slice from "./startSessionOptionsV2.slice";
import type {
  SessionStartDataConnectorConfiguration,
  StartSessionOptionsV2,
} from "./startSessionOptionsV2.types";
import useSessionLaunchState from "./useSessionLaunchState.hook";

import progressBoxStyles from "~/components/progress/ProgressBox.module.scss";

interface SaveCloudStorageProps extends Omit<
  StartSessionFromLauncherProps,
  "project"
> {
  onSaveFailed: (error: CredentialSaveError) => void;
  startSessionOptionsV2: StartSessionOptionsV2;
}

function SaveCloudStorage({
  launcher,
  onSaveFailed,
  startSessionOptionsV2,
}: SaveCloudStorageProps) {
  const dispatch = useAppDispatch();

  const onComplete = useCallback(
    (
      cloudStorageConfigs: SessionStartDataConnectorConfiguration[],
      result: CredentialSaveResult,
    ) => {
      if (result.failedIds.length > 0) {
        dispatch(
          startSessionOptionsV2Slice.actions.setDataConnectorsOverrides(
            retainFailedCredentialSaves(cloudStorageConfigs, result.failedIds),
          ),
        );
        onSaveFailed(
          result.error ?? { message: "Credentials could not be saved." },
        );
        return;
      }
      dispatch(
        startSessionOptionsV2Slice.actions.setDataConnectorsOverrides(
          cloudStorageConfigs,
        ),
      );
    },
    [dispatch, onSaveFailed],
  );

  if (!startSessionOptionsV2.dataConnectors) {
    return null;
  }

  return (
    <SaveCloudStorageCredentials
      dataConnectors={startSessionOptionsV2.dataConnectors}
      onComplete={onComplete}
      title={`Launching session ${launcher.name}`}
    />
  );
}

function CredentialSaveRecovery({
  error,
  onCancel,
  onRetry,
}: {
  error: CredentialSaveError;
  onCancel: () => void;
  onRetry: () => void;
}) {
  return (
    <div className="mt-3" data-cy="credential-save-recovery">
      <CredentialSaveFailure error={error} />
      <div
        className={cx(
          "d-flex",
          "flex-wrap",
          "gap-2",
          "justify-content-center",
          "mt-3",
        )}
      >
        <Button
          color="outline-primary"
          data-cy="credential-save-cancel"
          onClick={onCancel}
        >
          Cancel
        </Button>
        <Button
          color="primary"
          data-cy="credential-save-retry"
          onClick={onRetry}
        >
          Try again
        </Button>
      </div>
    </div>
  );
}

function SessionStarting({ launcher, project }: StartSessionFromLauncherProps) {
  const [steps, setSteps] = useState<StepsProgressBar[]>([]);
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const startSessionOptionsV2 = useAppSelector(
    ({ startSessionOptionsV2 }) => startSessionOptionsV2,
  );
  const [
    startSessionV2,
    { data: session, error: error, isLoading: isLoadingStartSession, isError },
  ] = useLaunchSessionMutation();
  const hasRequestedSession = useRef(false);

  const launcherToStart = useMemo(() => {
    const request: SessionPostRequest = {
      launcher_id: launcher.id,
      disk_storage: startSessionOptionsV2.storage,
      resource_class_id: startSessionOptionsV2.sessionClass,
      data_connectors_overrides: startSessionOptionsV2.dataConnectors?.flatMap(
        dataConnectorsOverrideFromConfig,
      ),
      env_variable_overrides:
        getEnvVariableOverridesFromSearchParams(searchParams),
    };
    return request;
  }, [
    launcher.id,
    startSessionOptionsV2.storage,
    startSessionOptionsV2.sessionClass,
    startSessionOptionsV2.dataConnectors,
    searchParams,
  ]);

  // Request session. The ref blocks a second POST when this effect runs again
  // before the mutation state updates, including the StrictMode replay.
  useEffect(() => {
    if (
      hasRequestedSession.current ||
      isLoadingStartSession ||
      session != null ||
      isError
    ) {
      return;
    }
    hasRequestedSession.current = true;
    startSessionV2({
      sessionPostRequest: launcherToStart,
    });
    dispatch(setFavicon("waiting"));
  }, [
    isLoadingStartSession,
    startSessionV2,
    dispatch,
    session,
    isError,
    launcherToStart,
  ]);

  useEffect(() => {
    if (isError) dispatch(setFavicon("error"));
  }, [isError, dispatch]);

  // Navigate to the session page when it is ready
  useEffect(() => {
    if (session != null) {
      const url = generatePath(ABSOLUTE_ROUTES.v2.projects.show.sessions.show, {
        namespace: project.namespace,
        slug: project.slug,
        session: session.name,
      });
      navigate(url, {
        state: { redirectFromStartServer: true, fromLanding: false },
      });
    }
  }, [navigate, project.namespace, project.slug, session]);

  // Update the loading steps UI
  useEffect(() => {
    // TODO: fix react-hooks/set-state-in-effect
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSteps([
      {
        id: 0,
        status: StatusStepProgressBar.READY,
        step: "Loading session configuration",
      },
      {
        id: 1,
        status: error
          ? StatusStepProgressBar.FAILED
          : isLoadingStartSession
            ? StatusStepProgressBar.EXECUTING
            : StatusStepProgressBar.READY,
        step: "Requesting session",
      },
    ]);
  }, [error, isLoadingStartSession, startSessionOptionsV2]);

  const { data: resourcePools } = useGetResourcePoolsQuery({});
  const resourceClass = resourcePools
    ?.flatMap((pool) => pool.classes)
    .find((cls) => cls.id === startSessionOptionsV2.sessionClass);

  return (
    <div>
      {error && <RtkOrDataServicesError error={error} dismissible={false} />}

      <div
        className={cx(
          progressBoxStyles.progressBoxSmall,
          progressBoxStyles.progressBoxSmallSteps,
        )}
      >
        <ProgressStepsIndicator
          description="Preparing to start session"
          type={ProgressType.Determinate}
          style={ProgressStyle.Light}
          title={`Launching session ${launcher.name}`}
          status={steps}
          extraDescription={
            resourceClass?.usage_hours_remaining != null && (
              <UsageAvailable
                usageAvailableHours={resourceClass?.usage_hours_remaining}
              />
            )
          }
        />
      </div>
    </div>
  );
}

interface StartSessionFromLauncherProps {
  launcher: SessionLauncher;
  project: Project;
}

function StartSessionFromLauncher({
  launcher,
  project,
}: StartSessionFromLauncherProps) {
  const dispatch = useAppDispatch();
  const [searchParams] = useSearchParams();
  const hasCustomQuery = !!+(
    searchParams.get(CUSTOM_LAUNCH_SEARCH_PARAM) ?? ""
  );
  const [saveScreenHeld, setSaveScreenHeld] = useState(false);
  const [sessionStarted, setSessionStarted] = useState(false);
  const [launchRequested, setLaunchRequested] = useState(false);
  const [credentialSaveError, setCredentialSaveError] = useState<
    CredentialSaveError | undefined
  >(undefined);
  const [skippedLaunchStepIds, setSkippedLaunchStepIds] = useState<
    SessionLaunchStepId[]
  >([]);
  const [skippedResourceClassId, setSkippedResourceClassId] = useState<
    number | null
  >(null);
  const navigate = useNavigate();
  const projectUrl = generatePath(ABSOLUTE_ROUTES.v2.projects.show.root, {
    namespace: project.namespace,
    slug: project.slug,
  });

  const startSessionOptionsV2 = useAppSelector(
    ({ startSessionOptionsV2 }) => startSessionOptionsV2,
  );

  const {
    containerImage,
    hasWritePermission,
    isExternalImageEnvironment,
    isFetchingOrLoadingStorages,
    isPendingResourceClass,
    isResourceClassSettled,
    launcherClassAvailable,
    setResourceClass,
    isFetchingSessionSecrets,
    isFetchingSshKeys,
    sessionSecretSlotsWithSecrets,
    isLoadingSessionImage,
    sessionImage,
    isFetchingRepositories,
    isLoadingPermissions,
    launcherResourcesError,
    repositories,
    sshKeys,
    isCheckingRemotePool,
    isRemotePoolCheckUnsettled,
    remotePoolIssues,
  } = useSessionLaunchState({
    launcher,
    project,
    isCustomLaunch: hasCustomQuery,
  });

  const needsCredentials = dataConnectorsNeedCredentials(
    startSessionOptionsV2.dataConnectors,
  );

  const shouldSaveCredentials = dataConnectorsShouldSaveCredentials(
    startSessionOptionsV2.dataConnectors,
  );

  const allDataFetched =
    containerImage &&
    startSessionOptionsV2.sessionClass !== 0 &&
    startSessionOptionsV2.dataConnectors != null &&
    !isFetchingOrLoadingStorages &&
    !isFetchingRepositories &&
    !isFetchingSessionSecrets &&
    !isFetchingSshKeys &&
    !isLoadingSessionImage;

  const fetchingApi =
    isFetchingOrLoadingStorages ||
    isFetchingRepositories ||
    isFetchingSessionSecrets ||
    isFetchingSshKeys ||
    isLoadingSessionImage;
  const remotePoolWarningCount = countRemotePoolWarningCategories(
    remotePoolIssues?.missingEnvVariables ?? [],
    remotePoolIssues?.imageCompatibility.isCompatible,
  );
  const snapshot = useFrozenValue(
    sessionLaunchSnapshotInput({
      containerImage,
      dataConnectors: startSessionOptionsV2.dataConnectors,
      hasWritePermission,
      isCustomLaunch: hasCustomQuery,
      isExternalImageEnvironment,
      launcher,
      launcherClassAvailable,
      launcherResourcesError,
      remotePoolAttention: remotePoolIssues != null,
      remotePoolAttentionSettled: !isCheckingRemotePool,
      repositories,
      sessionImageAccessible: sessionImage?.accessible,
      sessionSecretSlotsWithSecrets,
      settled: !fetchingApi && isResourceClassSettled && !isLoadingPermissions,
      sshKeys,
    }),
    buildSessionLaunchSnapshot,
  );
  const skipLaunchStep = useCallback((stepId: SessionLaunchStepId) => {
    setSkippedLaunchStepIds((current) =>
      current.includes(stepId) ? current : [...current, stepId],
    );
  }, []);
  const skipResourceClassWarnings = useCallback((classId: number) => {
    setSkippedResourceClassId(classId);
  }, []);
  const wizardOpen = (snapshot?.steps.length ?? 0) > 0 && !launchRequested;
  const launchScreen = resolveLaunchScreen({
    allDataFetched: Boolean(allDataFetched),
    dataConnectorsPresent: startSessionOptionsV2.dataConnectors != null,
    launchBlocked:
      credentialSaveError != null || snapshot == null || wizardOpen,
    launcherResourcesError: launcherResourcesError != null,
    needsCredentials,
    prerequisitesReady:
      startSessionOptionsV2.dataConnectorsExpirationReady &&
      startSessionOptionsV2.imageReady &&
      startSessionOptionsV2.remotePoolReady &&
      startSessionOptionsV2.repositoriesReady &&
      startSessionOptionsV2.sshKeysReady &&
      startSessionOptionsV2.userSecretsReady,
    saveScreenHeld,
    shouldSaveCredentials,
  });
  if (launchScreen.showSaveCredentials !== saveScreenHeld) {
    setSaveScreenHeld(launchScreen.showSaveCredentials);
  }
  if (!sessionStarted && launchScreen.canStartSession) {
    setSessionStarted(true);
  }
  const showSaveCredentials = launchScreen.showSaveCredentials;

  // set favicon during session launch
  useEffect(() => {
    if (!launcherResourcesError && (!allDataFetched || needsCredentials)) {
      dispatch(setFavicon("waiting"));
    }
    return () => {
      // cleanup and set favicon to default
      dispatch(resetFavicon());
    };
  }, [allDataFetched, launcherResourcesError, needsCredentials, dispatch]);

  const onCredentialSaveFailed = useCallback((error: CredentialSaveError) => {
    setCredentialSaveError(error);
    setLaunchRequested(false);
  }, []);
  const retryCredentialSave = useCallback(() => {
    setCredentialSaveError(undefined);
  }, []);

  const { data: resourcePools } = useGetResourcePoolsQuery({});
  const resourceClass = resourcePools
    ?.flatMap((pool) => pool.classes)
    .find((cls) => cls.id === startSessionOptionsV2.sessionClass);

  const steps = [
    {
      id: 0,
      status: StatusStepProgressBar.EXECUTING,
      step: "Loading session configuration",
    },
    {
      id: 1,
      status: StatusStepProgressBar.WAITING,
      step: "Requesting session",
    },
  ];

  if (showSaveCredentials)
    return (
      <SaveCloudStorage
        launcher={launcher}
        onSaveFailed={onCredentialSaveFailed}
        startSessionOptionsV2={startSessionOptionsV2}
      />
    );

  if (sessionStarted && credentialSaveError == null)
    return <SessionStarting launcher={launcher} project={project} />;

  return (
    <div
      className={cx(
        progressBoxStyles.progressBoxSmall,
        progressBoxStyles.progressBoxSmallSteps,
      )}
    >
      <ProgressStepsIndicator
        description="Preparing to start session"
        type={ProgressType.Determinate}
        style={ProgressStyle.Light}
        title={`Launching session ${launcher.name}`}
        status={steps}
        extraDescription={
          resourceClass?.usage_hours_remaining != null && (
            <UsageAvailable
              usageAvailableHours={resourceClass?.usage_hours_remaining}
            />
          )
        }
      />
      {credentialSaveError != null && !wizardOpen && (
        <CredentialSaveRecovery
          error={credentialSaveError}
          onCancel={() => navigate(projectUrl)}
          onRetry={retryCredentialSave}
        />
      )}
      {wizardOpen && snapshot != null && (
        <SessionLaunchWizard
          hasWritePermission={hasWritePermission}
          imageResolved={sessionImage?.accessible === true}
          isCustomLaunch={hasCustomQuery}
          isPendingResourceClass={isPendingResourceClass}
          isRemotePoolCheckUnsettled={isRemotePoolCheckUnsettled}
          launcher={launcher}
          launcherClassAvailable={launcherClassAvailable}
          notice={
            credentialSaveError != null ? (
              <CredentialSaveFailure error={credentialSaveError} />
            ) : null
          }
          onCancel={() => navigate(projectUrl)}
          onLaunch={() => {
            setCredentialSaveError(undefined);
            setLaunchRequested(true);
          }}
          onResourceClass={setResourceClass}
          onResourceClassWarningsSkipped={skipResourceClassWarnings}
          onSkipStep={skipLaunchStep}
          project={project}
          remotePoolWarningCount={remotePoolWarningCount}
          repositories={repositories}
          sessionSecretSlotsWithSecrets={sessionSecretSlotsWithSecrets ?? []}
          skippedResourceClassId={skippedResourceClassId}
          skippedStepIds={skippedLaunchStepIds}
          snapshot={snapshot}
          sshKeys={sshKeys}
          image={getLauncherImageToCheck(launcher)}
        />
      )}
    </div>
  );
}

export default function SessionStartPage() {
  const { launcherId, namespace, slug } = useParams<
    "launcherId" | "namespace" | "slug"
  >();
  const {
    data: project,
    isLoading: isLoadingProject,
    error: projectError,
  } = useGetNamespacesByNamespaceProjectsAndSlugQuery(
    namespace && slug ? { namespace, slug } : skipToken,
    { refetchOnFocus: true },
  );
  const projectId = project?.id ?? "";

  const {
    data: launchers,
    isLoading: isLoadingLaunchers,
    error: launchersError,
  } = useGetProjectSessionLaunchersQuery(
    projectId ? { projectId } : skipToken,
    { refetchOnFocus: true },
  );

  const isLoading = isLoadingProject || isLoadingLaunchers;
  // A failed refresh keeps the last project and launcher list. Treating that
  // error as fatal would unmount the wizard and drop the frozen steps.
  const error =
    (project == null ? projectError : undefined) ??
    (launchers == null ? launchersError : undefined);

  const launcher = useMemo(
    () => launchers?.find(({ id }) => id === launcherId),
    [launcherId, launchers],
  );

  //? We do not start the session while the logged out prompt is displayed.
  const { isLoggedIn, shouldBeLoggedIn } = useAppSelector(
    ({ loginState }) => loginState,
  );
  const isShowingLoggedOutPrompt = !isLoggedIn && shouldBeLoggedIn;

  if (isLoading) {
    return <PageLoader />;
  }

  if (error || launcher == null || project == null) {
    return (
      <div>
        <h3>Error: could not load session</h3>
        {error && <RtkOrDataServicesError error={error} dismissible={false} />}
      </div>
    );
  }

  if (isShowingLoggedOutPrompt) {
    return <PageLoader />;
  }

  return (
    <StartSessionFromLauncher
      key={launcher.id}
      launcher={launcher}
      project={project}
    />
  );
}
