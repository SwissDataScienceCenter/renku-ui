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

import { useMemo } from "react";
import { useLocation, type To } from "react-router";

import { ABSOLUTE_ROUTES } from "~/routing/routes.constants";
import {
  SEARCH_PARAM_ACTION_REQUIRED,
  SEARCH_PARAM_PROVIDER,
  SEARCH_PARAM_SOURCE,
} from "./connectedServices.constants";

export default function useIntegrationLink(providerId: string | undefined): To {
  const { pathname, search, hash } = useLocation();
  return useMemo(
    () => ({
      pathname: ABSOLUTE_ROUTES.v2.integrations.root,
      search: providerId
        ? new URLSearchParams({
            [SEARCH_PARAM_PROVIDER]: providerId,
            [SEARCH_PARAM_SOURCE]: `${pathname}${search}${hash}`,
            [SEARCH_PARAM_ACTION_REQUIRED]: "true",
          }).toString()
        : "",
    }),
    [hash, pathname, providerId, search],
  );
}
