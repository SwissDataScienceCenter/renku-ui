/*!
 * Copyright 2025 - Swiss Data Science Center (SDSC)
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
import { useRef, type RefObject } from "react";
import {
  Braces,
  ClockHistory,
  Link45deg,
  Pencil,
  PlayCircle,
  Trash,
  UiChecksGrid,
} from "react-bootstrap-icons";
import { Card, CardBody, Col, Row, UncontrolledTooltip } from "reactstrap";

import { MenuButtonItem } from "~/components/buttons/MenuButton";
import useClickableHostHandlers from "~/components/buttons/useClickableHostHandlers.hook";
import RenkuBadge from "~/components/renkuBadge/RenkuBadge";
import JobCard from "~/features/sessionsV2/SessionList/JobCard";
import { Loader } from "../../../components/Loader";
import PermissionsGuard from "../../permissionsV2/PermissionsGuard";
import useProjectPermissions from "../../ProjectPageV2/utils/useProjectPermissions.hook";
import { Project } from "../../projectsV2/api/projectV2.api";
import type { SessionLauncher } from "../api/sessionLaunchersV2.api";
import { sessionLaunchersV2Api } from "../api/sessionLaunchersV2.api";
import {
  BuildStatusBadge,
  BuildStatusDescription,
} from "../components/BuildStatusComponents";
import { LauncherActions } from "../components/launcherActions/LauncherActions";
import { RemotePoolEnvVariablesBadge } from "../components/RemotePoolEnvVariables";
import { LauncherEnvironmentIcon } from "../components/SessionForm/LauncherEnvironmentIcon";
import { SessionSshKeyBadge } from "../components/SessionSshKey";
import SessionImageBadge from "../components/SessionStatus/SessionImageBadge";
import { getEnvironmentKindLabel } from "../launcherEnvironment.utils";
import {
  getLauncherCategory,
  getLauncherCategoryDefinition,
  sessionLauncherKindToCategory,
} from "../session.utils";
import { SESSION_LAUNCHER_KIND, SessionV2 } from "../sessionsV2.types";
import useLauncherEnvironmentReadiness from "../useLauncherEnvironmentReadiness.hook";
import useResourcePoolByClassId from "../useResourcePoolByClassId.hook";
import SessionCard from "./SessionCard";

import styles from "./Session.module.scss";

function RestrictedBadge() {
  const ref = useRef<HTMLDivElement>(null);
  return (
    <>
      <RenkuBadge
        ref={ref}
        color="secondary"
        className={cx("fw-normal", "d-inline-flex", "align-items-center")}
        pill
        tabIndex={0}
      >
        <UiChecksGrid className={cx("bi", "me-1")} />
        Restricted
      </RenkuBadge>
      <UncontrolledTooltip target={ref as RefObject<HTMLElement>}>
        This launcher restricts data connectors or session secrets.
      </UncontrolledTooltip>
    </>
  );
}

interface SessionLauncherCardProps {
  launcher?: SessionLauncher;
  name?: string;
  project: Project;
  sessions?: SessionV2[];
  toggleUpdate?: () => void;
  toggleDelete?: () => void;
  toggleUpdateEnvironment?: () => void;
  toggleShareLink?: () => void;
  toggleSessionView?: () => void;
  openSessionViewWithJob?: (submissionId: string) => void;
  toggleEnvVariables?: () => void;
  toggleLogsHistory?: () => void;
}
export default function SessionLauncherCard({
  launcher,
  name,
  project,
  sessions,
  toggleDelete,
  toggleUpdate,
  toggleUpdateEnvironment,
  toggleSessionView,
  toggleShareLink,
  openSessionViewWithJob,
  toggleEnvVariables,
  toggleLogsHistory,
}: SessionLauncherCardProps) {
  const {
    builds,
    isBuildInProgress,
    isCodeEnvironment,
    isLoadingBuilds,
    isLoadingContainerImage,
    lastBuild,
    lastSuccessfulBuild,
    useOldImage,
    containerImage,
  } = useLauncherEnvironmentReadiness({ launcher });

  const hasSession = !!sessions?.length;

  const sessionType = sessions?.at(0)?.session_type ?? "interactive";
  // Orphan sessions have no launcher; get category from the session itself
  const launcherCategory = sessionLauncherKindToCategory(
    launcher?.launcher_type || sessionType,
  );
  const launcherDefinition = getLauncherCategoryDefinition(launcherCategory);
  const LauncherTypeIcon = launcherDefinition?.icon || PlayCircle;
  const launcherTypeLabel = launcherDefinition?.text.display || null;

  sessionLaunchersV2Api.endpoints.getEnvironmentsByEnvironmentIdBuilds.useQuerySubscription(
    launcher && isBuildInProgress
      ? { environmentId: launcher.environment.id }
      : skipToken,
    {
      pollingInterval: 1_000,
    },
  );

  const otherLauncherActions = launcher &&
    (toggleUpdate ||
      toggleDelete ||
      toggleShareLink ||
      toggleUpdateEnvironment ||
      toggleLogsHistory) && (
      <LauncherDropdownActions
        project={project}
        launcher={launcher}
        toggleDelete={toggleDelete}
        toggleUpdate={toggleUpdate}
        toggleUpdateEnvironment={toggleUpdateEnvironment}
        toggleShareLink={toggleShareLink}
        toggleEnvVariables={toggleEnvVariables}
        toggleLogsHistory={toggleLogsHistory}
      />
    );

  const ENVIRONMENT_KIND_CLASSES = [
    "align-items-center",
    "d-flex",
    "gap-2",
    "me-2",
    "small",
    "text-muted",
  ];

  const { resourcePool, isLoading: isLoadingResourcePools } =
    useResourcePoolByClassId(launcher?.resource_class_id);

  const hostHandlers = useClickableHostHandlers(toggleSessionView);

  return (
    <Card
      className={cx(
        styles.SessionLauncherCard,
        "cursor-pointer",
        "shadow-none",
        "rounded-0",
      )}
      data-cy="session-launcher-item"
      tabIndex={-1}
    >
      <CardBody className={cx("p-0")}>
        <div
          className={cx(hasSession && "border-bottom", "p-3")}
          onClick={hostHandlers.onClick}
          aria-label={
            toggleSessionView
              ? "View session details for this launcher"
              : undefined
          }
          role="button"
          tabIndex={0}
        >
          <Row className="g-2">
            <Col className={cx("align-items-center")} xs={12} lg={6} xl={7}>
              {launcher && (
                <Row className={cx("g-2", "mb-0")}>
                  <Col
                    xs={12}
                    xl={4}
                    className={cx(
                      "d-inline-block",
                      "link-primary",
                      "text-body",
                    )}
                  >
                    <span
                      className={cx(
                        "small",
                        "text-muted",
                        "me-3",
                        "d-inline-flex",
                        "align-items-center",
                        "gap-1",
                      )}
                    >
                      <LauncherTypeIcon className={cx("bi")} size={14} />
                      <span className="fw-bold">{launcherTypeLabel}</span>{" "}
                      Launcher
                    </span>
                  </Col>
                  <Col xs={12} xl="auto">
                    {launcher?.environment &&
                      getEnvironmentKindLabel(launcher.environment) != null && (
                        <span className={cx(ENVIRONMENT_KIND_CLASSES)}>
                          <LauncherEnvironmentIcon launcher={launcher} />
                          {getEnvironmentKindLabel(launcher.environment)}
                        </span>
                      )}
                  </Col>
                </Row>
              )}
              <Row className={cx("g-2", isCodeEnvironment && "mb-2")}>
                <Col
                  xs={12}
                  className={cx("d-inline-block", "link-primary", "text-body")}
                >
                  <span
                    className={cx("fw-semibold", "fs-3")}
                    data-cy="session-name"
                  >
                    {name ? (
                      name
                    ) : (
                      <span className="fst-italic">
                        Orphan {launcherDefinition.text.display}
                      </span>
                    )}
                  </span>
                </Col>
              </Row>
              {isCodeEnvironment ? (
                <Row className="g-2">
                  <Col
                    xs={12}
                    xl={5}
                    className={cx(
                      "d-flex",
                      "flex-wrap",
                      "align-items-center",
                      "gap-2",
                    )}
                  >
                    {isCodeEnvironment &&
                    (isLoadingBuilds ||
                      isLoadingContainerImage ||
                      isLoadingResourcePools) ? (
                      <RenkuBadge className="fw-normal" color="light" pill>
                        <Loader size={12} className="me-1" inline />
                        Loading build status
                      </RenkuBadge>
                    ) : isCodeEnvironment && lastBuild ? (
                      <BuildStatusBadge
                        build={lastBuild}
                        imageCheck={containerImage}
                        resourcePool={resourcePool}
                      />
                    ) : (
                      <SessionImageBadge
                        data={containerImage}
                        isLoading={isLoadingContainerImage}
                        resourcePool={resourcePool}
                        isLoadingResourcePools={isLoadingResourcePools}
                      />
                    )}
                    {launcher != null && (
                      <RemotePoolEnvVariablesBadge
                        launcher={launcher}
                        resourcePool={resourcePool}
                      />
                    )}
                    {launcher != null && (
                      <SessionSshKeyBadge launcher={launcher} />
                    )}
                  </Col>
                  <Col xs={12} xl="auto" className="d-flex">
                    <BuildStatusDescription
                      status={lastBuild?.status ?? lastSuccessfulBuild?.status}
                      createdAt={
                        lastBuild?.created_at ?? lastSuccessfulBuild?.created_at
                      }
                      completedAt={
                        lastBuild?.status === "succeeded"
                          ? lastBuild?.result?.completed_at
                          : lastSuccessfulBuild?.status === "succeeded"
                            ? lastSuccessfulBuild?.result?.completed_at
                            : undefined
                      }
                    />
                  </Col>
                </Row>
              ) : (
                <Row>
                  <Col>
                    <div
                      className={cx(
                        "d-flex",
                        "flex-wrap",
                        "align-items-center",
                        "gap-2",
                      )}
                    >
                      {launcher?.is_restricted && <RestrictedBadge />}
                      <SessionImageBadge
                        data={containerImage}
                        isLoading={isLoadingContainerImage}
                        resourcePool={resourcePool}
                        isLoadingResourcePools={isLoadingResourcePools}
                      />
                      {launcher != null && (
                        <RemotePoolEnvVariablesBadge
                          launcher={launcher}
                          resourcePool={resourcePool}
                        />
                      )}
                    </div>
                  </Col>
                </Row>
              )}
            </Col>
            <Col className={cx("ms-md-auto")} xs={12} md="auto">
              {launcher != null && (
                <div
                  className={cx(
                    "d-flex",
                    "flex-column",
                    "align-items-end",
                    "gap-2",
                  )}
                >
                  <LauncherActions
                    placement="launcher-card"
                    builds={builds}
                    hasSession={hasSession}
                    lastBuild={lastBuild}
                    launcher={launcher}
                    otherActions={otherLauncherActions}
                    project={project}
                  />
                  {useOldImage && lastSuccessfulBuild && (
                    <BuildStatusDescription
                      isOldImage={true}
                      status={lastSuccessfulBuild?.status}
                      createdAt={lastSuccessfulBuild?.created_at}
                      completedAt={
                        lastSuccessfulBuild?.status === "succeeded"
                          ? lastSuccessfulBuild?.result?.completed_at
                          : undefined
                      }
                    />
                  )}
                </div>
              )}
            </Col>
          </Row>
        </div>
        {hasSession && (
          <div className="p-0">
            {sessions &&
              sessions?.length > 0 &&
              sessions.map((session) => {
                if (session.session_type === SESSION_LAUNCHER_KIND.INTERACTIVE)
                  return (
                    <SessionCard
                      key={`session-item-${session.name}`}
                      project={project}
                      session={session}
                      onOpen={toggleSessionView}
                    />
                  );
                return (
                  <JobCard
                    key={`job-item-${session.name}`}
                    project={project}
                    session={session}
                    onOpen={openSessionViewWithJob}
                  />
                );
              })}
          </div>
        )}
      </CardBody>
    </Card>
  );
}

interface LauncherDropdownActionsProps {
  launcher: SessionLauncher;
  toggleUpdate?: () => void;
  toggleDelete?: () => void;
  toggleUpdateEnvironment?: () => void;
  toggleShareLink?: () => void;
  toggleEnvVariables?: () => void;
  toggleLogsHistory?: () => void;
  project: Project;
}
function LauncherDropdownActions({
  launcher,
  toggleDelete,
  toggleUpdate,
  toggleUpdateEnvironment,
  toggleShareLink,
  toggleEnvVariables,
  toggleLogsHistory,
}: LauncherDropdownActionsProps) {
  const { project_id: projectId } = launcher;
  const permissions = useProjectPermissions({ projectId });
  const launcherCategory = getLauncherCategory(launcher);
  return (
    <>
      <PermissionsGuard
        disabled={null}
        enabled={
          <>
            {toggleUpdateEnvironment && (
              <MenuButtonItem
                data-cy="session-launcher-menu-edit-env"
                onClick={toggleUpdateEnvironment}
              >
                <LauncherEnvironmentIcon
                  className={cx("me-1")}
                  launcher={launcher}
                />
                Edit environment
              </MenuButtonItem>
            )}
            {toggleUpdate && (
              <MenuButtonItem
                data-cy="session-launcher-menu-edit"
                onClick={toggleUpdate}
              >
                <Pencil className={cx("bi", "me-1")} />
                Edit launcher
              </MenuButtonItem>
            )}
            {toggleEnvVariables && (
              <MenuButtonItem
                data-cy="session-launcher-menu-edit-env"
                onClick={toggleEnvVariables}
              >
                <Braces className={cx("bi", "me-1")} />
                Edit environment variables
              </MenuButtonItem>
            )}
            {toggleShareLink && launcherCategory === "session" && (
              <MenuButtonItem
                data-cy="session-launcher-menu-share-link"
                onClick={toggleShareLink}
              >
                <Link45deg className={cx("bi", "me-1")} />
                Share session launch link
              </MenuButtonItem>
            )}
            {toggleLogsHistory && (
              <MenuButtonItem
                data-cy="session-launcher-menu-logs-history"
                onClick={toggleLogsHistory}
              >
                <ClockHistory className={cx("bi", "me-1")} />
                View logs history
              </MenuButtonItem>
            )}
            {toggleDelete && (
              <>
                <MenuButtonItem divider />
                <MenuButtonItem
                  data-cy="session-launcher-menu-delete"
                  onClick={toggleDelete}
                >
                  <Trash className={cx("bi", "me-1")} />
                  Delete launcher
                </MenuButtonItem>
              </>
            )}
          </>
        }
        requestedPermission="write"
        userPermissions={permissions}
      />
    </>
  );
}
