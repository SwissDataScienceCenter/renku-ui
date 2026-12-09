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
import { useEffect, useMemo } from "react";
import { useSearchParams } from "react-router";

import useAppDispatch from "~/utils/customHooks/useAppDispatch.hook";
import useAppSelector from "~/utils/customHooks/useAppSelector.hook";
import type { Project } from "../projectsV2/api/projectV2.api";
import { useGetResourcePoolsQuery } from "./api/computeResources.api";
import {
  useGetProjectsByProjectIdSessionLaunchersQuery,
  type SessionLauncher,
} from "./api/sessionLaunchersV2.api";
import { useGetSessionsImagesQuery } from "./api/sessionsV2.api";
import { DEFAULT_URL } from "./session.constants";
import {
  applyEnvVariableOverrides,
  getEnvVariableOverridesFromSearchParams,
  getLauncherImageToCheck,
  getMissingRequiredEnvVariables,
  getResourcePoolRemoteKind,
} from "./session.utils";
import {
  remotePoolNeedsAttention,
  repositoriesNeedAttention,
  sshKeyNeedsAttention,
} from "./sessionLaunchValidation.utils";
import startSessionOptionsV2Slice from "./startSessionOptionsV2.slice";
import useImagePlatformCompatibility from "./useImagePlatformCompatibility.hook";
import useRemotePoolIntegration from "./useRemotePoolIntegration.hook";
import useResourcePoolByClassId from "./useResourcePoolByClassId.hook";
import useSessionLaunchPrerequisites from "./useSessionLaunchPrerequisites.hook";
import useSessionResourceClass from "./useSessionResourceClass.hook";

const PROJECT_LAUNCHERS_POLL_INTERVAL_MS = 1_000;

interface StartSessionFromLauncherProps {
  launcher: SessionLauncher;
  project: Project;
  isCustomLaunch: boolean;
}

export default function useSessionLauncherState({
  launcher,
  project,
  isCustomLaunch,
}: StartSessionFromLauncherProps) {
  const default_url = launcher.environment?.default_url ?? "";

  const {
    dataConnectorConfigs: initialDataConnectorConfigs,
    hasExpiredDataConnectors,
    hasWritePermission,
    isFetchingOrLoadingDataConnectors: isFetchingOrLoadingStorages,
    isFetchingRepositories,
    isLoadingPermissions,
    isFetchingSessionSecrets,
    isLauncherResourcesError,
    isFetchingSshKeys,
    isReadyDataConnectorConfigs,
    launcherResourcesError,
    repositories,
    sessionSecretSlotsWithSecrets,
    sshKeys,
  } = useSessionLaunchPrerequisites({
    launcherId: launcher.id,
    project,
    autoMarkSecretsReady: true,
  });

  const { data: resourcePools } = useGetResourcePoolsQuery({});
  const {
    isPendingResourceClass,
    isResourceClassSettled,
    launcherClassAvailable,
    setResourceClass,
  } = useSessionResourceClass({
    launcher,
    isCustomLaunch,
    resourcePools,
  });

  const containerImage = launcher.environment?.container_image ?? "";
  const isExternalImageEnvironment =
    !!containerImage &&
    launcher.environment?.environment_kind === "CUSTOM" &&
    launcher.environment?.environment_image_source === "image";
  const { data: dataSessionImage, isLoading: isLoadingSessionImage } =
    useGetSessionsImagesQuery(
      isExternalImageEnvironment && containerImage
        ? { imageUrl: containerImage }
        : skipToken,
    );
  const sessionImage = useMemo(() => {
    if (isExternalImageEnvironment && containerImage) {
      return dataSessionImage;
    }
    return { accessible: true };
  }, [containerImage, dataSessionImage, isExternalImageEnvironment]);

  const startSessionOptionsV2 = useAppSelector(
    ({ startSessionOptionsV2 }) => startSessionOptionsV2,
  );

  // Check the launch against the requirements of the selected remote pool
  const [searchParams] = useSearchParams();
  const selectedSessionClass = startSessionOptionsV2.sessionClass;
  const {
    resourcePool: selectedResourcePool,
    isLoading: isLoadingSelectedResourcePool,
  } = useResourcePoolByClassId(
    selectedSessionClass !== 0 ? selectedSessionClass : undefined,
  );
  const isRemotePool = getResourcePoolRemoteKind(selectedResourcePool) != null;
  const missingRemotePoolEnvVariables = useMemo(
    () =>
      isRemotePool
        ? getMissingRequiredEnvVariables(
            {
              env_variables: applyEnvVariableOverrides(
                launcher.env_variables,
                getEnvVariableOverridesFromSearchParams(searchParams),
              ),
            },
            selectedResourcePool,
          )
        : [],
    [isRemotePool, launcher.env_variables, searchParams, selectedResourcePool],
  );
  // The start page already subscribes to this query and freezes the wizard
  // steps. Polling updates that cache, so variables saved in another tab
  // refresh the existing resource-class step: the warning clears and the
  // step is marked done. Polling continues in the background, and focusing
  // this tab loads the launcher list again immediately.
  useGetProjectsByProjectIdSessionLaunchersQuery(
    missingRemotePoolEnvVariables.length > 0
      ? { projectId: project.id }
      : skipToken,
    {
      pollingInterval: PROJECT_LAUNCHERS_POLL_INTERVAL_MS,
      refetchOnFocus: true,
    },
  );
  const launcherImage = useMemo(
    () => getLauncherImageToCheck(launcher),
    [launcher],
  );
  const remotePoolImageCompatibility = useImagePlatformCompatibility(
    isRemotePool ? launcherImage : undefined,
    selectedResourcePool?.platform,
  );
  const remotePoolIntegration = useRemotePoolIntegration(
    isRemotePool ? selectedResourcePool : undefined,
  );
  const isCheckingRemotePool =
    selectedSessionClass === 0 ||
    isLoadingSelectedResourcePool ||
    remotePoolImageCompatibility.isLoading ||
    remotePoolIntegration.isLoading;
  // Unknown compatibility or connection while a request is in flight. A refetch
  // that already has a result does not count, so a settled step does not flicker.
  const isRemotePoolCheckUnsettled =
    selectedSessionClass !== 0 &&
    (isLoadingSelectedResourcePool ||
      (isRemotePool &&
        ((remotePoolImageCompatibility.isLoading &&
          remotePoolImageCompatibility.isCompatible === undefined) ||
          remotePoolIntegration.isLoading)));
  const remotePoolIssues = useMemo(
    () =>
      selectedResourcePool != null &&
      remotePoolNeedsAttention(
        missingRemotePoolEnvVariables,
        remotePoolImageCompatibility.isCompatible,
        remotePoolIntegration.needsConnection,
      )
        ? {
            resourcePool: selectedResourcePool,
            missingEnvVariables: missingRemotePoolEnvVariables,
            imageCompatibility: remotePoolImageCompatibility,
            integration: remotePoolIntegration,
          }
        : null,
    [
      missingRemotePoolEnvVariables,
      remotePoolImageCompatibility,
      remotePoolIntegration,
      selectedResourcePool,
    ],
  );

  const defaultSessionClass = useMemo(
    () =>
      resourcePools
        ?.filter((pool) => pool.default)
        .flatMap((pool) => pool.classes)
        .find((c) => c.default) ??
      resourcePools?.find(() => true)?.classes[0] ??
      null,
    [resourcePools],
  );

  const dispatch = useAppDispatch();

  // Reset start session options slice when we navigate away
  useEffect(() => {
    return () => {
      dispatch(startSessionOptionsV2Slice.actions.reset());
    };
  }, [dispatch]);

  // Set the default URL
  useEffect(() => {
    const defaultUrl = default_url ?? DEFAULT_URL;
    if (startSessionOptionsV2.defaultUrl !== defaultUrl) {
      dispatch(startSessionOptionsV2Slice.actions.setDefaultUrl(defaultUrl));
    }
  }, [default_url, dispatch, startSessionOptionsV2.defaultUrl]);

  useEffect(() => {
    const projectRepositories = (project.repositories ?? []).map((url) => ({
      url,
    }));
    dispatch(
      startSessionOptionsV2Slice.actions.setRepositories(projectRepositories),
    );
  }, [dispatch, project.repositories]);

  useEffect(() => {
    if (
      !isLauncherResourcesError &&
      !isFetchingOrLoadingStorages &&
      initialDataConnectorConfigs &&
      isReadyDataConnectorConfigs
    ) {
      dispatch(
        startSessionOptionsV2Slice.actions.setDataConnectorsOverrides(
          initialDataConnectorConfigs,
        ),
      );
    }
  }, [
    dispatch,
    initialDataConnectorConfigs,
    isFetchingOrLoadingStorages,
    isLauncherResourcesError,
    isReadyDataConnectorConfigs,
  ]);

  // Check for expired data connectors -- it should block only if any connector has expired
  useEffect(() => {
    if (
      !isLauncherResourcesError &&
      !isFetchingOrLoadingStorages &&
      !hasExpiredDataConnectors
    ) {
      dispatch(
        startSessionOptionsV2Slice.actions.setDataConnectorsExpirationReady(
          true,
        ),
      );
    }
  }, [
    dispatch,
    hasExpiredDataConnectors,
    isFetchingOrLoadingStorages,
    isLauncherResourcesError,
  ]);

  // check session image availability -- it should block only for external images
  useEffect(() => {
    if (
      !isExternalImageEnvironment ||
      (!!sessionImage && sessionImage.accessible)
    ) {
      dispatch(startSessionOptionsV2Slice.actions.setImageReady(true));
    }
  }, [dispatch, isExternalImageEnvironment, sessionImage]);

  // Check for code repos availability -- it should only block if any repo requires it
  useEffect(() => {
    const interrupt = repositoriesNeedAttention(
      repositories,
      hasWritePermission,
    );
    if (!isFetchingRepositories && !isLoadingPermissions && !interrupt) {
      dispatch(startSessionOptionsV2Slice.actions.setRepositoriesReady(true));
    }
  }, [
    dispatch,
    hasWritePermission,
    isFetchingRepositories,
    isLoadingPermissions,
    repositories,
  ]);

  // Check the remote pool requirements -- block if they are not met
  useEffect(() => {
    if (!isCheckingRemotePool && remotePoolIssues == null) {
      dispatch(startSessionOptionsV2Slice.actions.setRemotePoolReady(true));
    }
  }, [dispatch, isCheckingRemotePool, remotePoolIssues]);

  // Check for an SSH key -- only block if the frontend requires it
  useEffect(() => {
    if (!isFetchingSshKeys && !sshKeyNeedsAttention(launcher, sshKeys)) {
      dispatch(startSessionOptionsV2Slice.actions.setSshKeysReady(true));
    }
  }, [dispatch, isFetchingSshKeys, launcher, sshKeys]);

  return {
    containerImage,
    dataConnectorConfigs: initialDataConnectorConfigs,
    defaultSessionClass,
    hasWritePermission,
    isExternalImageEnvironment,
    isFetchingOrLoadingStorages,
    isFetchingRepositories,
    isFetchingSessionSecrets,
    isFetchingSshKeys,
    isLoadingPermissions,
    isLauncherResourcesError,
    isLoadingSessionImage,
    isCheckingRemotePool,
    isRemotePoolCheckUnsettled,
    remotePoolIssues,
    isPendingResourceClass,
    isResourceClassSettled,
    launcherClassAvailable,
    launcherResourcesError,
    repositories,
    resourcePools,
    sessionImage,
    sessionSecretSlotsWithSecrets,
    setResourceClass,
    sshKeys,
  };
}
