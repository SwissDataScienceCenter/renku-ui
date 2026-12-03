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

import { useCallback, useState, type ReactNode } from "react";

import PrerequisitesWizard from "~/components/prerequisitesWizard/PrerequisitesWizard";
import type { WizardStep } from "~/components/prerequisitesWizard/prerequisitesWizard.types";
import type { DataConnectorConfiguration } from "../../../dataConnectorsV2/components/useDataConnectorConfiguration.hook";
import type { SessionSecretSlotWithSecret } from "../../../ProjectPageV2/ProjectPageContent/SessionSecrets/sessionSecrets.types";
import type { Project } from "../../../projectsV2/api/projectV2.api";
import type { GetRepositoriesApiResponse } from "../../../repositories/api/repositories.api";
import type { SessionLauncher } from "../../api/sessionLaunchersV2.api";
import SessionExpiredDataConnectorsModal from "../../SessionExpiredDataConnectorsModal";
import {
  doesCloudStorageNeedCredentials,
  isDataConnectorExpired,
  repositoriesNeedAttention,
} from "../../sessionLaunchValidation.utils";
import { applyLaunchSkips } from "../../sessionLaunchWizard.utils";
import SessionRepositoriesModal from "../../SessionRepositoriesModal";
import SessionSecretsModal from "../../SessionSecretsModal";
import SessionStorageCredentials from "../../SessionStorageCredentials";
import type { SessionStartDataConnectorConfiguration } from "../../startSessionOptionsV2.types";
import type {
  JobSubmitSnapshot,
  JobSubmitSnapshotStep,
  JobSubmitStepId,
} from "./jobSubmitWizard.utils";
import { SubmitJobEnvironmentMeta } from "./SubmitJobEnvironmentSummary";
import {
  SubmitJobReviewFields,
  type SubmitJobReviewFormApi,
} from "./SubmitJobFormModal";
import type { SubmitJobFlow } from "./useSubmitJobFlow";
import type { SubmitJobForm } from "./useSubmitJobForm";

const STEP_LABELS: Record<JobSubmitStepId, string> = {
  repositories: "Repositories",
  expiredDataConnectors: "Expired data connectors",
  sessionSecrets: "Session secrets",
  storageCredentials: "Storage credentials",
};

interface JobSubmitWizardProps {
  dataConnectorConfigs: SessionStartDataConnectorConfiguration[];
  hasWritePermission: boolean;
  launcher: SessionLauncher;
  onCancel: () => void;
  onDataConnectorsChange: (
    configs: SessionStartDataConnectorConfiguration[],
  ) => void;
  onSubmit: (
    data: SubmitJobForm,
    configs: SessionStartDataConnectorConfiguration[],
  ) => void;
  project: Project;
  repositories: GetRepositoriesApiResponse[] | undefined;
  review: SubmitJobReviewFormApi;
  sessionSecretSlotsWithSecrets: SessionSecretSlotWithSecret[];
  snapshot: JobSubmitSnapshot;
  submitJobFlow: SubmitJobFlow;
}

export default function JobSubmitWizard({
  dataConnectorConfigs,
  hasWritePermission,
  launcher,
  onCancel,
  onDataConnectorsChange,
  onSubmit,
  project,
  repositories,
  review,
  sessionSecretSlotsWithSecrets,
  snapshot,
  submitJobFlow,
}: JobSubmitWizardProps) {
  const [skippedStepIds, setSkippedStepIds] = useState<JobSubmitStepId[]>([]);
  const [storageTesting, setStorageTesting] = useState(false);
  const onStorageTestingChange = useCallback((testing: boolean) => {
    setStorageTesting(testing);
  }, []);

  const skipStep = useCallback(
    (stepId: JobSubmitStepId) => {
      setSkippedStepIds((current) =>
        current.includes(stepId) ? current : [...current, stepId],
      );
      onDataConnectorsChange(applyLaunchSkips(dataConnectorConfigs, [stepId]));
    },
    [dataConnectorConfigs, onDataConnectorsChange],
  );

  const { canSubmitReview, handleSubmit } = review;
  const submitJob = useCallback(() => {
    if (storageTesting || !canSubmitReview) {
      return;
    }
    void handleSubmit((data) => {
      if (data.resourceClass == null) {
        return;
      }
      const stepIds = snapshot.steps.map((step) => step.id);
      onSubmit(data, applyLaunchSkips(dataConnectorConfigs, stepIds));
    })();
  }, [
    canSubmitReview,
    dataConnectorConfigs,
    handleSubmit,
    onSubmit,
    snapshot.steps,
    storageTesting,
  ]);

  const progress = {
    dataConnectorConfigs,
    hasWritePermission,
    repositories,
    sessionSecretSlotsWithSecrets,
    skippedStepIds,
  };

  return (
    <PrerequisitesWizard
      isOpen
      isSubmitDisabled={!review.canSubmitReview || storageTesting}
      onCancel={onCancel}
      onContinue={(stepId) => {
        if (stepId !== "review") {
          skipStep(stepId as JobSubmitStepId);
        }
      }}
      onSubmit={submitJob}
      skipAllLabel="Submit now"
      steps={[
        toReviewStep(
          review.isReviewValid,
          <SubmitJobReviewFields
            launcher={launcher}
            review={review}
            showWarnings
            submitJobFlow={submitJobFlow}
          />,
        ),
        ...snapshot.steps.map((step) =>
          toPrerequisiteStep(
            step,
            progress,
            <JobSubmitStepContent
              dataConnectorConfigs={dataConnectorConfigs}
              onCredentialsFinished={onDataConnectorsChange}
              onStorageTestingChange={onStorageTestingChange}
              project={project}
              sessionSecretSlotsWithSecrets={sessionSecretSlotsWithSecrets}
              skipped={skippedStepIds.includes(step.id)}
              step={step}
            />,
          ),
        ),
      ]}
      submitDisabledReason={reviewSubmitReason(review, storageTesting)}
      submitLabel="Submit job"
      submitOutcome="submits the job"
      summaryDetails={<SubmitJobEnvironmentMeta launcher={launcher} />}
      summaryTitle={launcher.name}
      title="Review job and verify prerequisites"
    />
  );
}

function reviewSubmitReason(
  review: SubmitJobReviewFormApi,
  storageTesting: boolean,
): string | undefined {
  if (!review.isReviewValid || review.isFormLoading) {
    return undefined;
  }
  if (review.isPermissionsError) {
    return "Project permissions could not be loaded.";
  }
  if (review.isLauncherResourcesError) {
    return "Launcher resources could not be loaded.";
  }
  if (!review.displayLaunchSession) {
    return "The environment is not ready to run this job.";
  }
  if (storageTesting) {
    return "Wait for the connection test to finish.";
  }
  return undefined;
}

function toReviewStep(isSatisfied: boolean, content: ReactNode): WizardStep {
  return {
    id: "review",
    kind: "single",
    label: "Review job",
    isRequired: true,
    isSatisfied,
    pendingText: "To review",
    description:
      "Check how this job will run. You can customize it before submitting.",
    content,
  };
}

interface StepProgress {
  dataConnectorConfigs: SessionStartDataConnectorConfiguration[];
  hasWritePermission: boolean;
  repositories: GetRepositoriesApiResponse[] | undefined;
  sessionSecretSlotsWithSecrets: SessionSecretSlotWithSecret[];
  skippedStepIds: JobSubmitStepId[];
}

function toPrerequisiteStep(
  step: JobSubmitSnapshotStep,
  progress: StepProgress,
  content: ReactNode,
): WizardStep {
  return {
    id: step.id,
    kind: "multi",
    label: STEP_LABELS[step.id],
    resolved: resolvedItemCount(step, progress),
    total: step.items.length,
    content,
  };
}

function resolvedItemCount(
  step: JobSubmitSnapshotStep,
  progress: StepProgress,
) {
  if (progress.skippedStepIds.includes(step.id)) {
    return step.items.length;
  }
  if (step.id === "repositories") {
    return step.items.filter(
      (item) =>
        !repositoriesNeedAttention(
          progress.repositories?.filter(
            (repository) => repository.url === item.id,
          ),
          progress.hasWritePermission,
        ),
    ).length;
  }
  if (step.id === "expiredDataConnectors") {
    return step.items.filter((item) => {
      const config = progress.dataConnectorConfigs.find(
        (candidate) => candidate.dataConnector.id === item.id,
      );
      return config == null || !isDataConnectorExpired(config);
    }).length;
  }
  if (step.id === "sessionSecrets") {
    return step.items.filter((item) =>
      progress.sessionSecretSlotsWithSecrets.some(
        (slot) => slot.secretSlot.id === item.id && slot.secretId != null,
      ),
    ).length;
  }
  return step.items.filter((item) => {
    const config = progress.dataConnectorConfigs.find(
      (candidate) => candidate.dataConnector.id === item.id,
    );
    return config == null || !doesCloudStorageNeedCredentials(config);
  }).length;
}

function JobSubmitStepContent({
  dataConnectorConfigs,
  onCredentialsFinished,
  onStorageTestingChange,
  project,
  sessionSecretSlotsWithSecrets,
  skipped,
  step,
}: {
  dataConnectorConfigs: SessionStartDataConnectorConfiguration[];
  onCredentialsFinished: (configs: DataConnectorConfiguration[]) => void;
  onStorageTestingChange: (testing: boolean) => void;
  project: Project;
  sessionSecretSlotsWithSecrets: SessionSecretSlotWithSecret[];
  skipped: boolean;
  step: JobSubmitSnapshotStep;
}) {
  if (step.id === "repositories") {
    return (
      <SessionRepositoriesModal
        embedded
        isOpen
        project={project}
        repositoriesReady={skipped}
        visibleItems={step.items}
        warningIntro="your attention before submitting the job"
      />
    );
  }
  if (step.id === "expiredDataConnectors") {
    return (
      <SessionExpiredDataConnectorsModal
        dataConnectors={dataConnectorConfigs}
        embedded
        isOpen
        project={project}
        visibleItems={step.items}
      />
    );
  }
  if (step.id === "sessionSecrets") {
    return (
      <SessionSecretsModal
        embedded
        isOpen
        project={project}
        requires="a value before submitting the job"
        sessionSecretSlotsWithSecrets={sessionSecretSlotsWithSecrets}
        title="Job secrets"
        userSecretsReady={skipped}
        visibleItems={step.items}
      />
    );
  }
  return (
    <SessionStorageCredentials
      context="job"
      dataConnectorConfigs={dataConnectorConfigs}
      onCredentialResolved={onCredentialsFinished}
      onFinished={onCredentialsFinished}
      onTestingChange={onStorageTestingChange}
    />
  );
}
