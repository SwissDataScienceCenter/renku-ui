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
import { useContext, useMemo } from "react";
import { Plugin, Send } from "react-bootstrap-icons";
import { Link, useLocation } from "react-router";

import { Loader } from "~/components/Loader";
import { ABSOLUTE_ROUTES } from "~/routing/routes.constants";
import AppContext from "~/utils/context/appContext";
import { DEFAULT_APP_PARAMS } from "~/utils/context/appParams.constants";
import { SessionLauncher } from "./api/sessionLaunchersV2.generated-api";
import { useGetSessionsImagesQuery } from "./api/sessionsV2.api";
import SessionImageBadge from "./components/SessionStatus/SessionImageBadge";

const newTabProps = { target: "_blank" as const, rel: "noopener noreferrer" };

interface SessionImageModalProps {
  launcher: SessionLauncher;
}
export default function SessionImageModal({
  launcher,
}: SessionImageModalProps) {
  const { params } = useContext(AppContext);
  const renkuContactEmail =
    params?.CONTACT_EMAIL ?? DEFAULT_APP_PARAMS.CONTACT_EMAIL;

  const containerImage = launcher.environment?.container_image ?? "";
  const { data, isLoading } = useGetSessionsImagesQuery(
    containerImage ? { imageUrl: containerImage } : skipToken,
  );

  const { pathname, hash } = useLocation();
  const search = useMemo(() => {
    return `?${new URLSearchParams({
      targetProvider: data?.provider?.id ?? "",
      source: `${pathname}${hash}`,
    }).toString()}`;
  }, [data, pathname, hash]);

  const imageStatus =
    isLoading || !data ? (
      <Loader />
    ) : (
      <>
        <div className="mb-2">
          <SessionImageBadge data={data} isLoading={isLoading} />
        </div>
        {!data.connection && !data.provider ? (
          <>
            <p className="mb-2">
              The container image reference <code>{containerImage}</code> is
              invalid or points to an unsupported registry.
            </p>
            <p className="mb-0">
              Please verify the image and check if the registry is in the
              currently supported{" "}
              <Link
                {...newTabProps}
                to={{
                  pathname: ABSOLUTE_ROUTES.v2.integrations.root,
                  search,
                }}
              >
                <Plugin className={cx("bi", "me-1")} />
                integrations
              </Link>
              . If you&apos;re certain the reference is correct and points to a
              registry we don&apos;t currently support,{" "}
              <a
                target="_blank"
                rel="noreferrer noopener"
                href={`mailto:${renkuContactEmail}`}
              >
                <Send className={cx("bi", "me-1")} />
                contact us
              </a>{" "}
              about adding an integration.
            </p>
          </>
        ) : data.connection?.status === "connected" ? (
          <>
            <p className="mb-0">
              Either the container image reference does not exist, or you do not
              have access to it.
            </p>
            {data?.provider?.id && (
              <>
                <p className={cx("mb-2", "mt-2")}>
                  If you think you should have access, check your integration
                  configuration.
                </p>
                <Link
                  {...newTabProps}
                  className={cx("btn", "btn-primary", "btn-sm")}
                  to={{
                    pathname: ABSOLUTE_ROUTES.v2.integrations.root,
                    search,
                  }}
                >
                  <Plugin className={cx("bi", "me-1")} />
                  View integration
                </Link>
              </>
            )}
          </>
        ) : (
          <>
            <p className="mb-2">
              This container image reference is from a supported registry, but
              you haven &apos;t activated the integration yet. Activate the
              integration to check if you have access to this image.
            </p>
            <Link
              {...newTabProps}
              className={cx("btn", "btn-primary", "btn-sm")}
              to={{
                pathname: ABSOLUTE_ROUTES.v2.integrations.root,
                search,
              }}
            >
              <Plugin className={cx("bi", "me-1")} />
              Go to Integration
            </Link>
          </>
        )}
      </>
    );

  return (
    <div data-cy="session-image-modal">
      <p data-cy="session-image-warning">
        There is <span className="fw-bold">1 environment image</span> that
        requires your attention before launching the session.
      </p>
      {imageStatus}
    </div>
  );
}
