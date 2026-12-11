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
import React, { useCallback, useMemo, useRef, useState } from "react";
import { PencilSquare, PersonGear, PlusLg, Trash } from "react-bootstrap-icons";
import {
  Button,
  Card,
  CardBody,
  CardHeader,
  Col,
  ListGroup,
  ListGroupItem,
  Row,
  UncontrolledTooltip,
} from "reactstrap";

import { useGetUserQueryState } from "~/features/usersV2/api/users.api";
import {
  MenuButton,
  MenuButtonItem,
} from "../../../../components/buttons/MenuButton";
import RtkOrDataServicesError from "../../../../components/errors/RtkOrDataServicesError";
import { Loader } from "../../../../components/Loader";
import PermissionsGuard from "../../../permissionsV2/PermissionsGuard";
import type {
  Project,
  ProjectMemberResponse,
} from "../../../projectsV2/api/projectV2.api";
import { useGetProjectsByProjectIdMembersQuery } from "../../../projectsV2/api/projectV2.enhanced-api";
import AddProjectMemberModal from "../../../projectsV2/fields/AddProjectMemberModal";
import EditProjectMemberModal from "../../../projectsV2/fields/EditProjectMemberModal";
import RemoveProjectMemberModal from "../../../projectsV2/fields/RemoveProjectMemberModal";
import { ProjectMemberDisplay } from "../../../projectsV2/shared/ProjectMemberDisplay";
import { getMemberNameToDisplay } from "../../utils/roleUtils";
import useProjectPermissions from "../../utils/useProjectPermissions.hook";

type MemberActionMenuProps = Omit<
  ProjectPageSettingsMembersListItemProps,
  "member" | "members" | "numberOfOwners" | "projectId"
> & { disabled?: boolean; memberName: string; tooltip?: React.ReactNode };

function MemberActionMenu({
  disabled,
  index,
  memberName,
  onRemove,
  onEdit,
  tooltip,
}: MemberActionMenuProps) {
  const ref = useRef<HTMLSpanElement>(null);
  const defaultAction = (
    <Button
      color="outline-primary"
      disabled={disabled}
      data-cy={`project-member-edit-${index}`}
      onClick={onEdit}
      size="sm"
    >
      <PencilSquare className={cx("bi", "me-1")} /> Edit
    </Button>
  );
  return (
    <>
      <span ref={ref}>
        <MenuButton
          color="outline-primary"
          default={defaultAction}
          disabled={disabled}
          label={`More actions for ${memberName}`}
        >
          <MenuButtonItem onClick={onRemove}>
            <Trash className={cx("bi", "me-1")} /> Remove
          </MenuButtonItem>
        </MenuButton>
      </span>
      {tooltip && (
        <UncontrolledTooltip target={ref as React.RefObject<HTMLElement>}>
          {tooltip}
        </UncontrolledTooltip>
      )}
    </>
  );
}

function ProjectMemberAction({
  index,
  member,
  members,
  numberOfOwners,
  projectId,
  onRemove,
  onEdit,
}: ProjectPageSettingsMembersListItemProps) {
  const permissions = useProjectPermissions({ projectId });
  const {
    data: user,
    isLoading: isUserLoading,
    error: userError,
  } = useGetUserQueryState();
  const userMember = useMemo(() => {
    if (isUserLoading || userError || !user || !user.isLoggedIn || !member) {
      return undefined;
    }
    return members.find((member) => member.id === user.id);
  }, [isUserLoading, member, members, user, userError]);

  if (userMember === member) {
    return (
      <PermissionsGuard
        disabled={
          <Button
            color="danger"
            data-cy={`project-member-remove-${index}`}
            onClick={onRemove}
          >
            <Trash className={cx("bi", "me-1")} />
            Remove
          </Button>
        }
        enabled={
          numberOfOwners >= 2 || userMember.role !== "owner" ? (
            <MemberActionMenu
              index={index}
              memberName={getMemberNameToDisplay(member)}
              onRemove={onRemove}
              onEdit={onEdit}
            />
          ) : (
            <MemberActionMenu
              disabled={true}
              index={index}
              memberName={getMemberNameToDisplay(member)}
              onRemove={onRemove}
              onEdit={onEdit}
              tooltip={"A project requires at least one owner."}
            />
          )
        }
        requestedPermission="change_membership"
        userPermissions={permissions}
      />
    );
  }

  return (
    <PermissionsGuard
      disabled={null}
      enabled={
        <MemberActionMenu
          index={index}
          memberName={getMemberNameToDisplay(member)}
          onRemove={onRemove}
          onEdit={onEdit}
        />
      }
      requestedPermission="change_membership"
      userPermissions={permissions}
    />
  );
}

interface ProjectPageSettingsMembersListItemProps {
  index: number;
  member: ProjectMemberResponse;
  members: ProjectMemberResponse[];
  numberOfOwners: number;
  projectId: Project["id"];
  onRemove: () => void;
  onEdit: () => void;
}
function ProjectPageSettingsMembersListItem({
  index,
  member,
  members,
  numberOfOwners,
  projectId,
  onRemove,
  onEdit,
}: ProjectPageSettingsMembersListItemProps) {
  return (
    <ListGroupItem>
      <Row className="g-2">
        <Col className="align-content-around" xs={12} md="auto">
          <ProjectMemberDisplay member={member} />{" "}
          <span className="fw-bold">({member.role})</span>
        </Col>
        <Col
          className="ms-md-auto"
          xs={12}
          md="auto"
          data-cy={`project-member-actions-${index}`}
        >
          <ProjectMemberAction
            index={index}
            member={member}
            members={members}
            numberOfOwners={numberOfOwners}
            projectId={projectId}
            onRemove={onRemove}
            onEdit={onEdit}
          />
        </Col>
      </Row>
    </ListGroupItem>
  );
}

interface ProjectPageSettingsMembersListProps {
  members: ProjectMemberResponse[];
  projectId: string;
}
function ProjectPageSettingsMembersList({
  members,
  projectId,
}: ProjectPageSettingsMembersListProps) {
  const [isEditMemberModalOpen, setIsEditMemberModalOpen] = useState(false);
  const [isRemoveMemberModalOpen, setIsRemoveMemberModalOpen] = useState(false);
  const [memberToEdit, setMemberToEdit] = useState<ProjectMemberResponse>();
  const numberOfOwners = useMemo(
    () => members.filter((m) => m.role === "owner").length,
    [members],
  );

  const onEdit = useCallback((member: ProjectMemberResponse) => {
    return () => {
      setMemberToEdit(member);
      setIsEditMemberModalOpen(true);
    };
  }, []);
  const onRemove = useCallback((member: ProjectMemberResponse) => {
    return () => {
      setMemberToEdit(member);
      setIsRemoveMemberModalOpen(true);
    };
  }, []);

  return (
    <>
      <ListGroup flush>
        {members.map((member, idx) => (
          <ProjectPageSettingsMembersListItem
            index={idx}
            key={member.id}
            member={member}
            members={members}
            numberOfOwners={numberOfOwners}
            projectId={projectId}
            onEdit={onEdit(member)}
            onRemove={onRemove(member)}
          />
        ))}
      </ListGroup>
      <EditProjectMemberModal
        isOpen={isEditMemberModalOpen}
        member={memberToEdit}
        members={members}
        projectId={projectId}
        toggle={() => setIsEditMemberModalOpen(false)}
      />
      <RemoveProjectMemberModal
        isOpen={isRemoveMemberModalOpen}
        member={memberToEdit}
        projectId={projectId}
        toggle={() => setIsRemoveMemberModalOpen(false)}
      />
    </>
  );
}

interface ProjectPageSettingsMembersProps {
  project: Project;
}

export default function ProjectPageSettingsMembers({
  project,
}: ProjectPageSettingsMembersProps) {
  const { data, error, isLoading } = useGetProjectsByProjectIdMembersQuery({
    projectId: project.id,
  });
  const permissions = useProjectPermissions({ projectId: project.id });

  const [isAddMemberModalOpen, setIsAddMemberModalOpen] = useState(false);
  const toggleAddMemberModalOpen = useCallback(() => {
    setIsAddMemberModalOpen((open) => !open);
  }, []);

  if (isLoading) {
    return <Loader />;
  }

  if (data == null || error) {
    return (
      <>
        <CardHeader>
          <h2>
            <PersonGear className={cx("me-1", "bi")} />
            Project Members
          </h2>
        </CardHeader>
        <CardBody>
          <div className="mb-3">Could not load members</div>
          {error && <RtkOrDataServicesError error={error} />}
        </CardBody>
      </>
    );
  }

  return (
    <Card id="members">
      <CardHeader>
        <div className={cx("d-flex", "gap-2", "justify-content-between")}>
          <h2 className="m-0">
            <PersonGear className={cx("me-1", "bi")} />
            Project Members
          </h2>
          <PermissionsGuard
            disabled={null}
            enabled={
              <Button
                color="outline-primary"
                data-cy="project-add-member"
                onClick={toggleAddMemberModalOpen}
                size="sm"
              >
                <PlusLg className="bi" id="createPlus" />
              </Button>
            }
            requestedPermission="change_membership"
            userPermissions={permissions}
          />
        </div>
      </CardHeader>
      <CardBody>
        <ProjectPageSettingsMembersList members={data} projectId={project.id} />
        <AddProjectMemberModal
          isOpen={isAddMemberModalOpen}
          members={data}
          projectId={project.id}
          toggle={toggleAddMemberModalOpen}
        />
      </CardBody>
    </Card>
  );
}
