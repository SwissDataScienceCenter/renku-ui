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

import { useCallback, useMemo, useState, type ReactNode } from "react";

import PrerequisitesWizard from "~/components/prerequisitesWizard/PrerequisitesWizard";
import type { WizardStep } from "~/components/prerequisitesWizard/prerequisitesWizard.types";
import useAppDispatch from "~/utils/customHooks/useAppDispatch.hook";
import useAppSelector from "~/utils/customHooks/useAppSelector.hook";
import type { DataConnectorConfiguration } from "../dataConnectorsV2/components/useDataConnectorConfiguration.hook";
import type { SessionSecretSlotWithSecret } from "../ProjectPageV2/ProjectPageContent/SessionSecrets/sessionSecrets.types";
import type { Project } from "../projectsV2/api/projectV2.api";
import type { GetRepositoriesApiResponse } from "../repositories/api/repositories.api";
import type { ResourceClassWithId } from "./api/computeResources.api";
import type { SessionLauncher } from "./api/sessionLaunchersV2.api";
import { SelectResourceClassModal } from "./components/SessionModals/SelectResourceClass";
import { buildLauncherPageUrl } from "./session.utils";
import SessionExpiredDataConnectorsModal from "./SessionExpiredDataConnectorsModal";
import SessionImageModal from "./SessionImageModal";
import {
  doesCloudStorageNeedCredentials,
  isDataConnectorExpired,
} from "./sessionLaunchValidation.utils";
import {
  applyLaunchSkips,
  countResolvedConnectors,
  countResolvedRepositories,
  countResolvedSecrets,
  getResourceClassStepProgress,
  type SessionLaunchSnapshot,
  type SessionLaunchSnapshotStep,
  type SessionLaunchStepId,
} from "./sessionLaunchWizard.utils";
import SessionRepositoriesModal from "./SessionRepositoriesModal";
import SessionSecretsModal from "./SessionSecretsModal";
import SessionSshKeyRequiredModal from "./SessionSshKeyRequiredModal";
import SessionStorageCredentials from "./SessionStorageCredentials";
import type { ImageToCheck } from "./sessionsV2.types";
import startSessionOptionsV2Slice from "./startSessionOptionsV2.slice";
import type { StartSessionOptionsV2 } from "./startSessionOptionsV2.types";

const STEP_LABELS: Record<SessionLaunchStepId, string> = {
  resourceClass: "Resource class",
  image: "Environment image",
  repositories: "Repositories",
  expiredDataConnectors: "Expired data connectors",
  sessionSecrets: "Session secrets",
  sshKey: "SSH key",
  storageCredentials: "Storage credentials",
};

interface SessionLaunchWizardProps {
  hasWritePermission: boolean;
  image?: ImageToCheck;
  isCustomLaunch: boolean;
  isPendingResourceClass: boolean;
  isRemotePoolCheckUnsettled: boolean;
  launcher: SessionLauncher;
  launcherClassAvailable: boolean;
  onCancel: () => void;
  onLaunch: () => void;
  onResourceClass: (
    resourceClass: ResourceClassWithId,
    diskStorage: number | undefined,
  ) => void;
  project: Project;
  remotePoolWarningCount: number;
  repositories: GetRepositoriesApiResponse[] | undefined;
  notice?: ReactNode;
  sessionSecretSlotsWithSecrets: SessionSecretSlotWithSecret[];
  snapshot: SessionLaunchSnapshot;
}

export default function SessionLaunchWizard({
  hasWritePermission,
  image,
  isCustomLaunch,
  isPendingResourceClass,
  isRemotePoolCheckUnsettled,
  launcher,
  launcherClassAvailable,
  onCancel,
  onLaunch,
  notice,
  onResourceClass,
  project,
  remotePoolWarningCount,
  repositories,
  sessionSecretSlotsWithSecrets,
  snapshot,
}: SessionLaunchWizardProps) {
  const dispatch = useAppDispatch();
  const options = useAppSelector(
    ({ startSessionOptionsV2 }) => startSessionOptionsV2,
  );
  const dataConnectors = useMemo(
    () => options.dataConnectors ?? [],
    [options.dataConnectors],
  );
  const [resourceClassDiskValid, setResourceClassDiskValid] = useState(true);
  const [skippedResourceClassId, setSkippedResourceClassId] = useState<
    number | null
  >(null);
  const [storageTesting, setStorageTesting] = useState(false);
  const onResourceClassDiskValidChange = useCallback((valid: boolean) => {
    setResourceClassDiskValid(valid);
  }, []);
  const onStorageTestingChange = useCallback((testing: boolean) => {
    setStorageTesting(testing);
  }, []);
  const storeCredentials = useCallback(
    (configs: DataConnectorConfiguration[]) => {
      dispatch(
        startSessionOptionsV2Slice.actions.setDataConnectorsOverrides(configs),
      );
    },
    [dispatch],
  );

  const markStepReady = useCallback(
    (stepId: SessionLaunchStepId, configs: DataConnectorConfiguration[]) => {
      if (stepId === "image") {
        dispatch(startSessionOptionsV2Slice.actions.setImageReady(true));
      } else if (stepId === "repositories") {
        dispatch(startSessionOptionsV2Slice.actions.setRepositoriesReady(true));
      } else if (stepId === "expiredDataConnectors") {
        dispatch(
          startSessionOptionsV2Slice.actions.setDataConnectorsExpirationReady(
            true,
          ),
        );
        return applyLaunchSkips(configs, [stepId]);
      } else if (stepId === "sessionSecrets") {
        dispatch(startSessionOptionsV2Slice.actions.setUserSecretsReady(true));
      } else if (stepId === "sshKey") {
        dispatch(startSessionOptionsV2Slice.actions.setSshKeysReady(true));
      } else if (stepId === "storageCredentials") {
        return applyLaunchSkips(configs, [stepId]);
      }
      return configs;
    },
    [dispatch],
  );

  const skipResourceClassWarnings = useCallback(() => {
    if (
      options.sessionClass === 0 ||
      !resourceClassDiskValid ||
      isRemotePoolCheckUnsettled
    ) {
      return;
    }
    setSkippedResourceClassId(options.sessionClass);
  }, [
    isRemotePoolCheckUnsettled,
    options.sessionClass,
    resourceClassDiskValid,
  ]);

  const skipStep = useCallback(
    (stepId: SessionLaunchStepId) => {
      if (stepId === "resourceClass") {
        skipResourceClassWarnings();
      }
      const nextConfigs = markStepReady(stepId, dataConnectors);
      if (nextConfigs !== dataConnectors) {
        storeCredentials(nextConfigs);
      }
    },
    [
      dataConnectors,
      markStepReady,
      skipResourceClassWarnings,
      storeCredentials,
    ],
  );

  const onSubmit = useCallback(() => {
    if (storageTesting || isRemotePoolCheckUnsettled) {
      return;
    }
    skipResourceClassWarnings();
    const nextConfigs = snapshot.steps.reduce(
      (configs, step) => markStepReady(step.id, configs),
      dataConnectors,
    );
    if (nextConfigs !== dataConnectors) {
      storeCredentials(nextConfigs);
    }
    dispatch(startSessionOptionsV2Slice.actions.setRemotePoolReady(true));
    onLaunch();
  }, [
    dataConnectors,
    dispatch,
    isRemotePoolCheckUnsettled,
    markStepReady,
    onLaunch,
    skipResourceClassWarnings,
    snapshot.steps,
    storageTesting,
    storeCredentials,
  ]);

  const progress = {
    hasWritePermission,
    isPendingResourceClass,
    isRemotePoolCheckUnsettled,
    options,
    remotePoolWarningCount,
    repositories,
    resourceClassDiskValid,
    sessionSecretSlotsWithSecrets,
    skippedResourceClassId,
  };

  return (
    <PrerequisitesWizard
      isOpen
      isSubmitDisabled={storageTesting}
      notice={notice}
      onCancel={onCancel}
      onContinue={(stepId) => skipStep(stepId as SessionLaunchStepId)}
      onSubmit={onSubmit}
      skipAllLabel="Launch now"
      steps={snapshot.steps.map((step) =>
        toWizardStep(
          step,
          progress,
          <SessionLaunchStepContent
            dataConnectors={dataConnectors}
            image={image}
            isCustomLaunch={isCustomLaunch}
            launcher={launcher}
            launcherClassAvailable={launcherClassAvailable}
            onCredentialsResolved={storeCredentials}
            onResourceClass={onResourceClass}
            onResourceClassDiskValidChange={onResourceClassDiskValidChange}
            onStorageTestingChange={onStorageTestingChange}
            options={options}
            project={project}
            sessionSecretSlotsWithSecrets={sessionSecretSlotsWithSecrets}
            step={step}
          />,
        ),
      )}
      submitLabel="Launch session"
      submitOutcome="launches the session"
      summaryTitle={launcher.name}
      title="Review session and verify prerequisites"
    />
  );
}

function toWizardStep(
  step: SessionLaunchSnapshotStep,
  progress: StepProgressArgs,
  content: ReactNode,
): WizardStep {
  const label = STEP_LABELS[step.id];
  if (step.id === "resourceClass") {
    return resourceClassWizardStep(step, progress, content, label);
  }
  return {
    id: step.id,
    kind: "multi",
    label,
    resolved: resolvedItemCount(step, progress),
    total: step.items.length,
    content,
  };
}

interface StepProgressArgs {
  hasWritePermission: boolean;
  isPendingResourceClass: boolean;
  isRemotePoolCheckUnsettled: boolean;
  options: StartSessionOptionsV2;
  remotePoolWarningCount: number;
  repositories: GetRepositoriesApiResponse[] | undefined;
  resourceClassDiskValid: boolean;
  sessionSecretSlotsWithSecrets: SessionSecretSlotWithSecret[];
  skippedResourceClassId: number | null;
}

function resourceClassWizardStep(
  step: SessionLaunchSnapshotStep,
  progress: StepProgressArgs,
  content: ReactNode,
  label: string,
): WizardStep {
  const { options } = progress;
  const stepProgress = getResourceClassStepProgress({
    diskValid: progress.resourceClassDiskValid,
    hasResourceClass:
      !progress.isPendingResourceClass && options.sessionClass !== 0,
    isCheckUnsettled: progress.isRemotePoolCheckUnsettled,
    warningCount: progress.remotePoolWarningCount,
    warningsSkipped:
      progress.skippedResourceClassId != null &&
      progress.skippedResourceClassId === options.sessionClass,
  });
  if (stepProgress.state === "checking") {
    return {
      id: step.id,
      kind: "single",
      label,
      isRequired: true,
      isSatisfied: false,
      pendingText: "Checking",
      content,
    };
  }
  if (stepProgress.state === "pending") {
    return {
      id: step.id,
      kind: "multi",
      label,
      isRequired: false,
      resolved: 0,
      total: stepProgress.count,
      content,
    };
  }
  return {
    id: step.id,
    kind: "single",
    label,
    isRequired: true,
    isSatisfied: stepProgress.state === "done",
    content,
  };
}

function resolvedItemCount(
  step: SessionLaunchSnapshotStep,
  {
    hasWritePermission,
    options,
    repositories,
    sessionSecretSlotsWithSecrets,
  }: StepProgressArgs,
): number {
  if (step.id === "repositories") {
    if (options.repositoriesReady) return step.items.length;
    return countResolvedRepositories(
      step.items,
      repositories,
      hasWritePermission,
    );
  }
  if (step.id === "expiredDataConnectors") {
    if (options.dataConnectorsExpirationReady) return step.items.length;
    return countResolvedConnectors(
      step.items,
      options.dataConnectors,
      isDataConnectorExpired,
    );
  }
  if (step.id === "sessionSecrets") {
    if (options.userSecretsReady) return step.items.length;
    return countResolvedSecrets(step.items, sessionSecretSlotsWithSecrets);
  }
  if (step.id === "image") {
    return options.imageReady ? step.items.length : 0;
  }
  if (step.id === "sshKey") {
    return options.sshKeysReady ? step.items.length : 0;
  }
  if (step.id !== "storageCredentials") {
    return 0;
  }
  return countResolvedConnectors(
    step.items,
    options.dataConnectors,
    doesCloudStorageNeedCredentials,
  );
}

function SessionLaunchStepContent({
  dataConnectors,
  image,
  isCustomLaunch,
  launcher,
  launcherClassAvailable,
  onCredentialsResolved,
  onResourceClass,
  onResourceClassDiskValidChange,
  onStorageTestingChange,
  options,
  project,
  sessionSecretSlotsWithSecrets,
  step,
}: {
  dataConnectors: DataConnectorConfiguration[];
  image?: ImageToCheck;
  isCustomLaunch: boolean;
  launcher: SessionLauncher;
  launcherClassAvailable: boolean;
  onCredentialsResolved: (configs: DataConnectorConfiguration[]) => void;
  onResourceClass: SessionLaunchWizardProps["onResourceClass"];
  onResourceClassDiskValidChange: (valid: boolean) => void;
  onStorageTestingChange: (testing: boolean) => void;
  options: StartSessionOptionsV2;
  project: Project;
  sessionSecretSlotsWithSecrets: SessionSecretSlotWithSecret[];
  step: SessionLaunchSnapshotStep;
}) {
  if (step.id === "resourceClass") {
    return (
      <SelectResourceClassModal
        image={image}
        isCustom={isCustomLaunch}
        launcherClassAvailable={launcherClassAvailable}
        launcherEnvVariables={launcher.env_variables}
        launcherUrl={buildLauncherPageUrl(
          project.namespace,
          project.slug,
          launcher.id,
        )}
        onContinue={onResourceClass}
        onDiskValidChange={onResourceClassDiskValidChange}
        resourceClassId={launcher.resource_class_id}
      />
    );
  }
  if (step.id === "image") {
    return <SessionImageModal launcher={launcher} />;
  }
  if (step.id === "repositories") {
    return (
      <SessionRepositoriesModal
        project={project}
        repositoriesReady={options.repositoriesReady}
        visibleItems={step.items}
      />
    );
  }
  if (step.id === "expiredDataConnectors") {
    return (
      <SessionExpiredDataConnectorsModal
        dataConnectors={dataConnectors}
        visibleItems={step.items}
      />
    );
  }
  if (step.id === "sessionSecrets") {
    return (
      <SessionSecretsModal
        project={project}
        sessionSecretSlotsWithSecrets={sessionSecretSlotsWithSecrets}
        userSecretsReady={options.userSecretsReady}
        visibleItems={step.items}
      />
    );
  }
  if (step.id === "sshKey") {
    return <SessionSshKeyRequiredModal />;
  }
  return (
    <SessionStorageCredentials
      dataConnectorConfigs={dataConnectors}
      onCredentialResolved={onCredentialsResolved}
      onTestingChange={onStorageTestingChange}
    />
  );
}
