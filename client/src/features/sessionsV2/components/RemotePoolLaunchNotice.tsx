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
import { useMemo } from "react";
import { Plugin } from "react-bootstrap-icons";
import { Link, useSearchParams } from "react-router";

import { WarnAlert } from "~/components/Alert";
import useIntegrationLink from "~/features/connectedServices/useIntegrationLink.hook";
import type { SessionLauncher } from "../api/sessionLaunchersV2.api";
import {
  applyEnvVariableOverrides,
  getEnvVariableOverridesFromSearchParams,
  getMissingRequiredEnvVariables,
  getResourcePoolRemoteKind,
} from "../session.utils";
import type { ImageToCheck } from "../sessionsV2.types";
import useRemotePoolIntegration from "../useRemotePoolIntegration.hook";
import useResourcePoolByClassId from "../useResourcePoolByClassId.hook";
import {
  LauncherEnvEditHint,
  MissingEnvVariablesDetails,
} from "./RemotePoolEnvVariables";
import SessionClassRemoteAlert from "./SessionClassRemoteAlert";

interface RemotePoolLaunchNoticeProps {
  className?: string;
  image?: ImageToCheck;
  launcherEnvVariables: SessionLauncher["env_variables"];
  launcherUrl: string;
  resourceClassId: number | null | undefined;
}

export default function RemotePoolLaunchNotice({
  className,
  image,
  launcherEnvVariables,
  launcherUrl,
  resourceClassId,
}: RemotePoolLaunchNoticeProps) {
  const { resourcePool } = useResourcePoolByClassId(resourceClassId);
  const [searchParams] = useSearchParams();
  const envVariables = useMemo(
    () =>
      applyEnvVariableOverrides(
        launcherEnvVariables,
        getEnvVariableOverridesFromSearchParams(searchParams),
      ),
    [launcherEnvVariables, searchParams],
  );
  const missing = getMissingRequiredEnvVariables(
    { env_variables: envVariables },
    resourcePool,
  );
  const kind = getResourcePoolRemoteKind(resourcePool);
  const { needsConnection, providerId, providerName } =
    useRemotePoolIntegration(resourcePool);
  const integrationLink = useIntegrationLink(providerId);

  if (resourcePool == null || kind == null) {
    return null;
  }

  return (
    <div className={className} data-cy="remote-pool-launch-notice">
      <SessionClassRemoteAlert
        image={image}
        resourceClassId={resourceClassId}
      />
      {needsConnection && (
        <WarnAlert
          className="mt-2"
          data-cy="remote-pool-launch-integration"
          dismissible={false}
        >
          <p>
            Sessions on the <span className="fw-bold">{resourcePool.name}</span>{" "}
            resource pool run with your{" "}
            <span className="fw-bold">{providerName}</span> account, which is
            not connected. Connect it from the{" "}
            <Link to={integrationLink}>Integrations</Link> page, then launch
            again.
          </p>
          <Link
            className={cx("btn", "btn-outline-primary", "btn-sm")}
            data-cy="remote-pool-launch-connect-integration"
            to={integrationLink}
            rel="noreferrer noopener"
            target="_blank"
          >
            <Plugin className={cx("bi", "me-1")} />
            Connect {providerName}
          </Link>
        </WarnAlert>
      )}
      {missing.length > 0 && (
        <WarnAlert
          className="mt-2"
          data-cy="remote-pool-launch-env"
          dismissible={false}
        >
          <MissingEnvVariablesDetails
            missing={missing}
            resourcePoolName={resourcePool.name}
          />
          <LauncherEnvEditHint className="mt-3" launcherUrl={launcherUrl} />
        </WarnAlert>
      )}
    </div>
  );
}
