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
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  generatePath,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router";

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
import { dataConnectorsOverrideFromConfig } from "../cloudStorage/projectCloudStorage.utils";
import type { DataConnectorConfiguration } from "../dataConnectorsV2/components/useDataConnectorConfiguration.hook";
import { resetFavicon, setFavicon } from "../display/displaySlice";
import type { SessionSecretSlotWithSecret } from "../ProjectPageV2/ProjectPageContent/SessionSecrets/sessionSecrets.types";
import useProjectPermissions from "../ProjectPageV2/utils/useProjectPermissions.hook";
import type { Project } from "../projectsV2/api/projectV2.api";
import { useGetNamespacesByNamespaceProjectsAndSlugQuery } from "../projectsV2/api/projectV2.enhanced-api";
import { useGetResourcePoolsQuery } from "./api/computeResources.generated-api";
import type { SessionLauncher } from "./api/sessionLaunchersV2.api";
import { useGetProjectsByProjectIdSessionLaunchersQuery as useGetProjectSessionLaunchersQuery } from "./api/sessionLaunchersV2.api";
import {
  usePostSessionsMutation as useLaunchSessionMutation,
  type SessionPostRequest,
} from "./api/sessionsV2.api";
import { SelectResourceClassModal } from "./components/SessionModals/SelectResourceClass";
import SaveCloudStorageCredentials from "./SaveCloudStorageCredentials";
import { CUSTOM_LAUNCH_SEARCH_PARAM } from "./session.constants";
import {
  getEnvVariableOverridesFromSearchParams,
  getLauncherImageToCheck,
  UsageAvailable,
} from "./session.utils";
import SessionExpiredDataConnectorsModal from "./SessionExpiredDataConnectorsModal";
import SessionImageModal from "./SessionImageModal";
import {
  dataConnectorsNeedCredentials,
  dataConnectorsShouldSaveCredentials,
  doesCloudStorageNeedCredentials,
} from "./sessionLaunchValidation.utils";
import SessionRemotePoolModal, {
  type SessionRemotePoolIssues,
} from "./SessionRemotePoolModal";
import SessionRepositoriesModal from "./SessionRepositoriesModal";
import SessionSecretsModal from "./SessionSecretsModal";
import SessionSshKeyRequiredModal from "./SessionSshKeyRequiredModal";
import SessionStorageCredentials from "./SessionStorageCredentials";
import EnvVariablesModal from "./SessionView/EnvVariablesModal";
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
  startSessionOptionsV2: StartSessionOptionsV2;
}

function SaveCloudStorage({
  launcher,
  startSessionOptionsV2,
}: SaveCloudStorageProps) {
  const dispatch = useAppDispatch();

  const onComplete = useCallback(
    (cloudStorageConfigs: SessionStartDataConnectorConfiguration[]) => {
      dispatch(
        startSessionOptionsV2Slice.actions.setDataConnectorsOverrides(
          cloudStorageConfigs,
        ),
      );
    },
    [dispatch],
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

  // Request session
  useEffect(() => {
    if (isLoadingStartSession || session != null || isError) return;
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

interface StartSessionWithCloudStorageModalProps extends StartSessionFromLauncherProps {
  dataConnectors: SessionStartDataConnectorConfiguration[];
}

function StartSessionWithCloudStorageModal({
  dataConnectors,
  launcher,
  project,
}: StartSessionWithCloudStorageModalProps) {
  const [showDataConnectorSecretsModal, setShowDataConnectorSecretsModal] =
    useState<boolean>(false);
  const dispatch = useAppDispatch();

  const configsWithCredentials = useMemo(
    () =>
      dataConnectors.filter(
        (config) => !doesCloudStorageNeedCredentials(config),
      ),
    [dataConnectors],
  );

  const configsNeedingCredentials = useMemo(
    () =>
      dataConnectors.filter((config) =>
        doesCloudStorageNeedCredentials(config),
      ),
    [dataConnectors],
  );

  useEffect(() => {
    if (configsNeedingCredentials.length > 0)
      // TODO: fix react-hooks/set-state-in-effect
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setShowDataConnectorSecretsModal(true);
  }, [configsNeedingCredentials]);

  const onStart = useCallback(
    (configs: DataConnectorConfiguration[]) => {
      setShowDataConnectorSecretsModal(false);
      const changedCloudStorageConfigs = configs;
      const cloudStorageConfigs = [
        ...configsWithCredentials,
        ...changedCloudStorageConfigs,
      ];
      dispatch(
        startSessionOptionsV2Slice.actions.setDataConnectorsOverrides(
          cloudStorageConfigs,
        ),
      );
    },
    [dispatch, configsWithCredentials],
  );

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

  const navigate = useNavigate();
  const onCancel = useCallback(() => {
    const url = generatePath(ABSOLUTE_ROUTES.v2.projects.show.root, {
      namespace: project.namespace,
      slug: project.slug,
    });
    navigate(url);
  }, [navigate, project.namespace, project.slug]);

  return (
    <div>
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
        />
        <SessionStorageCredentials
          dataConnectorConfigs={configsNeedingCredentials}
          isOpen={showDataConnectorSecretsModal}
          onCancel={onCancel}
          onFinished={onStart}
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
  const [sessionStarted, setSessionStarted] = useState(false);
  const [showSaveCredentials, setShowSaveCredentials] = useState(false);
  const projectUrl = generatePath(ABSOLUTE_ROUTES.v2.projects.show.root, {
    namespace: project.namespace,
    slug: project.slug,
  });

  const startSessionOptionsV2 = useAppSelector(
    ({ startSessionOptionsV2 }) => startSessionOptionsV2,
  );

  const {
    containerImage,
    isFetchingOrLoadingStorages,
    isPendingResourceClass,
    setResourceClass,
    isFetchingSessionSecrets,
    isFetchingSshKeys,
    sessionSecretSlotsWithSecrets,
    isLoadingSessionImage,
    sessionImage,
    isFetchingRepositories,
    launcherResourcesError,
    isCheckingRemotePool,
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

  useEffect(() => {
    // Handle all data fetched and no credentials needed
    if (
      allDataFetched &&
      !needsCredentials &&
      startSessionOptionsV2.dataConnectors &&
      shouldSaveCredentials
    ) {
      // TODO: fix react-hooks/set-state-in-effect
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setShowSaveCredentials(true);
    } else {
      // TODO: fix react-hooks/set-state-in-effect

      setShowSaveCredentials(false);
    }

    if (
      launcherResourcesError == null &&
      allDataFetched &&
      !needsCredentials &&
      !shouldSaveCredentials &&
      startSessionOptionsV2.dataConnectors &&
      startSessionOptionsV2.dataConnectorsExpirationReady &&
      startSessionOptionsV2.imageReady &&
      startSessionOptionsV2.remotePoolReady &&
      startSessionOptionsV2.repositoriesReady &&
      startSessionOptionsV2.sshKeysReady &&
      startSessionOptionsV2.userSecretsReady &&
      !sessionStarted
    ) {
      setSessionStarted(true);
    }
  }, [
    allDataFetched,
    launcherResourcesError,
    needsCredentials,
    sessionStarted,
    shouldSaveCredentials,
    startSessionOptionsV2.dataConnectors,
    startSessionOptionsV2.dataConnectorsExpirationReady,
    startSessionOptionsV2.imageReady,
    startSessionOptionsV2.remotePoolReady,
    startSessionOptionsV2.repositoriesReady,
    startSessionOptionsV2.sshKeysReady,
    startSessionOptionsV2.userSecretsReady,
  ]);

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
        startSessionOptionsV2={startSessionOptionsV2}
      />
    );

  if (sessionStarted)
    return <SessionStarting launcher={launcher} project={project} />;

  if (
    !fetchingApi &&
    !sessionImage?.accessible &&
    !startSessionOptionsV2.imageReady
  ) {
    return <StartSessionImageModal launcher={launcher} project={project} />;
  }

  if (
    !fetchingApi &&
    !isCheckingRemotePool &&
    remotePoolIssues != null &&
    !startSessionOptionsV2.remotePoolReady
  ) {
    return (
      <StartSessionRemotePoolModal
        launcher={launcher}
        project={project}
        remotePoolIssues={remotePoolIssues}
      />
    );
  }

  if (!fetchingApi && !startSessionOptionsV2.repositoriesReady) {
    return (
      <StartSessionRepositoriesModal launcher={launcher} project={project} />
    );
  }

  if (
    !fetchingApi &&
    startSessionOptionsV2.dataConnectors &&
    !startSessionOptionsV2.dataConnectorsExpirationReady
  ) {
    return (
      <StartSessionExpiredDataConnectorsModal
        launcher={launcher}
        project={project}
      />
    );
  }

  if (
    !fetchingApi &&
    sessionSecretSlotsWithSecrets &&
    !startSessionOptionsV2.userSecretsReady
  ) {
    return (
      <StartSessionWithSessionSecretsModal
        launcher={launcher}
        project={project}
        sessionSecretSlotsWithSecrets={sessionSecretSlotsWithSecrets}
      />
    );
  }

  if (!fetchingApi && !startSessionOptionsV2.sshKeysReady) {
    return <StartSessionSshKeyModal launcher={launcher} project={project} />;
  }

  // Handle all data fetched and credentials needed
  if (
    allDataFetched &&
    needsCredentials &&
    startSessionOptionsV2.dataConnectors
  ) {
    return (
      <StartSessionWithCloudStorageModal
        dataConnectors={startSessionOptionsV2.dataConnectors}
        launcher={launcher}
        project={project}
      />
    );
  }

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
      <SelectResourceClassModal
        image={getLauncherImageToCheck(launcher)}
        isOpen={isPendingResourceClass}
        resourceClassId={launcher.resource_class_id}
        onContinue={setResourceClass}
        isCustom={hasCustomQuery}
        projectUrl={projectUrl}
      />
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
  );
  const projectId = project?.id ?? "";

  const {
    data: launchers,
    isLoading: isLoadingLaunchers,
    error: launchersError,
  } = useGetProjectSessionLaunchersQuery(projectId ? { projectId } : skipToken);

  const isLoading = isLoadingProject || isLoadingLaunchers;
  const error = projectError ?? launchersError;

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

  return <StartSessionFromLauncher launcher={launcher} project={project} />;
}

interface StartSessionWithSessionSecretsModalProps extends StartSessionFromLauncherProps {
  sessionSecretSlotsWithSecrets: SessionSecretSlotWithSecret[];
}

function StartSessionWithSessionSecretsModal({
  launcher,
  project,
  sessionSecretSlotsWithSecrets,
}: StartSessionWithSessionSecretsModalProps) {
  const startSessionOptionsV2 = useAppSelector(
    ({ startSessionOptionsV2 }) => startSessionOptionsV2,
  );

  const showModal = !startSessionOptionsV2.userSecretsReady;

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

  return (
    <div>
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
        />
        <SessionSecretsModal
          isOpen={showModal}
          project={project}
          sessionSecretSlotsWithSecrets={sessionSecretSlotsWithSecrets}
        />
      </div>
    </div>
  );
}

function StartSessionImageModal({
  launcher,
  project,
}: StartSessionFromLauncherProps) {
  const startSessionOptionsV2 = useAppSelector(
    ({ startSessionOptionsV2 }) => startSessionOptionsV2,
  );

  const showModal = !startSessionOptionsV2.imageReady;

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

  return (
    <div>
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
        />
        <SessionImageModal
          isOpen={showModal}
          launcher={launcher}
          project={project}
        />
      </div>
    </div>
  );
}

function StartSessionRepositoriesModal({
  launcher,
  project,
}: StartSessionFromLauncherProps) {
  const startSessionOptionsV2 = useAppSelector(
    ({ startSessionOptionsV2 }) => startSessionOptionsV2,
  );

  const showModal = !startSessionOptionsV2.repositoriesReady;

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

  return (
    <div>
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
        />
        <SessionRepositoriesModal isOpen={showModal} project={project} />
      </div>
    </div>
  );
}

function StartSessionRemotePoolModal({
  launcher,
  project,
  remotePoolIssues,
}: StartSessionFromLauncherProps & {
  remotePoolIssues: SessionRemotePoolIssues;
}) {
  const startSessionOptionsV2 = useAppSelector(
    ({ startSessionOptionsV2 }) => startSessionOptionsV2,
  );

  const showModal = !startSessionOptionsV2.remotePoolReady;
  const { write: canWriteProject } = useProjectPermissions({
    projectId: project.id,
  });
  const [isEnvVariablesOpen, setIsEnvVariablesOpen] = useState(false);
  const toggleEnvVariables = useCallback(
    () => setIsEnvVariablesOpen((open) => !open),
    [],
  );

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

  return (
    <div>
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
        />
        <SessionRemotePoolModal
          isOpen={showModal && !isEnvVariablesOpen}
          onEditEnvVariables={canWriteProject ? toggleEnvVariables : undefined}
          project={project}
          {...remotePoolIssues}
        />
        {canWriteProject && (
          <EnvVariablesModal
            isOpen={isEnvVariablesOpen}
            launcher={launcher}
            toggle={toggleEnvVariables}
          />
        )}
      </div>
    </div>
  );
}

function StartSessionSshKeyModal({
  launcher,
  project,
}: StartSessionFromLauncherProps) {
  const startSessionOptionsV2 = useAppSelector(
    ({ startSessionOptionsV2 }) => startSessionOptionsV2,
  );

  const showModal = !startSessionOptionsV2.sshKeysReady;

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
      />
      <SessionSshKeyRequiredModal isOpen={showModal} project={project} />
    </div>
  );
}

function StartSessionExpiredDataConnectorsModal({
  launcher,
  project,
}: StartSessionFromLauncherProps) {
  const startSessionOptionsV2 = useAppSelector(
    ({ startSessionOptionsV2 }) => startSessionOptionsV2,
  );

  const showModal = !startSessionOptionsV2.dataConnectorsExpirationReady;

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
      />
      <SessionExpiredDataConnectorsModal
        isOpen={showModal}
        project={project}
        dataConnectors={startSessionOptionsV2.dataConnectors ?? []}
      />
    </div>
  );
}
