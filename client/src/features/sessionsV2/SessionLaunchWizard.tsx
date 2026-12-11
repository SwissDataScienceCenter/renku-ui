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
import type { SshKey } from "../usersV2/api/users.api";
import type { ResourceClassWithId } from "./api/computeResources.api";
import type { SessionLauncher } from "./api/sessionLaunchersV2.api";
import { SelectResourceClassStep } from "./components/SessionModals/SelectResourceClassStep";
import { buildLauncherPageUrl } from "./session.utils";
import SessionImageStep from "./SessionImageStep";
import { sshKeyNeedsAttention } from "./sessionLaunchValidation.utils";
import {
  getResourceClassStepProgress,
  isSessionLaunchStepId,
  type SessionLaunchSnapshot,
  type SessionLaunchSnapshotStep,
  type SessionLaunchStepId,
} from "./sessionLaunchWizard.utils";
import SessionSshKeyStep, {
  SessionSshKeyStatusBadge,
} from "./SessionSshKeyStep";
import type { ImageToCheck } from "./sessionsV2.types";
import { countResolvedSharedStep } from "./sharedPrerequisites.utils";
import SharedPrerequisiteStepContent, {
  sharedPrerequisiteWizardStep,
} from "./SharedPrerequisiteStep";
import startSessionOptionsV2Slice from "./startSessionOptionsV2.slice";
import type { StartSessionOptionsV2 } from "./startSessionOptionsV2.types";
import useMarkLaunchStepsReady from "./useMarkLaunchStepsReady.hook";

const LAUNCH_ONLY_STEP_LABELS = {
  resourceClass: "Resource class",
  image: "Environment image",
  sshKey: "SSH key",
} as const;

interface SessionLaunchWizardProps {
  hasWritePermission: boolean;
  image?: ImageToCheck;
  imageResolved: boolean;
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
  onResourceClassWarningsSkipped: (classId: number) => void;
  onSkipSteps: (stepIds: readonly SessionLaunchStepId[]) => void;
  project: Project;
  remotePoolWarningCount: number;
  repositories: GetRepositoriesApiResponse[] | undefined;
  notice?: ReactNode;
  sessionSecretSlotsWithSecrets: SessionSecretSlotWithSecret[];
  skippedResourceClassId: number | null;
  skippedStepIds: readonly SessionLaunchStepId[];
  snapshot: SessionLaunchSnapshot;
  sshKeys: SshKey[] | undefined;
}

export default function SessionLaunchWizard({
  hasWritePermission,
  image,
  imageResolved,
  isCustomLaunch,
  isPendingResourceClass,
  isRemotePoolCheckUnsettled,
  launcher,
  launcherClassAvailable,
  onCancel,
  onLaunch,
  notice,
  onResourceClass,
  onResourceClassWarningsSkipped,
  onSkipSteps,
  project,
  remotePoolWarningCount,
  repositories,
  sessionSecretSlotsWithSecrets,
  skippedResourceClassId,
  skippedStepIds,
  snapshot,
  sshKeys,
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

  const markStepsReady = useMarkLaunchStepsReady();

  const skipResourceClassWarnings = useCallback(() => {
    if (
      options.sessionClass === 0 ||
      !resourceClassDiskValid ||
      isRemotePoolCheckUnsettled
    ) {
      return;
    }
    onResourceClassWarningsSkipped(options.sessionClass);
  }, [
    isRemotePoolCheckUnsettled,
    onResourceClassWarningsSkipped,
    options.sessionClass,
    resourceClassDiskValid,
  ]);

  const skipStep = useCallback(
    (stepId: SessionLaunchStepId) => {
      if (stepId === "resourceClass") {
        skipResourceClassWarnings();
        return;
      }
      onSkipSteps([stepId]);
      const nextConfigs = markStepsReady([stepId], dataConnectors);
      if (nextConfigs !== dataConnectors) {
        storeCredentials(nextConfigs);
      }
    },
    [
      dataConnectors,
      markStepsReady,
      onSkipSteps,
      skipResourceClassWarnings,
      storeCredentials,
    ],
  );

  const onSubmit = useCallback(() => {
    if (storageTesting || isRemotePoolCheckUnsettled) {
      return;
    }
    skipResourceClassWarnings();
    const stepIds = snapshot.steps
      .map((step) => step.id)
      .filter((stepId) => stepId !== "resourceClass");
    onSkipSteps(stepIds);
    const nextConfigs = markStepsReady(stepIds, dataConnectors);
    if (nextConfigs !== dataConnectors) {
      storeCredentials(nextConfigs);
    }
    dispatch(startSessionOptionsV2Slice.actions.setRemotePoolReady(true));
    onLaunch();
  }, [
    dataConnectors,
    dispatch,
    isRemotePoolCheckUnsettled,
    markStepsReady,
    onLaunch,
    onSkipSteps,
    skipResourceClassWarnings,
    snapshot.steps,
    storageTesting,
    storeCredentials,
  ]);

  const progress = {
    hasWritePermission,
    imageResolved,
    isPendingResourceClass,
    isRemotePoolCheckUnsettled,
    options,
    remotePoolWarningCount,
    repositories,
    resourceClassDiskValid,
    sessionSecretSlotsWithSecrets,
    skippedResourceClassId,
    skippedStepIds,
    sshReady: !sshKeyNeedsAttention(launcher, sshKeys),
  };

  const renderStepContent = (step: SessionLaunchSnapshotStep): ReactNode => {
    if (step.id === "resourceClass") {
      return (
        <SelectResourceClassStep
          image={image}
          isCustom={isCustomLaunch}
          launcherClassAvailable={launcherClassAvailable}
          launcherEnvVariables={launcher.env_variables}
          launcherUrl={buildLauncherPageUrl(
            project.namespace,
            project.slug,
            launcher.id,
          )}
          onCommit={onResourceClass}
          onDiskValidChange={onResourceClassDiskValidChange}
          resourceClassId={launcher.resource_class_id}
        />
      );
    }
    if (step.id === "image") {
      return <SessionImageStep launcher={launcher} />;
    }
    if (step.id === "sshKey") {
      return (
        <SessionSshKeyStep
          hasSshKey={!sshKeyNeedsAttention(launcher, sshKeys)}
        />
      );
    }
    return (
      <SharedPrerequisiteStepContent
        dataConnectorConfigs={dataConnectors}
        onCredentialsResolved={storeCredentials}
        onStorageTestingChange={onStorageTestingChange}
        project={project}
        repositoriesReady={options.repositoriesReady}
        sessionSecretSlotsWithSecrets={sessionSecretSlotsWithSecrets}
        step={{ id: step.id, items: step.items }}
        userSecretsReady={options.userSecretsReady}
      />
    );
  };

  return (
    <PrerequisitesWizard
      isOpen
      isSubmitDisabled={storageTesting}
      notice={notice}
      onCancel={onCancel}
      onContinue={(stepId) => {
        if (isSessionLaunchStepId(stepId)) {
          skipStep(stepId);
        }
      }}
      onSubmit={onSubmit}
      skipAllLabel="Launch now"
      steps={snapshot.steps.map((step) =>
        toWizardStep(step, progress, renderStepContent(step)),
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
  if (step.id === "resourceClass") {
    return resourceClassWizardStep(
      step,
      progress,
      content,
      LAUNCH_ONLY_STEP_LABELS.resourceClass,
    );
  }
  if (step.id === "image" || step.id === "sshKey") {
    const skipped = progress.skippedStepIds.includes(step.id);
    const ready =
      skipped ||
      (step.id === "image" ? progress.imageResolved : progress.sshReady);
    return {
      id: step.id,
      kind: "multi",
      label: LAUNCH_ONLY_STEP_LABELS[step.id],
      resolved: ready ? step.items.length : 0,
      total: step.items.length,
      titleBadge:
        step.id === "sshKey"
          ? sshKeyTitleBadge(progress.sshReady, skipped)
          : undefined,
      content,
    };
  }
  const sharedStep = { id: step.id, items: step.items };
  return sharedPrerequisiteWizardStep(
    sharedStep,
    countResolvedSharedStep(sharedStep, {
      dataConnectors: progress.options.dataConnectors,
      hasWritePermission: progress.hasWritePermission,
      repositories: progress.repositories,
      sessionSecretSlotsWithSecrets: progress.sessionSecretSlotsWithSecrets,
      skipped: progress.skippedStepIds.includes(step.id),
    }),
    content,
  );
}

function sshKeyTitleBadge(sshReady: boolean, skipped: boolean) {
  if (sshReady) {
    return <SessionSshKeyStatusBadge status="resolved" />;
  }
  return skipped ? <SessionSshKeyStatusBadge status="skipped" /> : undefined;
}

interface StepProgressArgs {
  hasWritePermission: boolean;
  imageResolved: boolean;
  isPendingResourceClass: boolean;
  isRemotePoolCheckUnsettled: boolean;
  options: StartSessionOptionsV2;
  remotePoolWarningCount: number;
  repositories: GetRepositoriesApiResponse[] | undefined;
  resourceClassDiskValid: boolean;
  sessionSecretSlotsWithSecrets: SessionSecretSlotWithSecret[];
  skippedResourceClassId: number | null;
  skippedStepIds: readonly SessionLaunchStepId[];
  sshReady: boolean;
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
      isNavigationLocked: true,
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
