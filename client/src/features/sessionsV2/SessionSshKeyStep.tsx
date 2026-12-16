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
import { Ban, Check, FiletypeKey } from "react-bootstrap-icons"; // eslint-disable-line spellcheck/spell-checker
import { Link } from "react-router";
import { Button } from "reactstrap";

import { useLoginUrl } from "~/authentication/useLoginUrl.hook";
import { WarnAlert } from "~/components/Alert";
import RenkuBadge from "~/components/renkuBadge/RenkuBadge";
import { ABSOLUTE_ROUTES } from "~/routing/routes.constants";
import { useGetUserQueryState } from "../usersV2/api/users.api";

interface SessionSshKeyStepProps {
  hasSshKey: boolean;
}

export default function SessionSshKeyStep({
  hasSshKey,
}: SessionSshKeyStepProps) {
  const { data: user } = useGetUserQueryState();
  const loginUrl = useLoginUrl();

  if (!user?.isLoggedIn) {
    return (
      <WarnAlert
        className="mb-0"
        data-cy="session-ssh-anonymous-warning"
        dismissible={false}
      >
        <p className="mb-0">
          This session requires an SSH key linked to a Renku account. Anonymous
          users will not be able to connect to it.{" "}
          <a
            className={cx("btn", "btn-primary", "btn-sm")}
            href={loginUrl.href}
          >
            Log in
          </a>{" "}
          and try again.
        </p>
      </WarnAlert>
    );
  }

  return (
    <div data-cy="session-ssh-key-required-modal">
      {hasSshKey ? (
        <p data-cy="session-ssh-key-resolved">
          An SSH key is available in your account, so you can connect to the
          session over SSH.
        </p>
      ) : (
        <p data-cy="session-ssh-key-required-warning">
          There is <span className="fw-bold">1 SSH key</span> that requires your
          attention before launching the session. You have not set up an SSH key
          yet. Without one, you will not be able to connect to the session over
          SSH.
        </p>
      )}
      <div className={cx("d-flex", "justify-content-end", "mt-3")}>
        <Button
          color={hasSshKey ? "outline-primary" : "primary"}
          data-cy="session-ssh-key-required-setup"
          rel="noopener noreferrer"
          tag={Link}
          target="_blank"
          to={ABSOLUTE_ROUTES.v2.ssh_keys}
        >
          <FiletypeKey className="me-1" />
          {hasSshKey ? "View SSH keys" : "Set up an SSH key"}
        </Button>
      </div>
    </div>
  );
}

export function SessionSshKeyStatusBadge({
  status,
}: {
  status: "resolved" | "skipped";
}) {
  const resolved = status === "resolved";
  return (
    <RenkuBadge
      className="fw-normal"
      color={resolved ? "success" : "secondary"}
      data-cy={`session-ssh-key-${status}-badge`}
      pill
    >
      {resolved ? <Check className="me-1" /> : <Ban className="me-1" />}
      {resolved ? "Resolved" : "Skipped"}
    </RenkuBadge>
  );
}
