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

import type { SerializedError } from "@reduxjs/toolkit";
import { skipToken, type FetchBaseQueryError } from "@reduxjs/toolkit/query";
import cx from "classnames";
import { ReactNode, useCallback, useMemo, useState } from "react";
import {
  Box2,
  Braces,
  CircleFill,
  Clock,
  Cpu,
  Database,
  ExclamationTriangleFill,
  FileCode,
  InfoCircle,
  Link45deg,
  Pencil,
  PlayCircle,
  Send,
  UiChecksGrid,
} from "react-bootstrap-icons";
import {
  AccordionBody,
  AccordionHeader,
  AccordionItem,
  Badge,
  Button,
  Card,
  CardBody,
  CardHeader,
  Col,
  ListGroup,
  ListGroupItem,
  Offcanvas,
  OffcanvasBody,
  Row,
  UncontrolledAccordion,
  UncontrolledTooltip,
} from "reactstrap";

import { ErrorAlert, InfoAlert } from "~/components/Alert";
import RtkOrDataServicesError from "~/components/errors/RtkOrDataServicesError";
import InternalIdField from "~/components/InternalIdField";
import OffcanvasHeaderWithType from "~/components/offcanvas/OffcanvasHeaderWithType";
import OffcanvasTopButtons from "~/components/offcanvas/OffcanvasTopButtons";
import RenkuBadge from "~/components/renkuBadge/RenkuBadge";
import type {
  DataConnectorRead,
  DataConnectorToProjectLink,
} from "~/features/dataConnectorsV2/api/data-connectors.api";
import { useGetProjectsByProjectIdDataConnectorLinksQuery } from "~/features/dataConnectorsV2/api/data-connectors.enhanced-api";
import { partitionDataConnectorsForApp } from "~/features/sessionsV2/apps/appDataConnectors.utils";
import { CommandCopy } from "../../../components/commandCopy/CommandCopy";
import { TimeCaption } from "../../../components/TimeCaption";
import { useGetDataConnectorsListByDataConnectorIdsQuery } from "../../dataConnectorsV2/api/data-connectors.enhanced-api";
import type { Permissions } from "../../permissionsV2/permissions.types";
import PermissionsGuard from "../../permissionsV2/PermissionsGuard";
import { RepositoryItem } from "../../ProjectPageV2/ProjectPageContent/CodeRepositories/CodeRepositoryDisplay";
import SessionViewSessionSecrets from "../../ProjectPageV2/ProjectPageContent/SessionSecrets/SessionViewSessionSecrets";
import useProjectPermissions from "../../ProjectPageV2/utils/useProjectPermissions.hook";
import { Project } from "../../projectsV2/api/projectV2.api";
import {
  useGetSessionLaunchersByLauncherIdDataConnectorsQuery,
  type SessionLauncher,
  type SessionLauncherDataConnector,
} from "../api/sessionLaunchersV2.api";
import AppRuntimeCard from "../apps/AppRuntimeCard";
import { LauncherActions } from "../components/launcherActions/LauncherActions";
import { RemotePoolEnvVariablesAlert } from "../components/RemotePoolEnvVariables";
import ActiveSessionButton from "../components/SessionButton/ActiveSessionButton";
import { ModifyResourcesLauncherModal } from "../components/SessionModals/ModifyResourcesLauncher";
import UpdateSessionLauncherEnvironmentModal from "../components/SessionModals/UpdateSessionLauncherModal";
import SessionRemotePoolBadge from "../components/SessionRemotePoolBadge";
import { SessionRowResourceRequests } from "../components/SessionsList";
import {
  SessionStatusV2Badge,
  SessionStatusV2Description,
  SessionStatusV2Title,
} from "../components/SessionStatus/SessionStatus";
import { DEFAULT_URL } from "../session.constants";
import {
  buildLauncherPageUrl,
  getJobAccordionTargetId,
  getLauncherCategory,
  getLauncherCategoryDefinition,
  getLauncherImageToCheck,
  resolveOpenJobSubmissionId,
  safeStringify,
  sessionLauncherKindToCategory,
} from "../session.utils";
import { getShowSessionUrlByProject, SessionV2Actions } from "../SessionsV2";
import { LauncherCategory, SessionV2 } from "../sessionsV2.types";
import useResourceClassDetails from "../useResourceClassDetails.hook";
import AccessPolicyBadge from "./AccessPolicyBadge";
import CustomizeDataConnectorsModal from "./CustomizeDataConnectorsModal";
import EnvironmentItem, {
  EnvironmentJSONArrayRowWithLabel,
} from "./EnvironmentItem";
import EnvVariablesCard from "./EnvVariablesCard";
import {
  getDataConnectorAccessPolicyLabel,
  resolveDataConnectorAccessPolicy,
} from "./launcherResources.constants";

import styles from "./SessionView.module.scss";

interface SessionCardContentProps {
  color: string;
  contentDescription: ReactNode;
  contentLabel: ReactNode;
  contentResources?: ReactNode;
  contentSession: ReactNode;
}
function SessionCardContent({
  color,
  contentDescription,
  contentLabel,
  contentResources,
  contentSession,
}: SessionCardContentProps) {
  return (
    <Card
      className={cx("bg-opacity-10", `bg-${color}`, `border-${color}-subtle`)}
    >
      <CardBody className={cx("d-flex", "flex-column")}>
        <Row className="g-2">
          <Col xs="auto" className="d-flex">
            {contentLabel}
          </Col>
          <Col xs="auto" className={cx("d-flex", "ms-auto")}>
            {contentSession}
          </Col>
          <Col xs={12} className={cx("d-flex", "align-items-center")}>
            {contentDescription}
          </Col>
          {contentResources && <Col xs={12}>{contentResources}</Col>}
        </Row>
      </CardBody>
    </Card>
  );
}

function SessionCard({
  session,
  project,
}: {
  session: SessionV2;
  project: Project;
}) {
  const launcherCategory = sessionLauncherKindToCategory(session.session_type);
  const launcherDefinition = getLauncherCategoryDefinition(launcherCategory);
  return (
    <SessionCardContent
      color={getSessionColor(session.status.state, launcherCategory)}
      contentDescription={
        <div>
          <SessionStatusV2Description session={session} />
          <SessionRemotePoolBadge
            className="mt-2"
            image={{ containerImage: session.image }}
            launcherInlineText={launcherDefinition.text.inline}
            resourceClassId={session.resource_class_id}
          />
        </div>
      }
      contentLabel={<SessionStatusV2Badge session={session} />}
      contentSession={
        <ActiveSessionButton
          session={session}
          showSessionUrl={getShowSessionUrlByProject(project, session.name)}
        />
      }
      contentResources={
        <SessionRowResourceRequests
          resourceRequests={session.resources?.requests}
        />
      }
    />
  );
}

function SessionCardNotRunning({
  hasSession,
  launcher,
  project,
}: {
  hasSession?: boolean;
  launcher: SessionLauncher;
  project: Project;
}) {
  return (
    <SessionCardContent
      color="dark"
      contentDescription={
        <div>
          <Clock className={cx("bi", "me-1")} />
          <TimeCaption
            datetime={launcher.creation_date}
            enableTooltip
            prefix="Created"
          />
        </div>
      }
      contentLabel={
        <div data-cy="session-status" className="my-auto">
          <RenkuBadge className="fw-normal" color="light" pill>
            <CircleFill className="me-1" />
            Not Running
          </RenkuBadge>
        </div>
      }
      contentSession={
        <div className="my-auto">
          <LauncherActions
            placement="launcher-side-panel"
            hasSession={hasSession}
            launcher={launcher}
            project={project}
          />
        </div>
      }
    />
  );
}

function getSessionColor(state: string, launcherCategory?: LauncherCategory) {
  return state === "running" && launcherCategory === "session"
    ? "success"
    : state === "running" && launcherCategory === "job"
      ? "warning"
      : state === "starting" && launcherCategory === "session"
        ? "warning"
        : state === "starting" && launcherCategory === "job"
          ? "info"
          : state === "stopping"
            ? "warning"
            : state === "hibernated"
              ? "dark"
              : state === "failed"
                ? "danger"
                : state === "succeeded"
                  ? "success"
                  : "dark";
}

interface SessionViewProps {
  id?: string;
  isOpen: boolean;
  launcher?: SessionLauncher;
  openJobSubmissionId?: string;
  project: Project;
  sessions?: SessionV2[];
  toggle: () => void;
  toggleUpdate?: () => void;
  toggleDelete?: () => void;
  toggleUpdateEnvironment?: () => void;
  toggleEnvVariables?: () => void;
  toggleLogsHistory?: () => void;
}
export function SessionView({
  id,
  launcher,
  sessions,
  toggle: setToggleSessionView,
  isOpen: toggleSessionView,
  openJobSubmissionId,
  project,
  toggleDelete,
  toggleUpdate,
  toggleUpdateEnvironment,
  toggleEnvVariables,
  toggleLogsHistory,
}: SessionViewProps) {
  const [isUpdateOpen, setIsUpdateOpen] = useState(false);
  const [isModifyResourcesOpen, setModifyResourcesOpen] = useState(false);
  const [isDataConnectorsOpen, setIsDataConnectorsOpen] = useState(false);
  const [isSessionSecretsOpen, setIsSessionSecretsOpen] = useState(false);
  const toggle = useCallback(() => {
    setIsUpdateOpen((open) => !open);
  }, []);
  const toggleModifyResources = useCallback(() => {
    setModifyResourcesOpen((open) => !open);
  }, []);
  const toggleDataConnectors = useCallback(() => {
    setIsDataConnectorsOpen((open) => !open);
  }, []);
  const toggleSessionSecrets = useCallback(() => {
    setIsSessionSecretsOpen((open) => !open);
  }, []);
  const permissions = useProjectPermissions({ projectId: project.id });
  const environment = launcher?.environment;

  // for orphan session/jobs in case can't find the type we assume is  a session
  const orphanType =
    !launcher && sessions && sessions?.length >= 1
      ? sessions[0].session_type
      : null;
  const orphanCategory = orphanType === "non-interactive" ? "job" : "session";

  const launcherCategory = launcher && getLauncherCategory(launcher);
  const launcherDefinition = getLauncherCategoryDefinition(
    launcherCategory || orphanCategory,
  );

  const dataConnectorLinksQuery =
    useGetProjectsByProjectIdDataConnectorLinksQuery({
      projectId: project.id,
    });
  const dataConnectorLinks = dataConnectorLinksQuery.data;
  const dataConnectorIds = dataConnectorLinks?.map(
    (link) => link.data_connector_id,
  );
  const dataConnectorsMapQuery =
    useGetDataConnectorsListByDataConnectorIdsQuery(
      dataConnectorIds ? { dataConnectorIds } : skipToken,
    );
  const dataConnectorsMap = dataConnectorsMapQuery.data;
  const launcherDataConnectorsQuery =
    useGetSessionLaunchersByLauncherIdDataConnectorsQuery(
      launcher ? { launcherId: launcher.id } : skipToken,
    );
  const savedDataConnectorPolicies = launcherDataConnectorsQuery.isSuccess
    ? launcherDataConnectorsQuery.data
    : undefined;
  const isDataConnectorsLoading =
    dataConnectorLinksQuery.isLoading ||
    (!!dataConnectorIds?.length &&
      (dataConnectorsMapQuery.isLoading ||
        dataConnectorsMapQuery.isUninitialized)) ||
    (launcher != null &&
      (launcherDataConnectorsQuery.isLoading ||
        launcherDataConnectorsQuery.isUninitialized));
  const dataConnectorsError = dataConnectorLinksQuery.isError
    ? dataConnectorLinksQuery.error
    : undefined;
  const dataConnectorsMapError = dataConnectorsMapQuery.isError
    ? dataConnectorsMapQuery.error
    : undefined;
  const dataConnectorPoliciesError = launcherDataConnectorsQuery.isError
    ? launcherDataConnectorsQuery.error
    : undefined;

  const dataConnectors = useMemo(
    () => Object.values(dataConnectorsMap ?? {}),
    [dataConnectorsMap],
  );

  const isApp = launcherCategory === "app";
  const { mounted: appDataConnectors, skipped: skippedDataConnectors } =
    useMemo(
      () => partitionDataConnectorsForApp(dataConnectors),
      [dataConnectors],
    );

  const {
    resourceClass: launcherResourceClass,
    userResourceClass: userLauncherResourceClass,
    resourceRequests: launcherResourceRequests,
    isLoading: isLoadingLauncherResourceClass,
  } = useResourceClassDetails({
    resourceClassId: launcher?.resource_class_id,
    storage: launcher?.disk_storage,
  });

  const totalSession = sessions ? Object.keys(sessions).length : 0;
  const title = launcher
    ? launcher.name
    : `Orphan ${launcherDefinition?.text.inline} without launcher`;
  const launcherMenu = launcher && (
    <SessionV2Actions
      launcher={launcher}
      toggleDelete={toggleDelete}
      toggleLogsHistory={toggleLogsHistory}
      toggleUpdate={toggleUpdate}
      toggleUpdateEnvironment={toggleUpdateEnvironment}
    />
  );
  const description = launcher?.description;
  const isRestricted = launcher?.is_restricted;

  const key = launcher
    ? launcher.id
    : sessions && Object.keys(sessions).length > 0
      ? Object.keys(sessions)[0]
      : "nn";

  const resourceDetails =
    !isLoadingLauncherResourceClass && launcherResourceRequests ? (
      <SessionRowResourceRequests
        resourceRequests={launcherResourceRequests}
        usageLimit={{
          resourceClass: userLauncherResourceClass,
          quotaEnforced: userLauncherResourceClass?.quota_enforced === true,
        }}
      />
    ) : (
      <p>This session launcher does not have a default resource class.</p>
    );

  return (
    <Offcanvas
      id={id}
      key={`launcher-details-${key}`}
      toggle={setToggleSessionView}
      isOpen={toggleSessionView}
      direction="end"
      backdrop={true}
    >
      <OffcanvasBody>
        <OffcanvasTopButtons
          entityType="session-launcher"
          toggleView={setToggleSessionView}
        />

        <div className={cx("d-flex", "flex-column", "gap-3")}>
          <OffcanvasHeaderWithType
            entityName={
              launcher
                ? `${launcherDefinition?.text.display} launcher`
                : `${launcherDefinition?.text.display} without launcher`
            }
            entityType={`${launcherCategory || orphanCategory}-launcher`}
            title={title}
          >
            {launcherMenu}
          </OffcanvasHeaderWithType>

          {description && <p className="m-0">{description}</p>}
          {launcher != null && (
            <RemotePoolEnvVariablesAlert
              launcher={launcher}
              launcherUrl={
                permissions.write
                  ? buildLauncherPageUrl(
                      project.namespace,
                      project.slug,
                      launcher.id,
                    )
                  : undefined
              }
            />
          )}
          {isRestricted && (
            <Card>
              <CardBody className={cx("d-flex", "flex-row", "gap-2")}>
                <div className="fs-2">
                  <UiChecksGrid />
                </div>
                <p className="mb-0">
                  This launcher restricts data connectors or session secrets.
                </p>
              </CardBody>
            </Card>
          )}

          {isApp && <AppContentsNotice />}

          {launcher != null && isApp ? (
            <AppRuntimeCard launcher={launcher} project={project} />
          ) : (
            <Card>
              <CardHeader>
                {launcherCategory === "session" ? (
                  <h3>
                    <PlayCircle aria-hidden="true" className="me-1" />
                    Launched {launcherDefinition?.text.display}
                  </h3>
                ) : (
                  <div
                    className={cx(
                      "d-flex",
                      "justify-content-between",
                      "align-items-center",
                    )}
                  >
                    <h3>
                      <Send className="me-1" aria-hidden="true" />
                      Your submitted jobs
                    </h3>
                    {launcher &&
                      launcherCategory === "job" &&
                      totalSession > 0 && (
                        <LauncherActions
                          placement="launcher-side-panel"
                          hasSession={totalSession > 0}
                          launcher={launcher}
                          project={project}
                        />
                      )}
                  </div>
                )}
              </CardHeader>
              <CardBody
                className={cx(
                  launcherCategory === "job" &&
                    totalSession > 0 && ["pb-0", "px-0"],
                )}
              >
                {totalSession > 0 ? (
                  <>
                    {launcherCategory === "session" &&
                      sessions &&
                      Object.entries(sessions).map(([key, session]) => (
                        <div key={key}>
                          <SessionStatusV2Title
                            session={session}
                            launcher={launcher}
                          />
                          <SessionCard session={session} project={project} />
                        </div>
                      ))}
                    {launcherCategory === "job" && sessions && (
                      <JobList
                        sessions={sessions}
                        project={project}
                        openJobSubmissionId={openJobSubmissionId}
                      />
                    )}
                  </>
                ) : (
                  <div>
                    <div
                      className={cx(
                        "d-flex",
                        "justify-content-between",
                        "align-items-center",
                      )}
                    >
                      <p className="mb-2">
                        No {launcherDefinition?.text.inline} is running from
                        this launcher.
                      </p>
                      {launcher && launcherCategory === "job" && (
                        <LauncherActions
                          placement="launcher-side-panel"
                          launcher={launcher}
                          project={project}
                        />
                      )}
                    </div>

                    {launcher && launcherCategory === "session" && (
                      <SessionCardNotRunning
                        hasSession={totalSession > 0}
                        project={project}
                        launcher={launcher}
                      />
                    )}
                  </div>
                )}
              </CardBody>
            </Card>
          )}

          {launcher && (
            <>
              <Card>
                <CardHeader
                  className={cx(
                    "align-items-center",
                    "d-flex",
                    "justify-content-between",
                  )}
                >
                  <h3 className="mb-0">
                    <Box2 className="me-1" />
                    {launcherDefinition?.text.display} Environment
                  </h3>
                  <PermissionsGuard
                    disabled={null}
                    enabled={
                      <>
                        <Button
                          color="outline-primary"
                          data-cy="session-view-modify-session-environment-button"
                          id="modify-session-environment-button"
                          onClick={toggle}
                          size="sm"
                          tabIndex={0}
                          aria-label={`Modify ${launcherDefinition?.text.inline} environment`}
                        >
                          <Pencil />
                        </Button>
                        <UncontrolledTooltip target="modify-session-environment-button">
                          Modify {launcherDefinition?.text.inline} environment
                        </UncontrolledTooltip>
                      </>
                    }
                    requestedPermission="write"
                    userPermissions={permissions}
                  />
                </CardHeader>
                <CardBody>
                  <ListGroup flush>
                    <EnvironmentItem launcher={launcher} />
                  </ListGroup>
                </CardBody>
              </Card>
              <UpdateSessionLauncherEnvironmentModal
                isOpen={isUpdateOpen}
                launcher={launcher}
                toggle={toggle}
              />
            </>
          )}

          <Card>
            <CardHeader
              className={cx(
                "align-items-center",
                "d-flex",
                "justify-content-between",
              )}
            >
              <h3
                className="mb-0"
                data-cy="session-view-resource-class-heading"
              >
                <Cpu className="me-1" />
                Default Resource Class
              </h3>
              {launcher && (
                <PermissionsGuard
                  disabled={null}
                  enabled={
                    <>
                      <Button
                        color="outline-primary"
                        id="modify-resource-class-button"
                        onClick={toggleModifyResources}
                        size="sm"
                        tabIndex={0}
                        data-cy="session-view-resource-class-edit-button"
                      >
                        <Pencil className="bi" />
                      </Button>
                      <UncontrolledTooltip target="modify-resource-class-button">
                        Set resource class
                      </UncontrolledTooltip>
                    </>
                  }
                  requestedPermission="write"
                  userPermissions={permissions}
                />
              )}
            </CardHeader>
            <CardBody>
              {resourceDetails}
              {launcher?.resource_class_id != null && (
                <SessionRemotePoolBadge
                  className="mt-2"
                  image={getLauncherImageToCheck(launcher)}
                  launcherInlineText={launcherDefinition.text.inline}
                  resourceClassId={launcher.resource_class_id}
                />
              )}
              {launcherResourceClass && !userLauncherResourceClass && (
                <p>
                  <ExclamationTriangleFill
                    className={cx("bi", "text-warning")}
                  />{" "}
                  You do not have access to this resource class.
                </p>
              )}
              {launcher &&
                launcherResourceClass &&
                launcher.disk_storage &&
                launcher.disk_storage > launcherResourceClass.max_storage && (
                  <p>
                    <ExclamationTriangleFill
                      className={cx("bi", "text-warning", "me-1")}
                    />
                    The selected disk storage exceeds the maximum value allowed
                    ({launcherResourceClass.max_storage} GB).
                  </p>
                )}
              {launcher && launcherCategory && (
                <ModifyResourcesLauncherModal
                  image={getLauncherImageToCheck(launcher)}
                  isOpen={isModifyResourcesOpen}
                  toggleModal={toggleModifyResources}
                  resourceClassId={userLauncherResourceClass?.id}
                  diskStorage={launcher.disk_storage}
                  sessionLauncherId={launcher.id}
                  launcherCategory={launcherCategory}
                />
              )}
            </CardBody>
          </Card>

          {launcherCategory === "session" && (
            <Card>
              <CardHeader tag="h3">
                <Link45deg className="me-1" />
                Default URL
              </CardHeader>
              <CardBody>
                <p className="mb-2">
                  The default URL specifies the URL pathname on the{" "}
                  {launcherDefinition?.text.inline} to go to upon launch
                </p>
                <div>
                  {launcher && launcher.environment?.default_url ? (
                    <CommandCopy
                      command={launcher.environment?.default_url}
                      noMargin
                    />
                  ) : environment && environment?.default_url ? (
                    <CommandCopy command={environment?.default_url} noMargin />
                  ) : (
                    <CommandCopy command={DEFAULT_URL} noMargin />
                  )}
                </div>
              </CardBody>
            </Card>
          )}

          <DataConnectorsCard
            dataConnectorLinks={dataConnectorLinks ?? []}
            dataConnectors={isApp ? appDataConnectors : dataConnectors}
            policiesError={dataConnectorPoliciesError}
            savedPolicies={savedDataConnectorPolicies}
            skippedCount={isApp ? skippedDataConnectors.length : 0}
            toggleEdit={launcher && !isApp ? toggleDataConnectors : undefined}
            userPermissions={permissions}
          />

          {!isApp && (
            <>
              <Card>
                <CardHeader className={cx("align-items-center", "d-flex")}>
                  <h3
                    className={cx(
                      "align-items-center",
                      "d-flex",
                      "mb-0",
                      "me-2",
                    )}
                  >
                    <FileCode className="me-1" />
                    Code Repositories
                  </h3>
                  {project?.repositories?.length != null && (
                    <Badge>{project?.repositories?.length}</Badge>
                  )}
                </CardHeader>
                <CardBody>
                  {project.repositories && project.repositories.length > 0 ? (
                    <ListGroup flush>
                      {project.repositories.map((repositoryUrl, index) => (
                        <RepositoryItem
                          key={`storage-${index}`}
                          project={project}
                          readonly={true}
                          url={repositoryUrl}
                        />
                      ))}
                    </ListGroup>
                  ) : (
                    <p className={cx("mb-0", "fst-italic")}>
                      No repositories included
                    </p>
                  )}
                </CardBody>
              </Card>

              <SessionViewSessionSecrets
                isEditOpen={isSessionSecretsOpen}
                launcher={launcher}
                toggleEdit={launcher ? toggleSessionSecrets : undefined}
              />
            </>
          )}

          {launcher && !isApp && (
            <>
              <CustomizeDataConnectorsModal
                dataConnectorLinks={dataConnectorLinks ?? []}
                dataConnectorsError={
                  dataConnectorsError ?? dataConnectorsMapError
                }
                dataConnectorsMap={dataConnectorsMap ?? {}}
                isLoading={isDataConnectorsLoading}
                isOpen={isDataConnectorsOpen}
                launcher={launcher}
                policiesError={dataConnectorPoliciesError}
                savedPolicies={savedDataConnectorPolicies}
                toggle={toggleDataConnectors}
              />
            </>
          )}

          {launcher && (
            <>
              <Card>
                <CardHeader
                  className={cx(
                    "align-items-center",
                    "d-flex",
                    "justify-content-between",
                  )}
                >
                  <h3 className={cx("mb-0", "me-2")}>
                    <Braces className={cx("me-1", "bi")} />
                    Environment Variables
                  </h3>
                  <PermissionsGuard
                    disabled={null}
                    enabled={
                      <>
                        <Button
                          color="outline-primary"
                          id="modify-env-variables-button"
                          onClick={toggleEnvVariables}
                          size="sm"
                          tabIndex={0}
                        >
                          <Pencil className="bi" />
                        </Button>
                        <UncontrolledTooltip target="modify-env-variables-button">
                          Modify environment variables
                        </UncontrolledTooltip>
                      </>
                    }
                    requestedPermission="write"
                    userPermissions={permissions}
                  />
                </CardHeader>
                <CardBody>
                  <p className="mb-2">
                    Environment variables pass information into the{" "}
                    {launcherCategory === "app" ? "app" : "session"}.
                  </p>
                  <EnvVariablesCard launcher={launcher} />
                </CardBody>
              </Card>
              <Card>
                <CardHeader
                  className={cx(
                    "align-items-center",
                    "d-flex",
                    "justify-content-between",
                  )}
                >
                  <h3 className={cx("mb-0", "me-2")}>
                    <InfoCircle className={cx("me-1", "bi")} />
                    Info
                  </h3>
                </CardHeader>
                <CardBody>
                  <InternalIdField id={launcher.id} />
                </CardBody>
              </Card>
            </>
          )}
        </div>
      </OffcanvasBody>
    </Offcanvas>
  );
}

interface AccessPolicyLabelProps {
  connector: DataConnectorRead;
  links: DataConnectorToProjectLink[];
  savedPolicies: SessionLauncherDataConnector[] | undefined;
}
function AccessPolicyLabel({
  connector,
  links,
  savedPolicies,
}: AccessPolicyLabelProps) {
  if (savedPolicies == null || links.length < 1) {
    return null;
  }
  const link = links.find((item) => item.data_connector_id === connector.id);
  if (!link) {
    return null;
  }
  const savedPolicy = savedPolicies.find(
    (entry) => entry.data_connector_link_id === link.id,
  )?.policy;
  const label = getDataConnectorAccessPolicyLabel(
    resolveDataConnectorAccessPolicy(connector.storage.readonly, savedPolicy),
  );

  return (
    <AccessPolicyBadge excluded={savedPolicy === "excluded"} label={label} />
  );
}

interface DataConnectorsCardProps {
  dataConnectorLinks: DataConnectorToProjectLink[];
  dataConnectors: DataConnectorRead[];
  policiesError?: FetchBaseQueryError | SerializedError;
  savedPolicies?: SessionLauncherDataConnector[];
  skippedCount: number;
  toggleEdit?: () => void;
  userPermissions: Permissions;
}

function DataConnectorsCard({
  dataConnectorLinks,
  dataConnectors,
  policiesError,
  savedPolicies,
  skippedCount,
  toggleEdit,
  userPermissions,
}: DataConnectorsCardProps) {
  const skippedLabel = `${skippedCount} data connector${
    skippedCount === 1 ? "" : "s"
  } not mounted`;

  return (
    <Card>
      <CardHeader
        className={cx(
          "align-items-center",
          "d-flex",
          "justify-content-between",
        )}
      >
        <div className={cx("align-items-center", "d-flex")}>
          <h3 className={cx("mb-0", "me-2")}>
            <Database className={cx("me-1", "bi")} />
            Data Connectors
          </h3>
          <Badge>{dataConnectors.length}</Badge>
        </div>
        {toggleEdit && (
          <PermissionsGuard
            disabled={null}
            enabled={
              <>
                <Button
                  aria-label="Customize data connectors"
                  color="outline-primary"
                  data-cy="session-view-modify-data-connectors-button"
                  id="modify-data-connectors-button"
                  onClick={toggleEdit}
                  size="sm"
                  tabIndex={0}
                >
                  <UiChecksGrid className="bi" />
                </Button>
                <UncontrolledTooltip target="modify-data-connectors-button">
                  Customize data connectors
                </UncontrolledTooltip>
              </>
            }
            requestedPermission="write"
            userPermissions={userPermissions}
          />
        )}
      </CardHeader>
      <CardBody>
        {policiesError != null && (
          <RtkOrDataServicesError dismissible={false} error={policiesError} />
        )}
        {dataConnectors.length > 0 ? (
          <ListGroup flush>
            {dataConnectors.map((storage, index) => (
              <ListGroupItem key={`storage-${index}`}>
                <div
                  className={cx(
                    "align-items-center",
                    "d-flex",
                    "gap-2",
                    "justify-content-between",
                  )}
                >
                  <div className={cx("fw-bold", "min-w-0", "text-truncate")}>
                    {storage.name}
                  </div>
                  <div className="flex-shrink-0" data-cy="access-policy">
                    <AccessPolicyLabel
                      connector={storage}
                      links={dataConnectorLinks}
                      savedPolicies={savedPolicies}
                    />
                  </div>
                </div>
                <div>{storage.storage.storage_type}</div>
              </ListGroupItem>
            ))}
          </ListGroup>
        ) : (
          <p
            className={cx("mb-0", "fst-italic")}
            data-cy={
              skippedCount > 0 ? "app-data-connectors-skipped" : undefined
            }
          >
            {skippedCount > 0 ? skippedLabel : "No data connectors included"}
          </p>
        )}
        {skippedCount > 0 && dataConnectors.length > 0 && (
          <p
            className={cx("mb-0", "mt-2", "small", "text-body-secondary")}
            data-cy="app-data-connectors-skipped"
          >
            {skippedLabel}
          </p>
        )}
      </CardBody>
    </Card>
  );
}

function AppContentsNotice() {
  return (
    <InfoAlert
      className="mb-0"
      data-cy="app-contents-notice"
      dismissible={false}
      timeout={0}
    >
      <p className="mb-0">
        Code repositories and session secrets are not mounted. Only public,
        credential-free data connectors are mounted.
      </p>
    </InfoAlert>
  );
}

interface JobListProps {
  sessions: SessionV2[];
  project: Project;
  openJobSubmissionId?: string;
}

function JobListItem({
  session,
  project,
}: {
  session: SessionV2;
  project: Project;
}) {
  const { resourceRequests, isLoading } = useResourceClassDetails({
    resourceClassId: session.resource_class_id,
    storage: session.resources?.requests?.storage,
  });
  const sessionError =
    session?.status?.state === "failed" ? session?.status?.message : undefined;

  const sessionUrl = useMemo(
    () => getShowSessionUrlByProject(project, session.name),
    [project, session.name],
  );

  return (
    <AccordionItem data-cy={`session-view-job-${session.submission_id}`}>
      <AccordionHeader targetId={`job-${session.submission_id}`}>
        <h4 className={cx("mb-0", "me-2", "fw-normal")}>
          Job {session.submission_id}
        </h4>
        <SessionStatusV2Badge session={session} />
      </AccordionHeader>
      <AccordionBody
        accordionId={`job-${session.submission_id}`}
        className={cx("bg-light-subtle", styles.jobListAccordionBody)}
      >
        <div
          className={cx("d-flex", "justify-content-between", "flex-shrink-0")}
        >
          <SessionStatusV2Description
            session={session}
            showInfoDetails={false}
          />
          <ActiveSessionButton session={session} showSessionUrl={sessionUrl} />
        </div>

        {sessionError && (
          <ErrorAlert timeout={0} dismissible={false} className="mt-3">
            {sessionError}
          </ErrorAlert>
        )}

        <EnvironmentJSONArrayRowWithLabel
          label="Command"
          value={safeStringify(session.command_args)}
          dataCy="session-view-command"
        />
        {!isLoading && resourceRequests && (
          <div className="d-block">
            <span className={cx("text-nowrap", "mb-0", "me-2")}>
              Resource class:
            </span>
            <SessionRowResourceRequests resourceRequests={resourceRequests} />
          </div>
        )}
      </AccordionBody>
    </AccordionItem>
  );
}

function JobList({ sessions, project, openJobSubmissionId }: JobListProps) {
  const resolvedSubmissionId = useMemo(
    () => resolveOpenJobSubmissionId(openJobSubmissionId, sessions),
    [openJobSubmissionId, sessions],
  );
  const defaultOpenJobs = useMemo(
    () =>
      resolvedSubmissionId
        ? [getJobAccordionTargetId(resolvedSubmissionId)]
        : [],
    [resolvedSubmissionId],
  );
  const noopToggle = useCallback(() => {}, []);

  return (
    <UncontrolledAccordion
      key={resolvedSubmissionId ?? "none"}
      className={cx("d-block", styles.jobListAccordion)}
      defaultOpen={defaultOpenJobs}
      flush={true}
      stayOpen={true}
      toggle={noopToggle}
    >
      {sessions.map((session) => (
        <JobListItem
          key={session.submission_id}
          session={session}
          project={project}
        />
      ))}
    </UncontrolledAccordion>
  );
}
