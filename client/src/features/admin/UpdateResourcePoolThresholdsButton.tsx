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
 * limitations under the License.
 */

import cx from "classnames";
import { useCallback, useEffect, useState } from "react";
import { CheckLg, XLg } from "react-bootstrap-icons";
import { Controller, useForm } from "react-hook-form";
import {
  Button,
  Form,
  Input,
  Label,
  Modal,
  ModalBody,
  ModalFooter,
  ModalHeader,
} from "reactstrap";

import RtkOrDataServicesError from "~/components/errors/RtkOrDataServicesError";
import { Loader } from "~/components/Loader";
import {
  usePatchResourcePoolsByResourcePoolIdMutation,
  type ResourcePoolWithId,
} from "../sessionsV2/api/computeResources.api";
import type { UpdateResourcePoolThresholdsForm } from "./adminComputeResources.types";
import {
  isThresholdEmpty,
  thresholdMinutesToSeconds,
  validatePauseWarningMinutes,
} from "./adminComputeResources.utils";

interface UpdateResourcePoolThresholdsButtonProps {
  resourcePool: ResourcePoolWithId;
}

export default function UpdateResourcePoolThresholdsButton({
  resourcePool,
}: UpdateResourcePoolThresholdsButtonProps) {
  const [isOpen, setIsOpen] = useState(false);
  const toggle = useCallback(() => {
    setIsOpen((open) => !open);
  }, []);

  // ? The key forces the component to re-render when the resource pool changes.
  const localKey =
    resourcePool.id.toString() +
    resourcePool.hibernation_threshold +
    resourcePool.idle_threshold +
    resourcePool.hibernation_warning_period;

  return (
    <div key={localKey}>
      <Button color="outline-primary" onClick={toggle} size="sm">
        Update
      </Button>
      <UpdateResourcePoolThresholdsModal
        isOpen={isOpen}
        resourcePool={resourcePool}
        toggle={toggle}
      />
    </div>
  );
}

interface UpdateResourcePoolThresholdsModalProps {
  isOpen: boolean;
  resourcePool: ResourcePoolWithId;
  toggle: () => void;
}

function UpdateResourcePoolThresholdsModal({
  isOpen,
  resourcePool,
  toggle,
}: UpdateResourcePoolThresholdsModalProps) {
  const { id, name } = resourcePool;

  // Form state
  const { control, handleSubmit, reset } =
    useForm<UpdateResourcePoolThresholdsForm>({
      defaultValues: {
        idleThresholdMinutes: resourcePool.idle_threshold
          ? resourcePool.idle_threshold / 60
          : undefined,
        pauseWarningMinutes: resourcePool.hibernation_warning_period
          ? resourcePool.hibernation_warning_period / 60
          : undefined,
        hibernationThresholdMinutes: resourcePool.hibernation_threshold
          ? resourcePool.hibernation_threshold / 60
          : undefined,
      },
    });

  // Handle invoking API to update resource pools
  const [updateResourcePool, result] =
    usePatchResourcePoolsByResourcePoolIdMutation();
  const onSubmit = useCallback(
    (data: UpdateResourcePoolThresholdsForm) => {
      updateResourcePool({
        resourcePoolId: id,
        // ? Sending 0 removes the current value
        resourcePoolPatch: {
          idle_threshold:
            thresholdMinutesToSeconds(data.idleThresholdMinutes) ?? 0,
          hibernation_warning_period:
            thresholdMinutesToSeconds(data.pauseWarningMinutes) ?? 0,
          hibernation_threshold:
            thresholdMinutesToSeconds(data.hibernationThresholdMinutes) ?? 0,
        },
      });
    },
    [id, updateResourcePool],
  );

  // Reset form and close modal on successful submissions
  useEffect(() => {
    if (!result.isSuccess) {
      return;
    }
    toggle();
  }, [result.isSuccess, toggle]);

  useEffect(() => {
    if (!isOpen) {
      reset();
      result.reset();
    }
  }, [isOpen, reset, result]);

  return (
    <Modal
      backdrop="static"
      centered
      fullscreen="lg"
      isOpen={isOpen}
      size="lg"
      toggle={toggle}
    >
      <ModalHeader tag="h2" toggle={toggle}>
        Update {name}&apos;s thresholds
      </ModalHeader>
      <ModalBody>
        <p>
          Please note that changes only affect new sessions, not already running
          ones.
        </p>
        <Form noValidate onSubmit={handleSubmit(onSubmit)}>
          {result.error && <RtkOrDataServicesError error={result.error} />}

          <div className="mb-3">
            <Label className="form-label" for="updateResourcePoolIdleThreshold">
              Idle time before pausing (minutes, 0 means never)
            </Label>
            <Controller
              control={control}
              name="idleThresholdMinutes"
              render={({ field, fieldState: { error } }) => (
                <>
                  <Input
                    className={cx(
                      "form-control",
                      (error || isThresholdEmpty(field.value)) && "is-invalid",
                    )}
                    id="updateResourcePoolIdleThreshold"
                    min="0"
                    placeholder="idle threshold"
                    step="1"
                    type="number"
                    {...field}
                    value={field.value ?? ""}
                  />
                  <div
                    className="invalid-feedback"
                    data-cy="updateResourcePoolIdleThreshold-feedback"
                  >
                    {error
                      ? error.message ||
                        "Please enter a positive number or leave blank."
                      : "If you leave this empty, the session will never automatically pause."}
                  </div>
                </>
              )}
              rules={{ min: 0 }}
            />
          </div>

          <div className="mb-3">
            <Label
              className="form-label"
              for="updateResourcePoolHibernationThreshold"
            >
              Paused time before stopping (minutes, 0 means never)
            </Label>
            <Controller
              control={control}
              name="hibernationThresholdMinutes"
              render={({ field, fieldState: { error } }) => (
                <>
                  <Input
                    className={cx(
                      "form-control",
                      (error || isThresholdEmpty(field.value)) && "is-invalid",
                    )}
                    id="updateResourcePoolHibernationThreshold"
                    min="0"
                    placeholder="hibernation threshold"
                    step="1"
                    type="number"
                    {...field}
                    value={field.value ?? ""}
                  />
                  <div
                    className="invalid-feedback"
                    data-cy="updateResourcePoolHibernationThreshold-feedback"
                  >
                    {error
                      ? error.message ||
                        "Please enter a positive number or leave blank."
                      : "If you leave this empty, the session will never automatically hibernate."}
                  </div>
                </>
              )}
              rules={{ min: 0 }}
            />
          </div>

          <div className="mb-3">
            <Label
              className="form-label"
              for="updateResourcePoolPauseWarningMinutes"
            >
              How long in advance users are warned about pausing (minutes, 0
              means never)
            </Label>
            <Controller
              control={control}
              name="pauseWarningMinutes"
              render={({ field, fieldState: { error } }) => (
                <>
                  <Input
                    className={cx(
                      "form-control",
                      (error || isThresholdEmpty(field.value)) && "is-invalid",
                    )}
                    id="updateResourcePoolPauseWarningMinutes"
                    min="0"
                    placeholder="pause warning"
                    step="1"
                    type="number"
                    {...field}
                    value={field.value ?? ""}
                  />
                  <div
                    className="invalid-feedback"
                    data-cy="updateResourcePoolPauseWarningMinutes-feedback"
                  >
                    {error
                      ? error.message ||
                        "Please enter a positive number or leave blank."
                      : "If you leave this empty, users will never receive warnings before pausing."}
                  </div>
                </>
              )}
              rules={{ min: 0, validate: validatePauseWarningMinutes }}
            />
          </div>
        </Form>
      </ModalBody>
      <ModalFooter>
        <Button color="outline-primary" onClick={toggle}>
          <XLg className={cx("bi", "me-1")} />
          Close
        </Button>
        <Button
          color="primary"
          disabled={result.isLoading}
          onClick={handleSubmit(onSubmit)}
          type="submit"
        >
          {result.isLoading ? (
            <Loader className="me-1" inline size={16} />
          ) : (
            <CheckLg className={cx("bi", "me-1")} />
          )}
          Update Resource Pool
        </Button>
      </ModalFooter>
    </Modal>
  );
}
