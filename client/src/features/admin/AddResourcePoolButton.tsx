/*!
 * Copyright 2023 - Swiss Data Science Center (SDSC)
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
import { useCallback, useEffect, useMemo, useState } from "react";
import { PlusLg, XLg } from "react-bootstrap-icons";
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
  useGetResourcePoolsQuery,
  usePostResourcePoolsMutation,
  type RemoteConfiguration,
} from "../sessionsV2/api/computeResources.api";
import {
  SUGGESTED_HIBERNATION_THRESHOLD_MINUTES,
  SUGGESTED_IDLE_THRESHOLD_MINUTES,
  SUGGESTED_PAUSE_WARNING_MINUTES,
} from "./adminComputeResources.constants";
import type { ResourcePoolForm } from "./adminComputeResources.types";
import {
  isThresholdEmpty,
  poolRequiresIntegerCpu,
  thresholdMinutesToSeconds,
  validatePauseWarningMinutes,
} from "./adminComputeResources.utils";
import ResourcePoolClusterIdInput from "./forms/ResourcePoolClusterIdInput";
import ResourcePoolRemoteSection from "./forms/ResourcePoolRemoteSection";

export default function AddResourcePoolButton() {
  const [isOpen, setIsOpen] = useState(false);
  const toggle = useCallback(() => {
    setIsOpen((open) => !open);
  }, []);

  return (
    <>
      <Button color="outline-primary" onClick={toggle}>
        <PlusLg className={cx("bi", "me-1")} />
        Add resource pool
      </Button>
      <AddResourcePoolModal isOpen={isOpen} toggle={toggle} />
    </>
  );
}

interface AddResourcePoolModalProps {
  isOpen: boolean;
  toggle: () => void;
}
function AddResourcePoolModal({ isOpen, toggle }: AddResourcePoolModalProps) {
  // Fetch existing resource pools and default values
  const { data: resourcePools } = useGetResourcePoolsQuery({});
  const defaultSessionClass = useMemo(
    () =>
      resourcePools
        ?.filter((pool) => pool.default)
        .flatMap(({ classes }) => classes)
        .find((c) => c.default),
    [resourcePools],
  );
  const defaultQuota = useMemo(
    () =>
      defaultSessionClass
        ? {
            cpu: 2 * defaultSessionClass.cpu,
            memory: 2 * defaultSessionClass.memory,
            gpu: 2 * defaultSessionClass.gpu,
          }
        : { cpu: 1, memory: 1, gpu: 0 },
    [defaultSessionClass],
  );

  // Form state
  const {
    control,
    formState: { errors },
    handleSubmit,
    reset,
  } = useForm<ResourcePoolForm>({
    defaultValues: {
      name: "",
      public: false,
      quota: {
        cpu: defaultQuota.cpu,
        memory: defaultQuota.memory,
        gpu: defaultQuota.gpu,
      },
      idleThresholdMinutes: SUGGESTED_IDLE_THRESHOLD_MINUTES,
      pauseWarningMinutes: SUGGESTED_PAUSE_WARNING_MINUTES,
      hibernationThresholdMinutes: SUGGESTED_HIBERNATION_THRESHOLD_MINUTES,
      clusterId: "",
      remote: {
        enabled: false,
        kind: null,
        firecrestConfiguration: {
          providerId: "",
          apiUrl: "",
          systemName: "",
          partition: "",
        },
        runaiConfiguration: {
          baseUrl: "",
        },
      },
    },
  });

  // Handle invoking API to add resource pools
  const [addResourcePool, result] = usePostResourcePoolsMutation();
  const onSubmit = useCallback(
    (data: ResourcePoolForm) => {
      const requiresIntegerCpu = poolRequiresIntegerCpu({
        kind: data.remote.enabled ? data.remote.kind : null,
      });
      const populatedClass = defaultSessionClass
        ? {
            name: defaultSessionClass.name,
            cpu: requiresIntegerCpu
              ? Math.ceil(defaultSessionClass.cpu)
              : defaultSessionClass.cpu,
            memory: defaultSessionClass.memory,
            gpu: defaultSessionClass.gpu,
            max_storage: defaultSessionClass.max_storage,
            default_storage: defaultSessionClass.default_storage,
            default: true,
          }
        : null;
      const clusterId = data.clusterId?.trim()
        ? data.clusterId.trim()
        : undefined;
      const remote: RemoteConfiguration | undefined = !data.remote.enabled
        ? undefined
        : data.remote.kind == "firecrest"
          ? {
              kind: "firecrest",
              provider_id: data.remote.firecrestConfiguration.providerId?.trim()
                ? data.remote.firecrestConfiguration.providerId.trim()
                : undefined,
              api_url: data.remote.firecrestConfiguration.apiUrl.trim(),
              system_name: data.remote.firecrestConfiguration.systemName.trim(),
              partition: data.remote.firecrestConfiguration.partition?.trim()
                ? data.remote.firecrestConfiguration.partition.trim()
                : undefined,
            }
          : data.remote.kind == "runai"
            ? {
                kind: "runai",
                base_url: data.remote.runaiConfiguration.baseUrl.trim(),
              }
            : undefined;
      addResourcePool({
        resourcePool: {
          classes: populatedClass ? [populatedClass] : [],
          default: false,
          hibernation_threshold: thresholdMinutesToSeconds(
            data.hibernationThresholdMinutes,
          ),
          idle_threshold: thresholdMinutesToSeconds(data.idleThresholdMinutes),
          hibernation_warning_period: thresholdMinutesToSeconds(
            data.pauseWarningMinutes,
          ),
          name: data.name,
          public: data.public,
          quota: data.quota,
          cluster_id: clusterId,
          remote: remote,
        },
      });
    },
    [addResourcePool, defaultSessionClass],
  );

  useEffect(() => {
    reset({
      name: "",
      public: false,
      quota: {
        cpu: defaultQuota.cpu,
        memory: defaultQuota.memory,
        gpu: defaultQuota.gpu,
      },
      idleThresholdMinutes: SUGGESTED_IDLE_THRESHOLD_MINUTES,
      pauseWarningMinutes: SUGGESTED_PAUSE_WARNING_MINUTES,
      hibernationThresholdMinutes: SUGGESTED_HIBERNATION_THRESHOLD_MINUTES,
      clusterId: "",
      remote: {
        enabled: false,
        kind: "firecrest",
        firecrestConfiguration: {
          providerId: "",
          apiUrl: "",
          systemName: "",
          partition: "",
        },
        runaiConfiguration: {
          baseUrl: "",
        },
      },
    });
  }, [defaultQuota, reset]);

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
        Add resource pool
      </ModalHeader>
      <ModalBody>
        <Form
          className={cx("d-flex", "flex-column", "gap-3")}
          noValidate
          onSubmit={handleSubmit(onSubmit)}
        >
          {result.error && <RtkOrDataServicesError error={result.error} />}

          <div>
            <Label className="form-label" for="addResourcePoolName">
              Name
            </Label>
            <Controller
              control={control}
              name="name"
              render={({ field }) => (
                <Input
                  className={cx("form-control", errors.name && "is-invalid")}
                  id="addResourcePoolName"
                  placeholder="resource pool"
                  type="text"
                  {...field}
                />
              )}
              rules={{ required: true }}
            />
            <div className="invalid-feedback">Please provide a name</div>
          </div>
          <div>
            <Label className="form-label" for="addResourcePoolIdleThreshold">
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
                    id="addResourcePoolIdleThreshold"
                    min="0"
                    placeholder="idle threshold"
                    step="1"
                    type="number"
                    {...field}
                    value={field.value ?? ""}
                  />
                  <div
                    className="invalid-feedback"
                    data-cy="addResourcePoolIdleThreshold-feedback"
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

          <div>
            <Label
              className="form-label"
              for="addResourcePoolHibernationThreshold"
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
                    id="addResourcePoolHibernationThreshold"
                    min="0"
                    placeholder="hibernation threshold"
                    step="1"
                    type="number"
                    {...field}
                    value={field.value ?? ""}
                  />
                  <div
                    className="invalid-feedback"
                    data-cy="addResourcePoolHibernationThreshold-feedback"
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

          <div>
            <Label
              className="form-label"
              for="addResourcePoolPauseWarningMinutes"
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
                    id="addResourcePoolPauseWarningMinutes"
                    min="0"
                    placeholder="pause warning"
                    step="1"
                    type="number"
                    {...field}
                    value={field.value ?? ""}
                  />
                  <div
                    className="invalid-feedback"
                    data-cy="addResourcePoolPauseWarningMinutes-feedback"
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

          <div>
            <Controller
              control={control}
              name="public"
              render={({ field }) => (
                <>
                  <div className="form-check">
                    <Input
                      type="radio"
                      className="form-check-input"
                      name="addResourcePoolPublicRadio"
                      id="addResourcePoolPublicOn"
                      autoComplete="off"
                      checked={field.value}
                      onBlur={field.onBlur}
                      onChange={() => field.onChange(true)}
                    />
                    <Label
                      className={cx("form-check-label", "ms-2")}
                      for="addResourcePoolPublicOn"
                    >
                      Public (anyone can access)
                    </Label>
                  </div>
                  <div className="form-check">
                    <Input
                      type="radio"
                      className="form-check-input"
                      name="addResourcePoolPublicRadio"
                      id="addResourcePoolPublicOff"
                      autoComplete="off"
                      checked={!field.value}
                      onBlur={field.onBlur}
                      onChange={() => field.onChange(false)}
                    />
                    <Label
                      className={cx("form-check-label", "ms-2")}
                      for="addResourcePoolPublicOff"
                    >
                      Private pool (requires special access)
                    </Label>
                  </div>
                </>
              )}
            />
          </div>

          <ResourcePoolClusterIdInput
            control={control}
            formPrefix="addResourcePool"
            name="clusterId"
          />

          <ResourcePoolRemoteSection
            control={control}
            formPrefix="addResourcePool"
            name="remote"
          />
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
            <PlusLg className={cx("bi", "me-1")} />
          )}
          Add resource pool
        </Button>
      </ModalFooter>
    </Modal>
  );
}
