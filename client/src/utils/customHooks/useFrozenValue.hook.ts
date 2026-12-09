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

import { useState, type Dispatch, type SetStateAction } from "react";

/**
 * Captures `build(input)` the first time both are non-null, then ignores later
 * inputs. Session launch and job submit use this so the wizard snapshot is
 * taken once prerequisites have settled and later query updates do not rebuild
 * the steps while the dialog is open. Pass `null` while data is still loading.
 */
export default function useFrozenValue<Input, Value>(
  input: Input | null,
  build: (input: Input) => Value,
): [Value | null, Dispatch<SetStateAction<Value | null>>] {
  const [value, setValue] = useState<Value | null>(null);
  if (value == null && input != null) {
    const next = build(input);
    if (next != null) {
      setValue(next);
      return [next, setValue];
    }
  }
  return [value, setValue];
}
