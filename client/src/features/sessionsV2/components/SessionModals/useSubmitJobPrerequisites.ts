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

import { useMemo, useState } from "react";

import type { Project } from "~/features/projectsV2/api/projectV2.api";
import { useGetNamespacesByNamespaceProjectsAndSlugQuery } from "~/features/projectsV2/api/projectV2.enhanced-api";
import useFrozenValue from "~/utils/customHooks/useFrozenValue.hook";
import type { SessionLauncher } from "../../api/sessionLaunchersV2.api";
import {
  buildSharedPrerequisiteSteps,
  mergeConnectorServerFields,
} from "../../sharedPrerequisites.utils";
import type { SessionStartDataConnectorConfiguration } from "../../startSessionOptionsV2.types";
import useSessionLaunchPrerequisites from "../../useSessionLaunchPrerequisites.hook";
import { jobSubmitSnapshotInput } from "./jobSubmitWizard.utils";

interface UseSubmitJobPrerequisitesArgs {
  launcher: SessionLauncher;
  project: Project;
}

/**
 * Loads what the job needs before it can be submitted: the prerequisites
 * queries, the data connector configurations (kept locally so edits survive
 * refetches) and the frozen list of wizard steps.
 */
export default function useSubmitJobPrerequisites({
  launcher,
  project,
}: UseSubmitJobPrerequisitesArgs) {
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
  const [dataConnectorConfigs, setDataConnectorConfigs] = useState<
    SessionStartDataConnectorConfiguration[] | null
  >(null);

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
  const snapshot = useFrozenValue(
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

  return {
    dataConnectorConfigs:
      nextConnectorConfigs ?? prerequisites.dataConnectorConfigs,
    hasWritePermission: prerequisites.hasWritePermission,
    isCheckingLaunchPrerequisites: !settled,
    isLauncherResourcesError: prerequisites.isLauncherResourcesError,
    isPermissionsError: prerequisites.isPermissionsError,
    launcherResourcesError: prerequisites.launcherResourcesError,
    permissionsError: prerequisites.permissionsError,
    repositories: prerequisites.repositories,
    repositoriesError: prerequisites.repositoriesError,
    sessionSecretSlotsWithSecrets: prerequisites.sessionSecretSlotsWithSecrets,
    setDataConnectorConfigs,
    snapshot,
  };
}
