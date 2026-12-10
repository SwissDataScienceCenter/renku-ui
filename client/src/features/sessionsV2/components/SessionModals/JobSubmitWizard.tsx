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
import type { SessionSecretSlotWithSecret } from "~/features/ProjectPageV2/ProjectPageContent/SessionSecrets/sessionSecrets.types";
import type { Project } from "~/features/projectsV2/api/projectV2.api";
import type { GetRepositoriesApiResponse } from "~/features/repositories/api/repositories.api";
import type { SessionLauncher } from "../../api/sessionLaunchersV2.api";
import {
  applyLaunchSkips,
  countResolvedSharedStep,
  isSharedPrerequisiteStepId,
  type SharedPrerequisiteStepId,
} from "../../sharedPrerequisites.utils";
import SharedPrerequisiteStepContent, {
  sharedPrerequisiteWizardStep,
} from "../../SharedPrerequisiteStep";
import type { SessionStartDataConnectorConfiguration } from "../../startSessionOptionsV2.types";
import type { JobSubmitSnapshot } from "./jobSubmitWizard.utils";
import { SubmitJobEnvironmentMeta } from "./SubmitJobEnvironmentSummary";
import type { SubmitJobReviewFormApi } from "./SubmitJobFormModal";
import type { SubmitJobForm } from "./useSubmitJobForm";

interface JobSubmitWizardProps {
  dataConnectorConfigs: SessionStartDataConnectorConfiguration[];
  hasWritePermission: boolean;
  isSubmitting: boolean;
  launcher: SessionLauncher;
  notice?: ReactNode;
  onCancel: () => void;
  onDataConnectorsChange: (
    configs: SessionStartDataConnectorConfiguration[],
  ) => void;
  onSkipSteps: (stepIds: readonly SharedPrerequisiteStepId[]) => void;
  onSubmit: (
    data: SubmitJobForm,
    configs: SessionStartDataConnectorConfiguration[],
  ) => void;
  project: Project;
  repositories: GetRepositoriesApiResponse[] | undefined;
  review: SubmitJobReviewFormApi;
  reviewContent: ReactNode;
  sessionSecretSlotsWithSecrets: SessionSecretSlotWithSecret[];
  skippedStepIds: readonly SharedPrerequisiteStepId[];
  snapshot: JobSubmitSnapshot;
  submitDisabledReason?: string;
}

export default function JobSubmitWizard({
  dataConnectorConfigs,
  hasWritePermission,
  isSubmitting,
  launcher,
  notice,
  onCancel,
  onDataConnectorsChange,
  onSkipSteps,
  onSubmit,
  project,
  repositories,
  review,
  reviewContent,
  sessionSecretSlotsWithSecrets,
  skippedStepIds,
  snapshot,
  submitDisabledReason,
}: JobSubmitWizardProps) {
  const [storageTesting, setStorageTesting] = useState(false);
  const onStorageTestingChange = useCallback((testing: boolean) => {
    setStorageTesting(testing);
  }, []);

  const skipStep = useCallback(
    (stepId: SharedPrerequisiteStepId) => {
      onSkipSteps([stepId]);
      onDataConnectorsChange(applyLaunchSkips(dataConnectorConfigs, [stepId]));
    },
    [dataConnectorConfigs, onDataConnectorsChange, onSkipSteps],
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
      onSkipSteps(stepIds);
      onSubmit(data, applyLaunchSkips(dataConnectorConfigs, stepIds));
    })();
  }, [
    canSubmitReview,
    dataConnectorConfigs,
    handleSubmit,
    onSkipSteps,
    onSubmit,
    snapshot.steps,
    storageTesting,
  ]);

  return (
    <PrerequisitesWizard
      isOpen
      isSubmitDisabled={!review.canSubmitReview || storageTesting}
      isSubmitting={isSubmitting}
      notice={notice}
      onCancel={onCancel}
      onContinue={(stepId) => {
        if (isSharedPrerequisiteStepId(stepId)) {
          skipStep(stepId);
        }
      }}
      onSubmit={submitJob}
      skipAllLabel="Submit now"
      steps={[
        toReviewStep(review.isReviewValid, reviewContent),
        ...snapshot.steps.map((step) => {
          const skipped = skippedStepIds.includes(step.id);
          return sharedPrerequisiteWizardStep(
            step,
            countResolvedSharedStep(step, {
              dataConnectors: dataConnectorConfigs,
              hasWritePermission,
              repositories,
              sessionSecretSlotsWithSecrets,
              skipped,
            }),
            <SharedPrerequisiteStepContent
              context="job"
              dataConnectorConfigs={dataConnectorConfigs}
              onCredentialsResolved={onDataConnectorsChange}
              onStorageTestingChange={onStorageTestingChange}
              project={project}
              repositoriesReady={skipped}
              sessionSecretSlotsWithSecrets={sessionSecretSlotsWithSecrets}
              step={step}
              userSecretsReady={skipped}
            />,
          );
        }),
      ]}
      submitDisabledReason={
        submitDisabledReason ??
        (storageTesting && review.isReviewValid && !review.isFormLoading
          ? "Wait for the connection test to finish."
          : undefined)
      }
      submitLabel="Submit job"
      submittingLabel="Submitting job"
      submitOutcome="submits the job"
      summaryDetails={<SubmitJobEnvironmentMeta launcher={launcher} />}
      summaryTitle={launcher.name}
      title="Review job and verify prerequisites"
    />
  );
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
