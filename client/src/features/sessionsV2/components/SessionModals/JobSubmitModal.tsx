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

import { useEffect, useRef } from "react";
import { Button, Modal, ModalBody, ModalFooter, ModalHeader } from "reactstrap";

import RtkOrDataServicesError from "~/components/errors/RtkOrDataServicesError";
import { Loader } from "~/components/Loader";
import useRenkuToast from "~/components/toast/useRenkuToast";
import type { Project } from "~/features/projectsV2/api/projectV2.api";
import type { SessionLauncher } from "../../api/sessionLaunchersV2.api";
import SaveCloudStorageCredentials from "../../SaveCloudStorageCredentials";
import JobSubmitWizard from "./JobSubmitWizard";
import SubmitJobFormModal, {
  reviewSubmitDisabledReason,
  submitJobErrorNotice,
  SubmitJobReviewFields,
  useSubmitJobReviewForm,
} from "./SubmitJobFormModal";
import useSubmitJobFlow from "./useSubmitJobFlow";

export type { SubmitJobForm } from "./useSubmitJobForm";

interface JobSubmitModalProps {
  isOpen: boolean;
  launcher: SessionLauncher;
  project: Project;
  toggle: () => void;
}

function JobSubmitModalOpen({
  launcher,
  project,
  toggle,
}: Omit<JobSubmitModalProps, "isOpen">) {
  const { renkuToastSuccess } = useRenkuToast();
  const hasConfirmedSubmit = useRef(false);
  const submitJobFlow = useSubmitJobFlow({ launcher, project });
  const review = useSubmitJobReviewForm({
    isLauncherResourcesError: submitJobFlow.isLauncherResourcesError,
    isPermissionsError: submitJobFlow.isPermissionsError,
    isSubmitting: submitJobFlow.isSubmitting,
    launcher,
  });

  useEffect(() => {
    if (
      !submitJobFlow.postSessionResult.isSuccess ||
      hasConfirmedSubmit.current
    ) {
      return;
    }
    hasConfirmedSubmit.current = true;
    const jobId =
      submitJobFlow.postSessionResult.data?.submission_id ??
      submitJobFlow.submissionId;
    renkuToastSuccess(
      {
        textHeader: "Job submitted",
        textBody: jobId
          ? `Job ${jobId} was submitted from launcher ${launcher.name}.`
          : `The job was submitted from launcher ${launcher.name}.`,
      },
      { toastId: "submit-job-success" },
    );
    toggle();
  }, [
    launcher.name,
    renkuToastSuccess,
    submitJobFlow.postSessionResult.data?.submission_id,
    submitJobFlow.postSessionResult.isSuccess,
    submitJobFlow.submissionId,
    toggle,
  ]);

  if (submitJobFlow.postSessionResult.isSuccess) {
    return null;
  }

  if (submitJobFlow.showSaveCredentials && submitJobFlow.dataConnectorConfigs) {
    return (
      <Modal
        backdrop="static"
        centered
        data-cy="submit-job-save-credentials"
        isOpen
      >
        <ModalBody>
          <SaveCloudStorageCredentials
            dataConnectors={submitJobFlow.dataConnectorConfigs}
            onComplete={submitJobFlow.onSaveCredentialsComplete}
            title={`Submitting job ${launcher.name}`}
          />
        </ModalBody>
      </Modal>
    );
  }

  if (submitJobFlow.repositoriesError != null) {
    return (
      <Modal
        backdrop="static"
        centered
        data-cy="submit-job-modal"
        isOpen
        toggle={toggle}
      >
        <ModalHeader tag="h2" toggle={toggle}>
          Review and submit job
        </ModalHeader>
        <ModalBody data-cy="submit-job-repositories-error">
          <p>
            An error occurred while checking the project repositories. You can
            try to reload the page.
          </p>
          <RtkOrDataServicesError
            dismissible={false}
            error={submitJobFlow.repositoriesError}
          />
        </ModalBody>
        <ModalFooter>
          <Button color="outline-primary" onClick={toggle}>
            Cancel
          </Button>
        </ModalFooter>
      </Modal>
    );
  }

  if (submitJobFlow.isCheckingLaunchPrerequisites) {
    return (
      <Modal
        backdrop="static"
        centered
        data-cy="submit-job-modal"
        isOpen
        toggle={toggle}
      >
        <ModalHeader tag="h2" toggle={toggle}>
          Review and submit job
        </ModalHeader>
        <ModalBody>
          <p className="mb-0">
            <Loader inline size={16} className="me-1" />
            Checking prerequisites...
          </p>
        </ModalBody>
        <ModalFooter>
          <Button color="outline-primary" onClick={toggle}>
            Cancel
          </Button>
          <Button
            color="primary"
            data-cy="submit-job-confirm-button"
            disabled
            type="button"
          >
            Submit job
          </Button>
        </ModalFooter>
      </Modal>
    );
  }

  if (
    submitJobFlow.snapshot != null &&
    submitJobFlow.snapshot.steps.length > 0 &&
    submitJobFlow.dataConnectorConfigs != null
  ) {
    return (
      <JobSubmitWizard
        dataConnectorConfigs={submitJobFlow.dataConnectorConfigs}
        hasWritePermission={submitJobFlow.hasWritePermission}
        isSubmitting={submitJobFlow.isSubmitting}
        launcher={launcher}
        notice={submitJobErrorNotice(submitJobFlow.submitErrors)}
        onCancel={toggle}
        onDataConnectorsChange={submitJobFlow.setDataConnectorConfigs}
        onSkipSteps={submitJobFlow.skipPrerequisiteSteps}
        onSubmit={submitJobFlow.requestSubmit}
        project={project}
        repositories={submitJobFlow.repositories}
        review={review}
        reviewContent={
          <SubmitJobReviewFields
            launcher={launcher}
            launcherResourcesError={submitJobFlow.launcherResourcesError}
            permissionsError={submitJobFlow.permissionsError}
            review={review}
            showWarnings
          />
        }
        sessionSecretSlotsWithSecrets={
          submitJobFlow.sessionSecretSlotsWithSecrets ?? []
        }
        skippedStepIds={submitJobFlow.skippedStepIds}
        snapshot={submitJobFlow.snapshot}
        submitDisabledReason={reviewSubmitDisabledReason(review)}
      />
    );
  }

  return (
    <SubmitJobFormModal
      isOpen
      isSubmitting={submitJobFlow.isSubmitting}
      launcher={launcher}
      launcherResourcesError={submitJobFlow.launcherResourcesError}
      onSubmit={(data) =>
        submitJobFlow.requestSubmit(
          data,
          submitJobFlow.dataConnectorConfigs ?? [],
        )
      }
      permissionsError={submitJobFlow.permissionsError}
      review={review}
      submitErrors={submitJobFlow.submitErrors}
      toggle={toggle}
    />
  );
}

export default function JobSubmitModal({
  isOpen,
  launcher,
  project,
  toggle,
}: JobSubmitModalProps) {
  if (!isOpen) {
    return null;
  }

  return (
    <JobSubmitModalOpen launcher={launcher} project={project} toggle={toggle} />
  );
}
