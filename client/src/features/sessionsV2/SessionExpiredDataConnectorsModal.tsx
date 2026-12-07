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
import { useCallback, useMemo, type ReactNode } from "react";
import { Ban, Check } from "react-bootstrap-icons";
import { generatePath, Link } from "react-router";
import {
  AccordionBody,
  AccordionHeader,
  AccordionItem,
  UncontrolledAccordion,
} from "reactstrap";

import { TimeCaption } from "~/components/TimeCaption";
import { ABSOLUTE_ROUTES } from "~/routing/routes.constants";
import { isDataConnectorExpired } from "./sessionLaunchValidation.utils";
import type { SessionStartDataConnectorConfiguration } from "./startSessionOptionsV2.types";

interface VisibleItem {
  id: string;
  label: string;
}

interface SessionExpiredDataConnectorsModalProps {
  dataConnectors: SessionStartDataConnectorConfiguration[];
  visibleItems: VisibleItem[];
}
export default function SessionExpiredDataConnectorsModal({
  dataConnectors,
  visibleItems,
}: SessionExpiredDataConnectorsModalProps) {
  const rows = useMemo(
    () => expiredConnectorRows(dataConnectors, visibleItems),
    [dataConnectors, visibleItems],
  );
  const pendingCount = rows.filter((row) => row.status == null).length;
  const openIds = rows
    .filter((row) => row.status == null)
    .map((row) => expiredConnectorAccordionId(row.id));

  return (
    <div data-cy="session-expired-data-connectors-modal">
      {pendingCount > 0 && (
        <p data-cy="session-expired-data-connectors-warning">
          There {pendingCount === 1 ? "is" : "are"}{" "}
          <span className="fw-bold">
            {pendingCount}{" "}
            {pendingCount === 1 ? "data connector" : "data connectors"}
          </span>{" "}
          that {pendingCount === 1 ? "has" : "have"} expired and{" "}
          <b>will not be mounted</b> until an owner refreshes{" "}
          {pendingCount === 1 ? "it" : "them"}.
        </p>
      )}
      <ExpiredConnectorAccordion key={openIds.join("|")} openIds={openIds}>
        {rows.map((row) => (
          <ExpiredDataConnectorItem
            key={row.id}
            config={row.config}
            id={row.id}
            label={row.label}
            status={row.status}
          />
        ))}
      </ExpiredConnectorAccordion>
    </div>
  );
}

function ExpiredConnectorAccordion({
  children,
  openIds,
}: {
  children: ReactNode;
  openIds: string[];
}) {
  const toggle = useCallback(() => {}, []);
  return (
    <UncontrolledAccordion
      defaultOpen={openIds}
      stayOpen={true}
      toggle={toggle}
    >
      {children}
    </UncontrolledAccordion>
  );
}

function ExpiredDataConnectorItem({
  config,
  id,
  label,
  status,
}: {
  config: SessionStartDataConnectorConfiguration | undefined;
  id: string;
  label: string;
  status: "active" | "skipped" | undefined;
}) {
  const accordionId = expiredConnectorAccordionId(id);
  return (
    <AccordionItem
      data-cy={
        status === "skipped"
          ? "session-wizard-skipped-item"
          : status === "active"
            ? "session-wizard-resolved-item"
            : undefined
      }
    >
      <AccordionHeader targetId={accordionId}>
        <span className="fw-bold">{label}</span>
        {status != null && <ExpiredConnectorBadge status={status} />}
      </AccordionHeader>
      <AccordionBody accordionId={accordionId}>
        {config != null ? (
          <ExpiredConnectorDetails config={config} />
        ) : (
          <p className="mb-0">Unavailable</p>
        )}
      </AccordionBody>
    </AccordionItem>
  );
}

function ExpiredConnectorBadge({ status }: { status: "active" | "skipped" }) {
  const active = status === "active";
  const colorClass = active
    ? "border-success bg-success-subtle text-success-emphasis"
    : "border-secondary bg-secondary-subtle text-secondary-emphasis";
  return (
    <span className={cx("ms-2", "border", "badge", "fw-normal", colorClass)}>
      {active ? <Check className="me-1" /> : <Ban className="me-1" />}
      {active ? "Active" : "Skipped"}
    </span>
  );
}

function expiredConnectorStatus(
  pending: boolean,
  config: SessionStartDataConnectorConfiguration | undefined,
): "active" | "skipped" | undefined {
  if (pending || config == null) {
    return undefined;
  }
  if (config.skip) {
    return "skipped";
  }
  return "active";
}

function expiredConnectorRows(
  dataConnectors: SessionStartDataConnectorConfiguration[],
  visibleItems: VisibleItem[],
) {
  const byId = new Map(
    dataConnectors.map((config) => [config.dataConnector.id, config]),
  );
  return visibleItems.map((item) => {
    const config = byId.get(item.id);
    const pending = config != null && isDataConnectorExpired(config);
    const status = expiredConnectorStatus(pending, config);
    return {
      config,
      id: item.id,
      label: config?.dataConnector.name ?? item.label,
      status,
    } as const;
  });
}

function ExpiredConnectorDetails({
  config,
}: {
  config: SessionStartDataConnectorConfiguration;
}) {
  const { expires_at: expiresAt, slug, storage } = config.dataConnector;
  return (
    <>
      {expiresAt != null && (
        <p className="mb-1">
          Expired: <TimeCaption datetime={expiresAt} enableTooltip noCaption />
        </p>
      )}
      <p className="mb-1">Source path: {storage.source_path}</p>
      <p className="mb-1">Mount point: {storage.target_path}</p>
      <ExpiredConnectorLink slug={slug} />
    </>
  );
}

function ExpiredConnectorLink({ slug }: { slug: string }) {
  const url = generatePath(ABSOLUTE_ROUTES.v2.dataConnectors.show.root, {
    slug,
  });
  return (
    <p className="mb-0">
      <Link rel="noopener noreferrer" target="_blank" to={url}>
        View data connector
      </Link>
    </p>
  );
}

function expiredConnectorAccordionId(id: string) {
  return `expired-connector-${encodeURIComponent(id)}`;
}
