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

/**
 * Tracks which wizard steps the user has handled (continued past, skipped or
 * launched with). Kept by the owner of the wizard so it survives the wizard
 * being unmounted and mounted again, for example after a failed credential
 * save.
 */
export default function useSkippedSteps<StepId extends string>() {
  const [skippedStepIds, setSkippedStepIds] = useState<StepId[]>([]);
  const skipSteps = useCallback((stepIds: readonly StepId[]) => {
    setSkippedStepIds((current) => {
      const next = new Set(current);
      stepIds.forEach((stepId) => next.add(stepId));
      return next.size === current.length ? current : [...next];
    });
  }, []);
  return [skippedStepIds, skipSteps] as const;
}
