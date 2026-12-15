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
import { RefObject, useRef } from "react";
import {
  BoxArrowUpRight,
  ExclamationTriangleFill,
  Pencil,
  Plus,
} from "react-bootstrap-icons";
import { Link } from "react-router";
import {
  Button,
  PopoverBody,
  PopoverHeader,
  UncontrolledPopover,
} from "reactstrap";

import { InfoAlert, WarnAlert } from "~/components/Alert";
import ExternalLink from "~/components/ExternalLink";
import RenkuBadge from "~/components/renkuBadge/RenkuBadge";
import useIntegrationLink from "~/features/connectedServices/useIntegrationLink.hook";
import type { ResourcePoolWithIdFiltered } from "../api/computeResources.api";
import type { SessionLauncher } from "../api/sessionLaunchersV2.api";
import type { RemotePoolRequiredEnvVariable } from "../session.constants";
import {
  getMissingRequiredEnvVariables,
  getRequiredEnvVariables,
} from "../session.utils";
import useRemotePoolIntegration from "../useRemotePoolIntegration.hook";
import useResourcePoolByClassId from "../useResourcePoolByClassId.hook";

function getTitle(missing: RemotePoolRequiredEnvVariable[]): string {
  return missing.length === 1
    ? "Environment variable required"
    : "Environment variables required";
}

// Name, expected value, example and guide link of a required variable.
function RequiredEnvVariableText({
  env,
}: {
  env: RemotePoolRequiredEnvVariable;
}) {
  return (
    <>
      <code>{env.name}</code>: {env.valueDescription}
      {env.example && (
        <>
          {" "}
          (e.g. <code>{env.example}</code>)
        </>
      )}
      .
      {env.docsUrl && (
        <>
          {" "}
          See the{" "}
          <ExternalLink href={env.docsUrl}>
            {env.platformName} guide
          </ExternalLink>
          .
        </>
      )}
    </>
  );
}

export function MissingEnvVariablesDetails({
  missing,
  resourcePoolName,
}: {
  missing: RemotePoolRequiredEnvVariable[];
  resourcePoolName: string;
}) {
  const isSingle = missing.length === 1;
  return (
    <>
      <p className="mb-2">
        The <span className="fw-bold">{resourcePoolName}</span> resource pool
        requires{" "}
        {isSingle ? "this environment variable" : "these environment variables"}
        :
      </p>
      <ul className={cx("mb-0", "ps-3")}>
        {missing.map((env) => (
          <li key={env.name}>
            <RequiredEnvVariableText env={env} />
          </li>
        ))}
      </ul>
    </>
  );
}

interface RemotePoolEnvVariablesBadgeProps {
  className?: string;
  launcher: Pick<SessionLauncher, "env_variables">;
  resourcePool: ResourcePoolWithIdFiltered | undefined;
}

export function RemotePoolEnvVariablesBadge({
  className,
  launcher,
  resourcePool,
}: RemotePoolEnvVariablesBadgeProps) {
  const ref = useRef<HTMLDivElement>(null);
  const missing = getMissingRequiredEnvVariables(launcher, resourcePool);
  const { needsConnection, providerId, providerName } =
    useRemotePoolIntegration(resourcePool);
  const integrationLink = useIntegrationLink(providerId);
  const hasMissingEnvVariables = missing.length > 0;

  if (resourcePool == null || (!hasMissingEnvVariables && !needsConnection))
    return null;

  const title =
    hasMissingEnvVariables && needsConnection
      ? "Setup required"
      : hasMissingEnvVariables
        ? getTitle(missing)
        : "Integration required";

  return (
    <>
      <RenkuBadge
        ref={ref}
        color="danger"
        className={cx("fw-normal", className)}
        data-cy="remote-pool-env-variables-badge"
        pill
        tabIndex={0}
      >
        <ExclamationTriangleFill className="me-1" />
        {hasMissingEnvVariables ? "Metadata missing" : "Integration missing"}
      </RenkuBadge>
      <UncontrolledPopover
        placement="bottom"
        target={ref as RefObject<HTMLElement>}
        trigger="hover focus"
      >
        <PopoverHeader>{title}</PopoverHeader>
        <PopoverBody
          data-cy="remote-pool-env-variables-details"
          onClick={(event) => event.stopPropagation()}
        >
          {needsConnection && (
            <p
              className={cx(hasMissingEnvVariables ? "mb-3" : "mb-0")}
              data-cy="remote-pool-integration-details"
            >
              Sessions on the{" "}
              <span className="fw-bold">{resourcePool.name}</span> resource pool
              run with your <span className="fw-bold">{providerName}</span>{" "}
              account. Connect it from the{" "}
              <Link to={integrationLink}>Integrations</Link> page.
            </p>
          )}
          {hasMissingEnvVariables && (
            <MissingEnvVariablesDetails
              missing={missing}
              resourcePoolName={resourcePool.name}
            />
          )}
        </PopoverBody>
      </UncontrolledPopover>
    </>
  );
}

interface RemotePoolEnvVariablesAlertProps {
  className?: string;
  launcher: Pick<SessionLauncher, "env_variables" | "resource_class_id">;
  onEditEnvVariables?: () => void;
}

/**
 * Alert version of `RemotePoolEnvVariablesBadge`.
 */
export function RemotePoolEnvVariablesAlert({
  className,
  launcher,
  onEditEnvVariables,
}: RemotePoolEnvVariablesAlertProps) {
  const { resourcePool } = useResourcePoolByClassId(launcher.resource_class_id);
  const missing = getMissingRequiredEnvVariables(launcher, resourcePool);

  if (resourcePool == null || missing.length === 0) {
    return null;
  }

  return (
    <WarnAlert
      className={cx("mb-0", className)}
      data-cy="remote-pool-env-variables-alert"
      dismissible={false}
    >
      <h4 className="fw-bold">{getTitle(missing)}</h4>
      <MissingEnvVariablesDetails
        missing={missing}
        resourcePoolName={resourcePool.name}
      />
      {onEditEnvVariables != null && (
        <Button
          className="mt-3"
          color="outline-primary"
          data-cy="remote-pool-env-variables-edit"
          onClick={onEditEnvVariables}
          size="sm"
        >
          <Pencil aria-hidden="true" className={cx("bi", "me-1")} />
          Edit variables
        </Button>
      )}
    </WarnAlert>
  );
}

export function LauncherEnvEditHint({
  className,
  launcherUrl,
}: {
  className?: string;
  launcherUrl?: string;
}) {
  return (
    <div className={className}>
      <p className={launcherUrl == null ? "mb-0" : "mb-2"}>
        Environment variables are edited from the launcher options.
      </p>
      {launcherUrl != null && (
        <a
          className={cx("btn", "btn-outline-primary", "btn-sm")}
          data-cy="remote-pool-open-launcher"
          href={launcherUrl}
          rel="noreferrer noopener"
          target="_blank"
        >
          <BoxArrowUpRight className={cx("bi", "me-1")} />
          Open launcher
        </a>
      )}
    </div>
  );
}

interface RemotePoolEnvVariablesInfoProps {
  className?: string;
  envVariables?: { name: string; value?: string }[];
  onAddEnvVariable?: (name: string) => void;
  resourceClassId: number | null | undefined;
}

// Lists required variables with a shortcut button
export function RemotePoolEnvVariablesInfo({
  className,
  envVariables,
  onAddEnvVariable,
  resourceClassId,
}: RemotePoolEnvVariablesInfoProps) {
  const { resourcePool } = useResourcePoolByClassId(resourceClassId);
  const required = getRequiredEnvVariables(resourcePool);

  if (resourcePool == null || required.length === 0) return null;

  return (
    <InfoAlert
      className={className}
      data-cy="remote-pool-env-variables-info"
      dismissible={false}
      timeout={0}
    >
      <p className="mb-2">
        The <span className="fw-bold">{resourcePool.name}</span> resource pool
        requires{" "}
        {required.length === 1
          ? "this environment variable"
          : "these environment variables"}
        :
      </p>
      <ul className={cx("mb-0", "ps-3")}>
        {required.map((env) => {
          const isInForm = !!envVariables?.some(
            ({ name }) => name === env.name,
          );
          return (
            <li
              className="mb-1"
              data-cy={`remote-pool-env-variables-info-${env.name}`}
              key={env.name}
            >
              <RequiredEnvVariableText env={env} />
              {!isInForm && onAddEnvVariable != null && (
                <Button
                  className="ms-2"
                  color="primary"
                  data-cy={`remote-pool-env-variables-add-${env.name}`}
                  onClick={() => onAddEnvVariable(env.name)}
                  size="sm"
                >
                  <Plus className="me-1" />
                  Add
                </Button>
              )}
            </li>
          );
        })}
      </ul>
    </InfoAlert>
  );
}
