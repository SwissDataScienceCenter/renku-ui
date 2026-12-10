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

import { useCallback, useState } from "react";

import useRenkuToast from "~/components/toast/useRenkuToast";
import type { SessionSecretSlot } from "../../../projectsV2/api/projectV2.api";
import {
  useGetProjectsByProjectIdQuery,
  usePatchProjectsByProjectIdSessionSecretsMutation,
} from "../../../projectsV2/api/projectV2.enhanced-api";
import { usePatchUserSecretMutation } from "../../../usersV2/api/users.api";

export const SECRET_NAME_MAX_LENGTH = 99;

type SaveStatus = "idle" | "saving" | "saved";

interface SaveNewSessionSecretArgs {
  name: string;
  value: string;
}

export default function useSaveNewSessionSecret(secretSlot: SessionSecretSlot) {
  const { id: slotId, name: slotName, project_id: projectId } = secretSlot;

  const [patchSessionSecrets, { error, reset: resetPatch }] =
    usePatchProjectsByProjectIdSessionSecretsMutation();
  const [patchUserSecret] = usePatchUserSecretMutation();
  const { renkuToastWarning } = useRenkuToast();
  const [status, setStatus] = useState<SaveStatus>("idle");

  const save = useCallback(
    async ({ name, value }: SaveNewSessionSecretArgs) => {
      if (status !== "idle") {
        return;
      }
      setStatus("saving");
      let secretId: string | undefined;
      try {
        const saved = await patchSessionSecrets({
          projectId,
          sessionSecretPatchList: [{ secret_slot_id: slotId, value }],
        }).unwrap();
        secretId = saved.find(
          ({ secret_slot }) => secret_slot.id === slotId,
        )?.secret_id;
      } catch {
        setStatus("idle");
        return;
      }

      const newName = name.trim();
      if (secretId != null && newName !== "" && newName !== slotName) {
        try {
          await patchUserSecret({
            secretId,
            secretPatch: { name: newName },
          }).unwrap();
        } catch {
          renkuToastWarning({
            textHeader: "Secret saved without its new name",
            textBody: `The secret is saved as "${slotName}". You can rename it on the User Secrets page.`,
          });
        }
      }
      setStatus("saved");
    },
    [
      patchSessionSecrets,
      patchUserSecret,
      projectId,
      renkuToastWarning,
      slotId,
      slotName,
      status,
    ],
  );

  const reset = useCallback(() => {
    setStatus("idle");
    resetPatch();
  }, [resetPatch]);

  return {
    error,
    isLoading: status === "saving",
    reset,
    save,
    status,
  };
}

export function useDefaultSecretName(secretSlot: SessionSecretSlot) {
  const { data: project } = useGetProjectsByProjectIdQuery({
    projectId: secretSlot.project_id,
  });
  return project
    ? `${secretSlot.name} (${project.name})`.slice(0, SECRET_NAME_MAX_LENGTH)
    : undefined;
}
