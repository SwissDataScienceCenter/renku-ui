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

import { skipToken } from "@reduxjs/toolkit/query";
import cx from "classnames";
import { useCallback, useContext, useEffect, useMemo } from "react";
import { ExclamationTriangle, PlusLg, Send, XLg } from "react-bootstrap-icons";
import { Controller, useForm, useWatch } from "react-hook-form";
import {
  Button,
  FormText,
  Input,
  InputGroup,
  InputGroupText,
  Label,
  ModalBody,
  ModalFooter,
  UncontrolledTooltip,
} from "reactstrap";

import { InfoAlert, WarnAlert } from "~/components/Alert";
import RtkOrDataServicesError from "~/components/errors/RtkOrDataServicesError";
import { Loader } from "~/components/Loader";
import {
  usePatchStoragesByStorageIdMutation,
  usePostStoragesMutation,
  type ProjectStorage,
} from "~/features/cloudStorage/api/projectCloudStorage.api";
import {
  ProjectConnectDataConnectorModeSwitch,
  type switchModeProps,
} from "~/features/ProjectPageV2/ProjectPageContent/DataConnectors/ProjectConnectDataConnectorsModal";
import type { StorageQuota } from "~/features/sessionsV2/api/computeResources.api";
import { useGetStorageQuotasByStorageQuotaIdResourcesQuery } from "~/features/sessionsV2/api/computeResources.api";
import AppContext from "~/utils/context/appContext";
import { DEFAULT_APP_PARAMS } from "~/utils/context/appParams.constants";
import {
  PROJECT_STORAGE_DEFAULT_GB,
  PROJECT_STORAGE_DEFAULT_MOUNT_PATH,
  PROJECT_STORAGE_STEP_GB,
} from "./projectStorage.constants";
import StorageQuotaResources from "./StorageQuotaResources";
import StorageQuotaSelector from "./StorageQuotaSelector";
import useGetStorageQuotasWithResourcePools, {
  type ResourcePoolWithStorageQuotas,
} from "./useGetStorageQuotasWithResourcePools.hook";

interface ProjectStorageV2FormValues {
  storageQuotaId: string;
  size: number;
  mountPath: string;
}

interface ProjectStorageV2FormProps {
  projectId: string;
  storage?: ProjectStorage;
  switchMode?: switchModeProps;
  toggle: () => void;
}

export default function ProjectStorageV2Form({
  projectId,
  storage,
  switchMode,
  toggle,
}: ProjectStorageV2FormProps) {
  const { params } = useContext(AppContext);
  const renkuContactEmail =
    params?.CONTACT_EMAIL ?? DEFAULT_APP_PARAMS.CONTACT_EMAIL;

  const { data, isLoading, error } = useGetStorageQuotasWithResourcePools();
  const { resourcePoolsWithStorageQuotas } = data;

  if (isLoading) {
    return (
      <ModalBody data-cy="project-storage-body">
        {switchMode && (
          <div className="mb-3">
            <ProjectConnectDataConnectorModeSwitch
              mode="add-storage-v2"
              switchMode={switchMode}
            />
          </div>
        )}
        <Loader />
      </ModalBody>
    );
  }

  if (error || resourcePoolsWithStorageQuotas == null) {
    return (
      <ModalBody data-cy="project-storage-body">
        {switchMode && (
          <div className="mb-3">
            <ProjectConnectDataConnectorModeSwitch
              mode="add-storage-v2"
              switchMode={switchMode}
            />
          </div>
        )}
        <p>Error: could not load storage classes</p>
        <RtkOrDataServicesError error={error} dismissible={false} />
      </ModalBody>
    );
  }

  if (storage == null && resourcePoolsWithStorageQuotas.length == 0) {
    return (
      <ModalBody data-cy="project-storage-body">
        {switchMode && (
          <div className="mb-3">
            <ProjectConnectDataConnectorModeSwitch
              mode="add-storage-v2"
              switchMode={switchMode}
            />
          </div>
        )}
        <InfoAlert dismissible={false} timeout={0}>
          You don&apos;t have access to a resource pool that offers storage.{" "}
          <a
            target="_blank"
            rel="noreferrer noopener"
            href={`mailto:${renkuContactEmail}`}
          >
            <Send className={cx("bi", "me-1")} />
            Contact us
          </a>{" "}
          to request access or set up a new resource pool.
        </InfoAlert>
      </ModalBody>
    );
  }

  return (
    <ProjectStorageV2FormInner
      projectId={projectId}
      storage={storage}
      resourcePoolsWithStorageQuotas={resourcePoolsWithStorageQuotas}
      switchMode={switchMode}
      toggle={toggle}
    />
  );
}

function ProjectStorageV2FormInner({
  projectId,
  storage,
  resourcePoolsWithStorageQuotas,
  switchMode,
  toggle,
}: ProjectStorageV2FormProps & {
  resourcePoolsWithStorageQuotas: ResourcePoolWithStorageQuotas[];
}) {
  const {
    control,
    formState: { errors, isDirty },
    handleSubmit,
  } = useForm<ProjectStorageV2FormValues>({
    mode: "onChange",
    defaultValues: {
      storageQuotaId: storage?.storage_quota_id,
      size:
        storage?.actual_size ??
        storage?.requested_size ??
        PROJECT_STORAGE_DEFAULT_GB,
      mountPath: storage?.mount_path ?? PROJECT_STORAGE_DEFAULT_MOUNT_PATH,
    },
  });

  const selectedStorageQuotaId = useWatch({
    control,
    name: "storageQuotaId",
  }) as string;

  const selectedStorageQuota = useMemo(
    () =>
      resourcePoolsWithStorageQuotas
        .flatMap(({ storageQuotas }) => storageQuotas)
        .find(({ id }) => id === selectedStorageQuotaId),
    [resourcePoolsWithStorageQuotas, selectedStorageQuotaId],
  );

  const selectedSize = useWatch({ control, name: "size" }) as number;

  const existingSize = useMemo(
    () => storage?.actual_size ?? storage?.requested_size,
    [storage?.actual_size, storage?.requested_size],
  );
  const incrementSize = useMemo(
    () =>
      selectedSize && existingSize ? selectedSize - existingSize : selectedSize,
    [existingSize, selectedSize],
  );

  const [postStorage, postStorageStatus] = usePostStoragesMutation();
  const [patchStorage, patchStorageStatus] =
    usePatchStoragesByStorageIdMutation();

  const onSubmit = useCallback(
    (values: ProjectStorageV2FormValues) => {
      if (storage) {
        const requestedSize =
          values.size != storage.requested_size ? values.size : undefined;
        const mountPath =
          values.mountPath != storage.mount_path ? values.mountPath : undefined;
        patchStorage({
          "If-Match": storage.etag,
          storageId: storage.id,
          projectStoragePatch: {
            requested_size: requestedSize,
            mount_path: mountPath,
          },
        });
      } else {
        postStorage({
          projectStoragePost: {
            project_id: projectId,
            storage_quota_id: values.storageQuotaId,
            requested_size: values.size,
            mount_path: values.mountPath,
          },
        });
      }
    },
    [patchStorage, postStorage, projectId, storage],
  );

  useEffect(() => {
    if (postStorageStatus.isSuccess || patchStorageStatus.isSuccess) {
      toggle();
    }
  }, [patchStorageStatus.isSuccess, postStorageStatus.isSuccess, toggle]);

  return (
    <>
      <ModalBody data-cy="project-storage-body">
        {switchMode && (
          <div className="mb-3">
            <ProjectConnectDataConnectorModeSwitch
              mode="add-storage-v2"
              switchMode={switchMode}
            />
          </div>
        )}

        <RtkOrDataServicesError
          error={postStorageStatus.error ?? patchStorageStatus.error}
        />
        {storage == null && (
          <InfoAlert dismissible={false} timeout={0}>
            You can add a project storage to this project. Project storage will
            be mounted in your sessions and jobs (not in apps). Project owners
            and project editors will have read-write access, while other users
            will have read-only access to this storage.
          </InfoAlert>
        )}
        {(storage == null || selectedStorageQuota) && (
          <div className="mb-3">
            {/* // ? NOTE: the storage quota cannot be edited */}
            {storage == null && (
              <StorageQuotaSelector
                name="storageQuotaId"
                control={control}
                resourcePoolsWithStorageQuotas={resourcePoolsWithStorageQuotas}
              />
            )}
            {selectedStorageQuota && (
              <StorageQuotaResources
                className="ps-1"
                storageQuota={selectedStorageQuota}
                incrementSize={incrementSize}
              />
            )}
          </div>
        )}
        {selectedStorageQuota ? (
          <div className="mb-3">
            <Label for="project-storage-size">
              Storage size
              {storage && (
                <>
                  {" "}
                  (currently {storage.actual_size ?? storage.requested_size}
                  &nbsp;GB)
                </>
              )}
            </Label>
            <Controller
              control={control}
              name="size"
              render={({ field, fieldState: { error } }) => (
                <>
                  <InputGroup className={cx(error && "is-invalid")}>
                    <Input
                      id="project-storage-size"
                      data-cy="project-storage-form-size-input"
                      className={cx(error && "is-invalid")}
                      type="number"
                      min={selectedStorageQuota.storage_flavor_min_size}
                      max={selectedStorageQuota.max_size}
                      step={PROJECT_STORAGE_STEP_GB}
                      {...field}
                      value={field.value ?? ""}
                      onChange={(event) => {
                        if (isNaN(event.target.valueAsNumber)) {
                          field.onChange(event.target.value);
                        } else {
                          field.onChange(event.target.valueAsNumber);
                        }
                      }}
                    />
                    <InputGroupText id="configure-project-storage-addon">
                      GB
                    </InputGroupText>
                    <UncontrolledTooltip target="configure-project-storage-addon">
                      Gigabytes
                    </UncontrolledTooltip>
                  </InputGroup>
                  <div className="invalid-feedback">
                    {error?.message ||
                      "Please provide a valid value for project storage."}
                  </div>
                  <FormText>
                    Minimum: {selectedStorageQuota.storage_flavor_min_size} GB,
                    maximum: {selectedStorageQuota.max_size} GB
                  </FormText>
                  <StorageSizeCheckWithQuota
                    selectedSize={selectedSize}
                    selectedStorageQuota={selectedStorageQuota}
                    storage={storage}
                  />
                </>
              )}
              rules={{
                required: true,
                min: {
                  value: selectedStorageQuota.storage_flavor_min_size,
                  message: `Please select a value greater than or equal to ${selectedStorageQuota.storage_flavor_min_size} GB.`,
                },
                max: {
                  value: selectedStorageQuota.max_size,
                  message: `Selected project storage exceeds maximum allowed value (${selectedStorageQuota.max_size} GB).`,
                },
                validate: {
                  integer: (value: unknown) =>
                    Number.isInteger(Number(value)) ||
                    "Please provide an integer value.",
                },
              }}
            />
          </div>
        ) : storage != null ? (
          <WarnAlert dismissible={false} timeout={0}>
            You do not have access to the storage quota for this project
            storage. As such, you cannot extend the size of the storage.
          </WarnAlert>
        ) : null}
        <div className="mb-3">
          <div className={cx("d-flex", "align-items-center", "gap-2", "mb-1")}>
            <Label className="form-label" for="project-storage-mount-path">
              Mount point
            </Label>
          </div>
          <Controller
            name="mountPath"
            control={control}
            render={({ field }) => (
              <input
                id="project-storage-mount-path"
                type="text"
                {...field}
                className={cx("form-control", errors.mountPath && "is-invalid")}
                data-cy="project-storage-form-mount-point-input"
              />
            )}
            rules={{ required: true }}
          />
          <div className="invalid-feedback">Please provide a mount point.</div>
          <div className={cx("form-text", "text-muted")}>
            This is where the project storage will be mounted. You can either
            specify an absolute path (starting with `/`) or a relative path
            (relative to your session&apos;s working directory).
          </div>
        </div>
      </ModalBody>
      <ModalFooter>
        <Button
          color="outline-primary"
          data-cy="project-storage-form-cancel-button"
          onClick={toggle}
        >
          <XLg className={cx("bi", "me-1")} />
          Cancel
        </Button>
        <Button
          color="primary"
          data-cy="project-storage-form-submit-button"
          onClick={handleSubmit(onSubmit)}
          disabled={
            postStorageStatus.isLoading ||
            patchStorageStatus.isLoading ||
            (storage != null && !isDirty)
          }
        >
          {storage ? (
            "Update project storage"
          ) : (
            <>
              <PlusLg className={cx("bi", "me-1")} />
              Add project storage
            </>
          )}
        </Button>
      </ModalFooter>
    </>
  );
}

interface StorageSizeCheckWithQuotaProps {
  selectedSize: number | undefined;
  selectedStorageQuota: StorageQuota;
  storage?: ProjectStorage;
}

function StorageSizeCheckWithQuota({
  selectedSize,
  selectedStorageQuota,
  storage,
}: StorageSizeCheckWithQuotaProps) {
  const { data: resources } = useGetStorageQuotasByStorageQuotaIdResourcesQuery(
    selectedSize
      ? {
          storageQuotaId: selectedStorageQuota.id,
        }
      : skipToken,
  );

  const existingSize = useMemo(
    () => storage?.actual_size ?? storage?.requested_size,
    [storage?.actual_size, storage?.requested_size],
  );
  const incrementSize = useMemo(
    () =>
      selectedSize && existingSize ? selectedSize - existingSize : selectedSize,
    [existingSize, selectedSize],
  );

  if (
    incrementSize == null ||
    resources == null ||
    incrementSize <= resources.free_size
  ) {
    return null;
  }

  return (
    <div className={cx("text-danger")}>
      <ExclamationTriangle className={cx("bi", "me-1")} />
      It seems that you are requesting more storage ({incrementSize}&nbsp;GB)
      than is available in the quota ({resources.free_size}&nbsp;GB).
    </div>
  );
}
