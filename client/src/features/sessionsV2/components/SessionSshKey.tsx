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
import { useRef, type RefObject } from "react";
import { ExclamationTriangleFill, FiletypeKey } from "react-bootstrap-icons"; // eslint-disable-line spellcheck/spell-checker
import { Link } from "react-router";
import {
  Button,
  PopoverBody,
  PopoverHeader,
  UncontrolledPopover,
} from "reactstrap";

import { WarnAlert } from "~/components/Alert";
import RenkuBadge from "~/components/renkuBadge/RenkuBadge";
import { ABSOLUTE_ROUTES } from "~/routing/routes.constants";
import type { SessionLauncher } from "../api/sessionLaunchersV2.api";
import useSshKeyMissing from "../useSshKeyMissing.hook";

const SSH_KEY_REQUIRED_TITLE = "SSH key required";

function SshKeyRequiredText() {
  return (
    <p className="mb-0">
      This session is configured for SSH access. You need to add an SSH key
      before you can connect.
    </p>
  );
}

interface SessionSshKeyProps {
  className?: string;
  launcher: SessionLauncher;
}

export function SessionSshKeyBadge({
  className,
  launcher,
}: SessionSshKeyProps) {
  const ref = useRef<HTMLDivElement>(null);
  const isSshKeyMissing = useSshKeyMissing(launcher);

  if (!isSshKeyMissing) {
    return null;
  }

  return (
    <>
      <RenkuBadge
        ref={ref}
        color="warning"
        className={cx("fw-normal", className)}
        data-cy="session-ssh-key-badge"
        pill
        tabIndex={0}
      >
        <ExclamationTriangleFill className="me-1" />
        SSH key missing
      </RenkuBadge>
      <UncontrolledPopover
        placement="bottom"
        target={ref as RefObject<HTMLElement>}
        trigger="hover focus"
      >
        <PopoverHeader>{SSH_KEY_REQUIRED_TITLE}</PopoverHeader>
        <PopoverBody
          data-cy="session-ssh-key-details"
          onClick={(event) => event.stopPropagation()}
        >
          <SshKeyRequiredText />
          <p className={cx("mb-0", "mt-2")}>
            Add one from the{" "}
            <Link to={ABSOLUTE_ROUTES.v2.ssh_keys}>SSH keys</Link> page.
          </p>
        </PopoverBody>
      </UncontrolledPopover>
    </>
  );
}

export function SessionSshKeyAlert({
  className,
  launcher,
}: SessionSshKeyProps) {
  const isSshKeyMissing = useSshKeyMissing(launcher);

  if (!isSshKeyMissing) {
    return null;
  }

  return (
    <WarnAlert
      className={cx("mb-0", className)}
      data-cy="session-ssh-key-alert"
      dismissible={false}
    >
      <h4 className="fw-bold">{SSH_KEY_REQUIRED_TITLE}</h4>
      <SshKeyRequiredText />
      <Button
        className="mt-3"
        color="outline-primary"
        data-cy="session-ssh-key-setup"
        size="sm"
        tag={Link}
        to={ABSOLUTE_ROUTES.v2.ssh_keys}
      >
        <FiletypeKey className="me-1" />
        Set up an SSH key
      </Button>
    </WarnAlert>
  );
}
