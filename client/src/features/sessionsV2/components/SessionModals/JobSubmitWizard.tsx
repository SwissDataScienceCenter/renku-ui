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
  type SharedPrerequisiteStepId,
} from "../../sessionLaunchWizard.utils";
import SharedPrerequisiteStepContent, {
  sharedPrerequisiteWizardStep,
} from "../../SharedPrerequisiteStep";
import type { SessionStartDataConnectorConfiguration } from "../../startSessionOptionsV2.types";
import type { JobSubmitSnapshot } from "./jobSubmitWizard.utils";
import { SubmitJobEnvironmentMeta } from "./SubmitJobEnvironmentSummary";
import {
  submitJobErrorNotice,
  SubmitJobReviewFields,
  type SubmitJobReviewFormApi,
} from "./SubmitJobFormModal";
import type { SubmitJobFlow } from "./useSubmitJobFlow";
import type { SubmitJobForm } from "./useSubmitJobForm";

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
  const [skippedStepIds, setSkippedStepIds] = useState<
    SharedPrerequisiteStepId[]
  >([]);
  const [storageTesting, setStorageTesting] = useState(false);
  const onStorageTestingChange = useCallback((testing: boolean) => {
    setStorageTesting(testing);
  }, []);

  const skipStep = useCallback(
    (stepId: SharedPrerequisiteStepId) => {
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
      setSkippedStepIds((current) => {
        const next = new Set(current);
        for (const stepId of stepIds) {
          next.add(stepId);
        }
        return [...next];
      });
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

  return (
    <PrerequisitesWizard
      isOpen
      isSubmitDisabled={!review.canSubmitReview || storageTesting}
      isSubmitting={submitJobFlow.isSubmitting}
      notice={submitJobErrorNotice(submitJobFlow)}
      onCancel={onCancel}
      onContinue={(stepId) => {
        if (stepId !== "review") {
          skipStep(stepId as SharedPrerequisiteStepId);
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
            showSubmitError={false}
            showWarnings
            submitJobFlow={submitJobFlow}
          />,
        ),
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
              dataConnectorConfigs={dataConnectorConfigs}
              onCredentialsResolved={onDataConnectorsChange}
              onStorageTestingChange={onStorageTestingChange}
              project={project}
              repositoriesReady={skipped}
              repositoryWarningIntro="your attention before submitting the job"
              secretRequirement="a value before submitting the job"
              sessionSecretSlotsWithSecrets={sessionSecretSlotsWithSecrets}
              step={step}
              storageContext="job"
              userSecretsReady={skipped}
            />,
          );
        }),
      ]}
      submitDisabledReason={reviewSubmitReason(review, storageTesting)}
      submitLabel="Submit job"
      submittingLabel="Submitting job"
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
