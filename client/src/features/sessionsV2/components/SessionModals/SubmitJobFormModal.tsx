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

import cx from "classnames";
import { useEffect, useMemo } from "react";
import { Send } from "react-bootstrap-icons";
import {
  Controller,
  useForm,
  type Control,
  type FieldErrors,
  type UseFormHandleSubmit,
  type UseFormSetValue,
} from "react-hook-form";
import {
  Button,
  Form,
  FormText,
  Input,
  Label,
  Modal,
  ModalBody,
  ModalFooter,
  ModalHeader,
} from "reactstrap";

import { WarnAlert } from "~/components/Alert";
import RtkOrDataServicesError, {
  isRtkQueryError,
} from "~/components/errors/RtkOrDataServicesError";
import { Loader } from "~/components/Loader";
import {
  useGetResourcePoolsQuery,
  type ResourcePoolWithIdFiltered,
} from "../../api/computeResources.api";
import type { SessionLauncher } from "../../api/sessionLaunchersV2.api";
import { useGetSessionsQuery } from "../../api/sessionsV2.api";
import { CredentialSaveFailure } from "../../SaveCloudStorageCredentials";
import {
  ENVIRONMENT_VALUES_DESCRIPTION,
  SUBMISSION_ID_VALIDATION_MESSAGE,
} from "../../session.constants";
import {
  generateSubmissionId,
  isSubmissionIdTaken,
  validateSubmissionId,
} from "../../session.utils";
import useLauncherEnvironmentReadiness from "../../useLauncherEnvironmentReadiness.hook";
import { JsonField } from "../SessionForm/AdvancedSettingsFields";
import SubmitJobEnvironmentSummary, {
  SubmitJobEnvironmentWarnings,
} from "./SubmitJobEnvironmentSummary";
import SubmitJobResourceClassField from "./SubmitJobResourceClassField";
import type { SubmitJobFlow } from "./useSubmitJobFlow";
import {
  getSubmitJobDefaultValues,
  isSubmitJobReviewValid,
  resolveDefaultResourceClass,
  type SubmitJobForm,
} from "./useSubmitJobForm";

interface UseSubmitJobReviewFormArgs {
  isLauncherResourcesError: boolean;
  isPermissionsError: boolean;
  isSubmitting: boolean;
  launcher: SessionLauncher;
}

export interface SubmitJobReviewFormApi {
  areFormInputsDisabled: boolean;
  canSubmitReview: boolean;
  control: Control<SubmitJobForm>;
  displayLaunchSession: boolean;
  errors: FieldErrors<SubmitJobForm>;
  handleSubmit: UseFormHandleSubmit<SubmitJobForm>;
  isCodeEnvironment: boolean;
  isCustomImageEnvironment: boolean;
  isErrorResourcePools: boolean;
  isFormLoading: boolean;
  isLauncherResourcesError: boolean;
  isLoadingResourcePools: boolean;
  isPermissionsError: boolean;
  isReviewValid: boolean;
  launcherSessions: ReturnType<typeof useGetSessionsQuery>["data"];
  resourcePools: ResourcePoolWithIdFiltered[] | undefined;
  setValue: UseFormSetValue<SubmitJobForm>;
}

export function useSubmitJobReviewForm({
  isLauncherResourcesError,
  isPermissionsError,
  isSubmitting,
  launcher,
}: UseSubmitJobReviewFormArgs): SubmitJobReviewFormApi {
  const projectId = launcher.project_id;
  const {
    containerImage,
    displayLaunchSession,
    isCodeEnvironment,
    isCustomImageEnvironment,
    isLoadingBuilds,
    isLoadingContainerImage,
    lastBuild,
  } = useLauncherEnvironmentReadiness({ launcher });
  const {
    data: resourcePools,
    isLoading: isLoadingResourcePools,
    isError: isErrorResourcePools,
  } = useGetResourcePoolsQuery({});
  const { data: sessions, isLoading: isLoadingSessions } = useGetSessionsQuery(
    {},
  );
  const defaultValues = useMemo(
    () => getSubmitJobDefaultValues(launcher),
    [launcher],
  );
  const {
    control,
    formState: { errors },
    handleSubmit,
    reset,
    setValue,
    watch,
  } = useForm<SubmitJobForm>({
    defaultValues,
    mode: "onChange",
  });
  // eslint-disable-next-line react-hooks/incompatible-library
  const submissionId = watch("submissionId");
  const command = watch("command");
  const args = watch("args");
  const resourceClass = watch("resourceClass");

  useEffect(() => {
    reset({
      ...defaultValues,
      submissionId: generateSubmissionId(),
    });
  }, [defaultValues, reset]);

  useEffect(() => {
    if (resourceClass) {
      return;
    }
    const defaultResourceClass = resolveDefaultResourceClass({
      launcher,
      resourcePools,
    });
    if (!defaultResourceClass) {
      return;
    }
    setValue("resourceClass", defaultResourceClass, { shouldValidate: true });
    const launcherDiskStorage = launcher.disk_storage
      ? Math.min(launcher.disk_storage, defaultResourceClass.max_storage)
      : undefined;
    setValue(
      "diskStorage",
      launcherDiskStorage ?? defaultResourceClass.default_storage ?? undefined,
      { shouldValidate: true },
    );
  }, [launcher, resourceClass, resourcePools, setValue]);

  const launcherSessions = useMemo(
    () =>
      sessions?.filter(
        (session) =>
          session.launcher_id === launcher.id &&
          session.project_id === projectId,
      ) ?? [],
    [launcher.id, projectId, sessions],
  );
  const isFormLoading =
    (isLoadingResourcePools && resourcePools == null) ||
    (isLoadingSessions && sessions == null) ||
    (isCodeEnvironment && isLoadingBuilds && lastBuild == null) ||
    (isCustomImageEnvironment &&
      isLoadingContainerImage &&
      containerImage == null);
  const isReviewValid =
    !isFormLoading &&
    isSubmitJobReviewValid({
      args,
      argsRequired: !isCustomImageEnvironment && !isCodeEnvironment,
      command,
      commandRequired: isCodeEnvironment,
      launcherId: launcher.id,
      projectId,
      resourceClass,
      sessions: launcherSessions,
      submissionId,
    });
  const canSubmitReview =
    isReviewValid &&
    displayLaunchSession &&
    !isPermissionsError &&
    !isLauncherResourcesError &&
    !isSubmitting;

  return {
    areFormInputsDisabled: isSubmitting,
    canSubmitReview,
    control,
    displayLaunchSession,
    errors,
    handleSubmit,
    isCodeEnvironment,
    isCustomImageEnvironment,
    isErrorResourcePools,
    isFormLoading,
    isLauncherResourcesError,
    isLoadingResourcePools,
    isPermissionsError,
    isReviewValid,
    launcherSessions,
    resourcePools,
    setValue,
  };
}

interface SubmitJobReviewFieldsProps {
  autoFocusSubmissionId?: boolean;
  launcher: SessionLauncher;
  review: SubmitJobReviewFormApi;
  showSubmitError?: boolean;
  showWarnings?: boolean;
  submitJobFlow: SubmitJobFlow;
}

export function reviewSubmitDisabledReason(
  review: SubmitJobReviewFormApi,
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
  return undefined;
}

export function submitJobErrorNotice(submitJobFlow: SubmitJobFlow) {
  if (!hasSubmitJobError(submitJobFlow)) {
    return null;
  }
  return <SubmitJobSubmitError submitJobFlow={submitJobFlow} />;
}

function hasSubmitJobError(submitJobFlow: SubmitJobFlow) {
  return (
    submitJobFlow.buildRequestError != null ||
    submitJobFlow.credentialSaveError != null ||
    submitJobFlow.postSessionResult.error != null
  );
}

function SubmitJobSubmitError({
  submitJobFlow,
}: {
  submitJobFlow: SubmitJobFlow;
}) {
  return (
    <div
      className={cx("d-flex", "flex-column", "gap-3")}
      data-cy="submit-job-error"
    >
      {submitJobFlow.credentialSaveError != null && (
        <CredentialSaveFailure error={submitJobFlow.credentialSaveError} />
      )}
      {submitJobFlow.buildRequestError != null && (
        <WarnAlert className="mb-0" dismissible={false}>
          <p className="mb-0">{submitJobFlow.buildRequestError}</p>
        </WarnAlert>
      )}
      {submitJobFlow.postSessionResult.error != null && (
        <RtkOrDataServicesError
          dismissible={false}
          error={submitJobFlow.postSessionResult.error}
        />
      )}
    </div>
  );
}

export function SubmitJobReviewFields({
  autoFocusSubmissionId = false,
  launcher,
  review,
  showSubmitError = true,
  showWarnings = false,
  submitJobFlow,
}: SubmitJobReviewFieldsProps) {
  const {
    areFormInputsDisabled,
    control,
    errors,
    isCodeEnvironment,
    isCustomImageEnvironment,
    isErrorResourcePools,
    isFormLoading,
    isLauncherResourcesError,
    isLoadingResourcePools,
    isPermissionsError,
    launcherSessions,
    resourcePools,
    setValue,
  } = review;
  const projectId = launcher.project_id;
  const sessions = launcherSessions ?? [];

  if (isPermissionsError) {
    if (isRtkQueryError(submitJobFlow.permissionsError)) {
      return (
        <RtkOrDataServicesError
          dismissible={false}
          error={submitJobFlow.permissionsError}
        />
      );
    }
    return (
      <WarnAlert dismissible={false}>
        <p className="mb-0">
          Unable to load project permissions. Please try again later.
        </p>
      </WarnAlert>
    );
  }

  return (
    <div className={cx("d-flex", "flex-column", "gap-3")}>
      {showWarnings && <SubmitJobEnvironmentWarnings launcher={launcher} />}
      {showSubmitError && submitJobErrorNotice(submitJobFlow)}
      {isLauncherResourcesError &&
        submitJobFlow.launcherResourcesError != null && (
          <RtkOrDataServicesError
            dismissible={false}
            error={submitJobFlow.launcherResourcesError}
          />
        )}
      {isFormLoading ? (
        <Loader inline size={16} />
      ) : (
        <>
          <div>
            <Label className="form-label" for="submitJobSubmissionId">
              Submission ID
            </Label>
            <Controller
              control={control}
              name="submissionId"
              rules={{
                required: SUBMISSION_ID_VALIDATION_MESSAGE.required,
                validate: {
                  format: (value) => validateSubmissionId(value),
                  unique: (value) => {
                    const formatResult = validateSubmissionId(value);
                    if (formatResult !== true) {
                      return formatResult;
                    }
                    if (
                      isSubmissionIdTaken({
                        sessions,
                        launcherId: launcher.id,
                        projectId,
                        submissionId: value,
                      })
                    ) {
                      return SUBMISSION_ID_VALIDATION_MESSAGE.taken;
                    }
                    return true;
                  },
                },
              }}
              render={({ field, fieldState: { error } }) => (
                <>
                  <Input
                    {...field}
                    autoFocus={autoFocusSubmissionId}
                    className={cx(error && "is-invalid")}
                    data-cy="submit-job-submission-id-input"
                    id="submitJobSubmissionId"
                    type="text"
                    disabled={areFormInputsDisabled}
                  />
                  <div className="invalid-feedback">{error?.message}</div>
                </>
              )}
            />
            <FormText>{SUBMISSION_ID_VALIDATION_MESSAGE.helpText}</FormText>
          </div>
          <div>
            <JsonField<SubmitJobForm>
              control={control}
              name="command"
              label={isCustomImageEnvironment ? "Command CMD" : "Job command"}
              helpText={
                isCodeEnvironment
                  ? 'Enter the command that will run as a job (JSON array format) e.g. ["python","my_repo/main.py"]'
                  : 'Enter a valid JSON array format e.g. ["python","my_repo/main.py"]'
              }
              info={ENVIRONMENT_VALUES_DESCRIPTION.command}
              errors={errors}
              isOptional={!isCodeEnvironment}
              dataCy="submit-job-command-input"
              disabled={areFormInputsDisabled}
            />
          </div>
          <div>
            <JsonField<SubmitJobForm>
              control={control}
              name="args"
              label={
                isCustomImageEnvironment ? "Command Arguments CMD" : "Job args"
              }
              helpText='Please enter a valid JSON array format e.g. ["--arg1", "--arg2"]'
              info={ENVIRONMENT_VALUES_DESCRIPTION.args}
              errors={errors}
              isOptional={isCustomImageEnvironment || isCodeEnvironment}
              dataCy="submit-job-args-input"
              disabled={areFormInputsDisabled}
            />
          </div>
          <SubmitJobResourceClassField
            control={control}
            isErrorResourcePools={isErrorResourcePools}
            isLoadingResourcePools={isLoadingResourcePools}
            areFormInputsDisabled={areFormInputsDisabled}
            resourcePools={resourcePools}
            setValue={setValue}
          />
        </>
      )}
    </div>
  );
}

export interface SubmitJobFormModalProps {
  isOpen: boolean;
  launcher: SessionLauncher;
  onSubmit: (data: SubmitJobForm) => void;
  review: SubmitJobReviewFormApi;
  submitJobFlow: SubmitJobFlow;
  toggle: () => void;
}

export default function SubmitJobFormModal({
  isOpen,
  launcher,
  onSubmit,
  review,
  submitJobFlow,
  toggle,
}: SubmitJobFormModalProps) {
  return (
    <Modal
      backdrop="static"
      centered
      data-cy="submit-job-modal"
      isOpen={isOpen}
      size="lg"
      toggle={toggle}
    >
      <ModalHeader tag="h2" toggle={toggle}>
        <Send className={cx("bi", "me-1")} /> Review and submit job
      </ModalHeader>
      <ModalBody>
        <Form
          noValidate
          onSubmit={review.handleSubmit((data) => {
            if (!review.canSubmitReview || data.resourceClass == null) {
              return;
            }
            onSubmit(data);
          })}
        >
          <div className={cx("d-flex", "flex-column", "gap-3")}>
            <SubmitJobEnvironmentSummary launcher={launcher} />
            <SubmitJobReviewFields
              autoFocusSubmissionId
              launcher={launcher}
              review={review}
              submitJobFlow={submitJobFlow}
            />
          </div>
        </Form>
      </ModalBody>
      <ModalFooter>
        <Button color="outline-primary" onClick={toggle}>
          Cancel
        </Button>
        <Button
          color="primary"
          data-cy="submit-job-confirm-button"
          disabled={!review.canSubmitReview || submitJobFlow.isSubmitting}
          onClick={review.handleSubmit((data) => {
            if (!review.canSubmitReview || data.resourceClass == null) {
              return;
            }
            onSubmit(data);
          })}
          type="button"
        >
          {submitJobFlow.isSubmitting ? (
            <Loader className="me-1" inline size={16} />
          ) : (
            <Send className={cx("bi", "me-1")} />
          )}
          {submitJobFlow.isSubmitting ? "Submitting job" : "Submit job"}
        </Button>
      </ModalFooter>
    </Modal>
  );
}
