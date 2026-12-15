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
import { useCallback, useMemo, useState } from "react";
import { Folder, ShieldLock } from "react-bootstrap-icons";
import { generatePath, Link } from "react-router";
import { Col, Collapse, ListGroupItem, Row } from "reactstrap";

import RtkOrDataServicesError from "../../components/errors/RtkOrDataServicesError";
import ChevronFlippedIcon from "../../components/icons/ChevronFlippedIcon";
import { Loader } from "../../components/Loader";
import { TimeCaption } from "../../components/TimeCaption";
import { ABSOLUTE_ROUTES } from "../../routing/routes.constants";
import { SESSION_SECRETS_CARD_ID } from "../ProjectPageV2/ProjectPageContent/SessionSecrets/sessionSecrets.constants";
import type {
  Project,
  SessionSecretSlot,
} from "../projectsV2/api/projectV2.api";
import { useGetNamespacesByNamespaceSlugQuery } from "../projectsV2/api/projectV2.enhanced-api";
import { type SecretWithId } from "../usersV2/api/users.api";
import UserAvatar from "../usersV2/show/UserAvatar";
import SecretItemActions from "./SecretItemActions";
import useGetRelatedProjects from "./useGetRelatedProjects.hook";

interface GeneralSecretItemProps {
  secret: SecretWithId;
}

export default function GeneralSecretItem({ secret }: GeneralSecretItemProps) {
  const { name, modification_date } = secret;

  const { projects, secretSlots, error, isLoading } = useGetRelatedProjects({
    secret,
  });

  const usedInContent = isLoading ? (
    <div>
      <Loader className="me-1" inline size={16} />
      Loading related projects...
    </div>
  ) : error || !projects || !secretSlots ? (
    <div>
      <p>Error: could not load related projects</p>
      {error && <RtkOrDataServicesError error={error} dismissible={false} />}
    </div>
  ) : (
    <GeneralSecretUsedIn projects={projects} secretSlots={secretSlots} />
  );

  return (
    <ListGroupItem action>
      <Row>
        <Col>
          <div className={cx("align-items-center", "d-flex", "mb-2")}>
            <span className={cx("fw-bold", "me-2")}>{name}</span>
          </div>
          {usedInContent}
        </Col>
        <Col
          xs={12}
          sm="auto"
          className={cx(
            "ms-auto",
            "d-flex",
            "flex-column",
            "align-items-end",
            "gap-1",
          )}
        >
          <SecretItemActions secret={secret} />
          <div className={cx("text-light-emphasis", "small")}>
            Edited{" "}
            <TimeCaption datetime={modification_date} enableTooltip noCaption />
          </div>
        </Col>
      </Row>
    </ListGroupItem>
  );
}

interface GeneralSecretUsedInProps {
  projects: Project[];
  secretSlots: SessionSecretSlot[];
}

function GeneralSecretUsedIn({
  projects,
  secretSlots,
}: GeneralSecretUsedInProps) {
  const [isOpen, setIsOpen] = useState(false);
  const toggle = useCallback(() => setIsOpen((isOpen) => !isOpen), []);

  if (projects.length == 0) {
    return null;
  }

  const [firstProject] = projects;
  const firstSlot = secretSlots.find(
    ({ project_id }) => project_id === firstProject.id,
  );
  const otherSlots = secretSlots.filter(({ id }) => id !== firstSlot?.id);
  const moreLabel =
    projects.length > 1 ? `+${projects.length - 1} more` : "Show other slots";

  return (
    <div>
      <div
        className={cx(
          "d-flex",
          "flex-wrap",
          "align-items-center",
          "column-gap-1",
          "mb-1",
        )}
        data-cy="secret-used-in-summary"
      >
        <span className="me-1">
          <ShieldLock className={cx("bi", "me-1")} />
          Used in
        </span>
        <GeneralSecretUsedInSummary
          project={firstProject}
          secretSlot={firstSlot}
        />
        {secretSlots.length > 1 && (
          <button
            className={cx(
              "ms-1",
              "px-2",
              "bg-transparent",
              "border",
              "rounded-pill",
              "small",
            )}
            onClick={toggle}
            type="button"
          >
            {moreLabel}
            <ChevronFlippedIcon className={cx("bi", "ms-1")} flipped={isOpen} />
          </button>
        )}
      </div>
      <Collapse isOpen={isOpen}>
        <ul className={cx("list-unstyled", "d-flex", "flex-column", "gap-2")}>
          {projects.map((project) => (
            <GeneralSecretUsedInProject
              key={project.id}
              project={project}
              secretSlots={otherSlots}
            />
          ))}
        </ul>
      </Collapse>
    </div>
  );
}

interface GeneralSecretUsedInSummaryProps {
  project: Project;
  secretSlot: SessionSecretSlot | undefined;
}

function GeneralSecretUsedInSummary({
  project,
  secretSlot,
}: GeneralSecretUsedInSummaryProps) {
  const { data: namespace } = useGetNamespacesByNamespaceSlugQuery({
    namespaceSlug: project.namespace,
  });
  const projectUrl = generatePath(ABSOLUTE_ROUTES.v2.projects.show.settings, {
    namespace: project.namespace,
    slug: project.slug,
  });

  return (
    <>
      <Link
        className="fw-bold"
        to={{ pathname: projectUrl, hash: SESSION_SECRETS_CARD_ID }}
      >
        {project.name}
      </Link>
      <span aria-hidden>·</span>
      <UserAvatar namespace={project.namespace} size="xs" />
      <span>{namespace?.name ?? project.namespace}</span>
      {secretSlot && (
        <span className="text-body-secondary">
          · slot &ldquo;{secretSlot.name}&rdquo;
        </span>
      )}
    </>
  );
}

interface GeneralSecretUsedInProjectProps {
  project: Project;
  secretSlots: SessionSecretSlot[];
}

function GeneralSecretUsedInProject({
  project,
  secretSlots,
}: GeneralSecretUsedInProjectProps) {
  const secretSlotsForThisProject = useMemo(
    () => secretSlots.filter(({ project_id }) => project_id === project.id),
    [project.id, secretSlots],
  );

  const { data: namespace } = useGetNamespacesByNamespaceSlugQuery({
    namespaceSlug: project.namespace,
  });
  const namespaceName = useMemo(
    () => namespace?.name ?? project.namespace,
    [namespace?.name, project.namespace],
  );

  // NOTE: this case should not happen
  if (secretSlotsForThisProject.length == 0) {
    return null;
  }

  const projectUrl = generatePath(ABSOLUTE_ROUTES.v2.projects.show.settings, {
    namespace: project.namespace,
    slug: project.slug,
  });

  // ? Note: we repeat the entry for each secret slot in a project
  return (
    <>
      {secretSlotsForThisProject.map((secretSlot) => (
        <li key={secretSlot.id} className={cx("d-flex", "flex-row")}>
          <div>
            <Folder className={cx("bi", "me-1")} />
          </div>
          <div>
            <div className={cx("d-flex", "flex-row", "gap-4")}>
              <Link
                className={cx("fw-bold")}
                to={{ pathname: projectUrl, hash: SESSION_SECRETS_CARD_ID }}
              >
                {project.name}
              </Link>
              <div
                className={cx(
                  "d-flex",
                  "flex-row",
                  "align-items-center",
                  "gap-1",
                )}
              >
                <UserAvatar namespace={project.namespace} />
                <span>{namespaceName}</span>
              </div>
            </div>
            <div>
              Secret slot: <span className="fw-bold">{secretSlot.name}</span>
            </div>
          </div>
        </li>
      ))}
    </>
  );
}
