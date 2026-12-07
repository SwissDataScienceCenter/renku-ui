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

import { Loader } from "~/components/Loader";
import useRenkuToast from "~/components/toast/useRenkuToast";
import type { Project } from "~/features/projectsV2/api/projectV2.api";
import type { SessionLauncher } from "../../api/sessionLaunchersV2.api";
import SaveCloudStorageCredentials, {
  type CredentialSaveResult,
} from "../../SaveCloudStorageCredentials";
import type { SessionStartDataConnectorConfiguration } from "../../startSessionOptionsV2.types";
import JobSubmitWizard from "./JobSubmitWizard";
import SubmitJobFormModal, {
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
  const { renkuToastDanger, renkuToastSuccess } = useRenkuToast();
  const hasConfirmedSubmit = useRef(false);
  const submitJobFlow = useSubmitJobFlow({ launcher, project });
  const onSaveCredentialsComplete = (
    configs: SessionStartDataConnectorConfiguration[],
    result: CredentialSaveResult,
  ) => {
    submitJobFlow.onSaveCredentialsComplete(configs);
    if (result.failedIds.length === 0) {
      return;
    }
    const names = configs
      .filter((config) => result.failedIds.includes(config.dataConnector.id))
      .map((config) => config.dataConnector.name);
    renkuToastDanger(
      {
        textHeader: "Could not save credentials",
        textBody: credentialSaveFailureMessage(names),
      },
      { toastId: "submit-job-save-credentials-error" },
    );
  };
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
            onComplete={onSaveCredentialsComplete}
            title={`Submitting job ${launcher.name}`}
          />
        </ModalBody>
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
        launcher={launcher}
        onCancel={toggle}
        onDataConnectorsChange={submitJobFlow.setDataConnectorConfigs}
        onSubmit={submitJobFlow.requestSubmit}
        project={project}
        repositories={submitJobFlow.repositories}
        review={review}
        sessionSecretSlotsWithSecrets={
          submitJobFlow.sessionSecretSlotsWithSecrets ?? []
        }
        snapshot={submitJobFlow.snapshot}
        submitJobFlow={submitJobFlow}
      />
    );
  }

  return (
    <SubmitJobFormModal
      isOpen
      launcher={launcher}
      onSubmit={(data) =>
        submitJobFlow.requestSubmit(
          data,
          submitJobFlow.dataConnectorConfigs ?? [],
        )
      }
      review={review}
      submitJobFlow={submitJobFlow}
      toggle={toggle}
    />
  );
}

function credentialSaveFailureMessage(names: string[]): string {
  if (names.length === 1) {
    return `Credentials for ${names[0]} could not be saved.`;
  }
  return "Credentials could not be saved.";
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
