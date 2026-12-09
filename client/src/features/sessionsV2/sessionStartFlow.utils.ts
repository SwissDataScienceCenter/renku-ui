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

export interface LaunchScreenInput {
  allDataFetched: boolean;
  dataConnectorsPresent: boolean;
  launchBlocked: boolean;
  launcherResourcesError: boolean;
  needsCredentials: boolean;
  prerequisitesReady: boolean;
  saveScreenHeld: boolean;
  shouldSaveCredentials: boolean;
}

export interface LaunchScreen {
  canStartSession: boolean;
  saveScreenHeld: boolean;
  showSaveCredentials: boolean;
}

export function resolveLaunchScreen(input: LaunchScreenInput): LaunchScreen {
  const canOfferSave =
    !input.launchBlocked &&
    input.allDataFetched &&
    !input.needsCredentials &&
    input.dataConnectorsPresent &&
    input.shouldSaveCredentials;
  // A secrets refetch clears allDataFetched. Keep the save screen mounted
  // until the save finishes or fails, so the patch can still be reported.
  const releaseSaveScreen =
    input.launchBlocked ||
    input.needsCredentials ||
    !input.shouldSaveCredentials ||
    !input.dataConnectorsPresent;

  let showSaveCredentials = input.saveScreenHeld;
  if (!showSaveCredentials && canOfferSave) {
    showSaveCredentials = true;
  } else if (showSaveCredentials && releaseSaveScreen) {
    showSaveCredentials = false;
  }

  const canStartSession =
    !input.launchBlocked &&
    !input.launcherResourcesError &&
    input.allDataFetched &&
    !input.needsCredentials &&
    !input.shouldSaveCredentials &&
    input.dataConnectorsPresent &&
    input.prerequisitesReady &&
    !showSaveCredentials;

  return {
    canStartSession,
    saveScreenHeld: showSaveCredentials,
    showSaveCredentials,
  };
}
