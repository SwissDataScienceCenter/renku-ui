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

import { describe, expect, it } from "vitest";

import {
  resolveLaunchScreen,
  type LaunchScreenInput,
} from "./sessionStartFlow.utils";

const readyToSave: LaunchScreenInput = {
  allDataFetched: true,
  dataConnectorsPresent: true,
  launchBlocked: false,
  launcherResourcesError: false,
  needsCredentials: false,
  prerequisitesReady: true,
  saveScreenHeld: false,
  shouldSaveCredentials: true,
};

describe("resolveLaunchScreen", () => {
  it("shows the save screen once credentials are ready to save", () => {
    expect(resolveLaunchScreen(readyToSave).showSaveCredentials).toBe(true);
  });

  it("keeps the save screen up when a refetch clears allDataFetched", () => {
    const screen = resolveLaunchScreen({
      ...readyToSave,
      allDataFetched: false,
      saveScreenHeld: true,
    });

    expect(screen.showSaveCredentials).toBe(true);
    expect(screen.canStartSession).toBe(false);
  });

  it("hides the save screen and allows start after credentials are saved", () => {
    const screen = resolveLaunchScreen({
      ...readyToSave,
      saveScreenHeld: true,
      shouldSaveCredentials: false,
    });

    expect(screen.showSaveCredentials).toBe(false);
    expect(screen.canStartSession).toBe(true);
  });

  it("does not start while the wizard is open or the snapshot is missing", () => {
    const screen = resolveLaunchScreen({
      ...readyToSave,
      launchBlocked: true,
      shouldSaveCredentials: false,
    });

    expect(screen.showSaveCredentials).toBe(false);
    expect(screen.canStartSession).toBe(false);
  });

  it("starts when nothing is left to save", () => {
    expect(
      resolveLaunchScreen({
        ...readyToSave,
        shouldSaveCredentials: false,
      }).canStartSession,
    ).toBe(true);
  });
});
