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

import type { Project } from "~/features/projectsV2/api/projectV2.api";
import type { SessionLauncher } from "../../api/sessionLaunchersV2.api";
import type { SharedPrerequisiteStepId } from "../../sharedPrerequisites.utils";
import useSkippedSteps from "../../useSkippedSteps.hook";
import useSubmitJobPrerequisites from "./useSubmitJobPrerequisites";
import useSubmitJobRequest from "./useSubmitJobRequest";

interface UseSubmitJobFlowArgs {
  launcher: SessionLauncher;
  project: Project;
}

export default function useSubmitJobFlow({
  launcher,
  project,
}: UseSubmitJobFlowArgs) {
  const prerequisites = useSubmitJobPrerequisites({ launcher, project });
  const request = useSubmitJobRequest({
    dataConnectorConfigs: prerequisites.dataConnectorConfigs,
    launcher,
    setDataConnectorConfigs: prerequisites.setDataConnectorConfigs,
  });
  const [skippedStepIds, skipPrerequisiteSteps] =
    useSkippedSteps<SharedPrerequisiteStepId>();

  return {
    ...prerequisites,
    ...request,
    skippedStepIds,
    skipPrerequisiteSteps,
  };
}

export type SubmitJobFlow = ReturnType<typeof useSubmitJobFlow>;
