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
import { useCallback, useEffect, useMemo, useState } from "react";
import { CheckLg, ExclamationTriangle, XLg } from "react-bootstrap-icons";
import { Controller, useForm, type Control } from "react-hook-form";
import { generatePath, Link } from "react-router";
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

import { InfoAlert } from "~/components/Alert";
import RtkOrDataServicesError from "~/components/errors/RtkOrDataServicesError";
import { Loader } from "~/components/Loader";
import { ABSOLUTE_ROUTES } from "~/routing/routes.constants";
import {
  usePatchStoragesByStorageIdAdminMutation,
  type ProjectStorage,
} from "../cloudStorage/api/projectCloudStorage.api";
import StorageQuotaSelector from "../ProjectPageV2/ProjectPageContent/ProjectStorage/StorageQuotaSelector";
import useGetStorageQuotasWithResourcePools, {
  type ResourcePoolWithStorageQuotas,
} from "../ProjectPageV2/ProjectPageContent/ProjectStorage/useGetStorageQuotasWithResourcePools.hook";
import { projectV2Api } from "../projectsV2/api/projectV2.api";

interface UpdateProjectStorageButtonProps {
  storage: ProjectStorage;
}

export default function UpdateProjectStorageButton({
  storage,
}: UpdateProjectStorageButtonProps) {
  const [isOpen, setIsOpen] = useState(false);
  const toggle = useCallback(() => {
    setIsOpen((open) => !open);
  }, []);

  return (
    <>
      <Button color="outline-primary" onClick={toggle} size="sm">
        <ExclamationTriangle className={cx("bi", "me-1")} />
        Admin update (unsafe)
      </Button>
      <UpdateProjectStorageModal
        isOpen={isOpen}
        storage={storage}
        toggle={toggle}
      />
    </>
  );
}

interface UpdateProjectStorageModalProps {
  isOpen: boolean;
  storage: ProjectStorage;
  toggle: () => void;
}

function UpdateProjectStorageModal({
  isOpen,
  storage,
  toggle,
}: UpdateProjectStorageModalProps) {
  const { data: project } =
    projectV2Api.endpoints.getProjectsByProjectId.useQueryState({
      projectId: storage.project_id,
    });
  // const { data: storageQuotas } =
  //   computeResourcesApi.endpoints.getStorageQuotas.useQueryState();
  // const { data: resourcePools } =
  //   computeResourcesApi.endpoints.getResourcePools.useQueryState({});

  const [patchStorage, result] = usePatchStoragesByStorageIdAdminMutation();

  const {
    control,
    formState: { isDirty },
    handleSubmit,
    reset,
  } = useForm<AdminProjectStorageForm>({
    defaultValues: {
      project_id: storage.project_id,
      storage_quota_id: storage.storage_quota_id,
      k8s_pvc_name: storage.k8s_pvc_name,
    },
  });

  const onSubmit = useCallback(
    (data: AdminProjectStorageForm) => {
      const project_id =
        data.project_id != storage.project_id ? data.project_id : undefined;
      const storage_quota_id =
        data.storage_quota_id != storage.storage_quota_id
          ? data.storage_quota_id
          : undefined;
      const k8s_pvc_name =
        data.k8s_pvc_name != storage.k8s_pvc_name
          ? data.k8s_pvc_name
          : undefined;
      patchStorage({
        storageId: storage.id,
        "If-Match": storage.etag,
        projectStorageAdminPatch: {
          project_id,
          storage_quota_id,
          k8s_pvc_name,
        },
      });
    },
    [patchStorage, storage],
  );

  useEffect(() => {
    if (result.isSuccess) {
      toggle();
    }
  }, [result.isSuccess, toggle]);

  useEffect(() => {
    if (!isOpen) {
      reset({
        project_id: storage.project_id,
        storage_quota_id: storage.storage_quota_id,
        k8s_pvc_name: storage.k8s_pvc_name,
      });
      result.reset();
    }
  }, [isOpen, reset, result, storage]);

  useEffect(() => {
    reset({
      project_id: storage.project_id,
      storage_quota_id: storage.storage_quota_id,
      k8s_pvc_name: storage.k8s_pvc_name,
    });
  }, [reset, storage]);

  const name = project ? `@${project.namespace}/${project.slug}` : storage.id;

  const formId = "edit-project-storage-form";

  const projectLink = useMemo(
    () =>
      project
        ? generatePath(ABSOLUTE_ROUTES.v2.projects.show.root, {
            namespace: project.namespace,
            slug: project.slug,
          })
        : generatePath(ABSOLUTE_ROUTES.v2.projects.showById, {
            id: storage.project_id,
          }),
    [project, storage.project_id],
  );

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
        Update project storage
        {name}
      </ModalHeader>
      <ModalBody>
        <Form
          id={formId}
          className="form-rk-green"
          noValidate
          onSubmit={handleSubmit(onSubmit)}
        >
          {result.error && <RtkOrDataServicesError error={result.error} />}
          <InfoAlert dismissible={false} timeout={0}>
            Updating the <strong>project ID</strong>, the{" "}
            <strong>storage quota</strong> or the{" "}
            <strong>Kubernetes volume name</strong> are unsafe operations. To
            update other fields of the project storage, head over to the{" "}
            <Link to={projectLink}>project page</Link>.
          </InfoAlert>
          <AdminProjectStorageFormContent control={control} idPrefix={formId} />
        </Form>
      </ModalBody>
      <ModalFooter>
        <Button color="outline-primary" onClick={toggle} type="button">
          <XLg className={cx("bi", "me-1")} />
          Cancel
        </Button>
        <Button
          color="primary"
          form={formId}
          type="submit"
          disabled={result.isLoading || !isDirty}
        >
          {result.isLoading ? (
            <Loader className="me-1" inline size={16} />
          ) : (
            <CheckLg className={cx("bi", "me-1")} />
          )}
          Update project storage (unsafe)
        </Button>
      </ModalFooter>
    </Modal>
  );
}

interface AdminProjectStorageForm {
  project_id: string;
  storage_quota_id: string;
  k8s_pvc_name: string;
}

interface AdminProjectStorageFormContentProps {
  control: Control<AdminProjectStorageForm>;
  idPrefix: string;
}

function AdminProjectStorageFormContent({
  control,
  idPrefix,
}: AdminProjectStorageFormContentProps) {
  const { data, isLoading, error } = useGetStorageQuotasWithResourcePools();
  const { resourcePoolsWithStorageQuotas } = data;

  if (isLoading) {
    return <Loader />;
  }

  if (error || resourcePoolsWithStorageQuotas == null) {
    return <p>Error: could not load storage quotas</p>;
  }

  return (
    <AdminProjectStorageFormContentInner
      control={control}
      idPrefix={idPrefix}
      resourcePoolsWithStorageQuotas={resourcePoolsWithStorageQuotas}
    />
  );
}

function AdminProjectStorageFormContentInner({
  control,
  idPrefix,
  resourcePoolsWithStorageQuotas,
}: AdminProjectStorageFormContentProps & {
  resourcePoolsWithStorageQuotas: ResourcePoolWithStorageQuotas[];
}) {
  return (
    <>
      <div className="mb-3">
        <Label for={`${idPrefix}-project-id`}>Project ID</Label>
        <Controller
          control={control}
          name="project_id"
          render={({ field, fieldState: { error } }) => (
            <>
              <Input
                className={cx(error && "is-invalid")}
                id={`${idPrefix}-project-id`}
                type="text"
                {...field}
              />
              <div className="invalid-feedback">
                {error?.message ||
                  "Please provide a valid value for the project ID."}
              </div>
            </>
          )}
          rules={{
            required: "Please provide a value for the project ID.",
          }}
        />
      </div>

      <div className="mb-3">
        <StorageQuotaSelector
          name="storage_quota_id"
          control={control}
          resourcePoolsWithStorageQuotas={resourcePoolsWithStorageQuotas}
        />
      </div>

      <div className="mb-3">
        <Label for={`${idPrefix}-k8s-pvc-name`}>Kubernetes volume name</Label>
        <Controller
          control={control}
          name="k8s_pvc_name"
          render={({ field, fieldState: { error } }) => (
            <>
              <Input
                className={cx(error && "is-invalid")}
                id={`${idPrefix}-k8s-pvc-name`}
                type="text"
                {...field}
              />
              <div className="invalid-feedback">
                {error?.message ||
                  "Please provide a valid value for the project ID."}
              </div>
            </>
          )}
          rules={{
            required: "Please provide a value for the project ID.",
          }}
        />
      </div>
    </>
  );
}
