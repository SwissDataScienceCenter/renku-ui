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

import { useCallback } from "react";

import useAppDispatch from "~/utils/customHooks/useAppDispatch.hook";
import type { SessionLaunchStepId } from "./sessionLaunchWizard.utils";
import {
  applyLaunchSkips,
  isSharedPrerequisiteStepId,
} from "./sharedPrerequisites.utils";
import startSessionOptionsV2Slice from "./startSessionOptionsV2.slice";
import type { SessionStartDataConnectorConfiguration } from "./startSessionOptionsV2.types";

const { actions } = startSessionOptionsV2Slice;

// Steps that unblock the launch through a readiness flag in the start options.
// The resource class and storage credentials steps have none: they are
// resolved through the selected class and the data connector configurations.
const READY_ACTION_BY_STEP: Partial<
  Record<SessionLaunchStepId, (ready: boolean) => { type: string }>
> = {
  image: actions.setImageReady,
  repositories: actions.setRepositoriesReady,
  expiredDataConnectors: actions.setDataConnectorsExpirationReady,
  sessionSecrets: actions.setUserSecretsReady,
  sshKey: actions.setSshKeysReady,
};

/**
 * Marks launch steps as handled in the start options and returns the data
 * connector configurations with the matching skips applied.
 */
export default function useMarkLaunchStepsReady() {
  const dispatch = useAppDispatch();
  return useCallback(
    (
      stepIds: readonly SessionLaunchStepId[],
      configs: SessionStartDataConnectorConfiguration[],
    ) => {
      for (const stepId of stepIds) {
        const readyAction = READY_ACTION_BY_STEP[stepId];
        if (readyAction != null) {
          dispatch(readyAction(true));
        }
      }
      return applyLaunchSkips(
        configs,
        stepIds.filter(isSharedPrerequisiteStepId),
      );
    },
    [dispatch],
  );
}
