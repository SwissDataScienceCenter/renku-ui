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

import type { SessionSecretSlotWithSecret } from "../../../ProjectPageV2/ProjectPageContent/SessionSecrets/sessionSecrets.types";
import type { GetRepositoriesApiResponse } from "../../../repositories/api/repositories.api";
import {
  buildSharedPrerequisiteSteps,
  type SharedPrerequisiteStepsInput,
} from "../../sessionLaunchWizard.utils";
import type { SessionStartDataConnectorConfiguration } from "../../startSessionOptionsV2.types";
import {
  buildJobSubmitSnapshot,
  jobCredentialsReadyToSave,
  jobSubmitSnapshotInput,
} from "./jobSubmitWizard.utils";

const emptyInput: SharedPrerequisiteStepsInput = {
  repositories: [],
  expiredConnectors: [],
  secrets: [],
  credentials: [],
};

describe("buildJobSubmitSnapshot", () => {
  it("returns the shared prerequisite steps", () => {
    const input: SharedPrerequisiteStepsInput = {
      ...emptyInput,
      repositories: [{ id: "https://example/repo.git", label: "repo" }],
      secrets: [{ id: "slot-1", label: "Token" }],
      credentials: [{ id: "connector-1", label: "Storage" }],
    };

    expect(buildJobSubmitSnapshot(input)).toEqual({
      steps: buildSharedPrerequisiteSteps(input),
    });
  });

  it("returns no steps when nothing needs attention", () => {
    expect(buildJobSubmitSnapshot(emptyInput).steps).toEqual([]);
  });
});

describe("jobSubmitSnapshotInput", () => {
  it("waits until prerequisites have settled", () => {
    expect(
      jobSubmitSnapshotInput({
        dataConnectors: [],
        hasWritePermission: true,
        launcherResourcesError: null,
        repositories: [],
        sessionSecretSlotsWithSecrets: [],
        settled: false,
      }),
    ).toBeNull();
  });

  it("includes repositories, expired connectors, missing secrets, and credentials", () => {
    const input = jobSubmitSnapshotInput({
      dataConnectors: [
        connector({ id: "expired", expires_at: "2020-01-01T00:00:00Z" }),
        connector({
          id: "missing",
          sensitiveFieldValues: { token: "" },
        }),
      ],
      hasWritePermission: true,
      launcherResourcesError: null,
      repositories: [repositoryNeedingPush()],
      sessionSecretSlotsWithSecrets: [
        {
          secretId: null,
          secretSlot: { id: "slot-1", name: "Token" },
        } as SessionSecretSlotWithSecret,
      ],
      settled: true,
    });

    expect(input?.repositories.map((item) => item.label)).toEqual([
      "push-repo",
    ]);
    expect(input?.expiredConnectors.map((item) => item.id)).toEqual([
      "expired",
    ]);
    expect(input?.secrets.map((item) => item.id)).toEqual(["slot-1"]);
    expect(input?.credentials.map((item) => item.id)).toEqual(["missing"]);
  });
});

describe("jobCredentialsReadyToSave", () => {
  it("waits until credentials are provided and a save was requested", () => {
    const missing = connector({
      id: "missing",
      sensitiveFieldValues: { token: "" },
      saveCredentials: true,
    });
    const saving = connector({
      id: "saving",
      sensitiveFieldValues: { token: "secret" },
      saveCredentials: true,
    });
    const kept = connector({
      id: "kept",
      sensitiveFieldValues: { token: "secret" },
      saveCredentials: false,
    });

    expect(jobCredentialsReadyToSave([missing])).toBe(false);
    expect(jobCredentialsReadyToSave([kept])).toBe(false);
    expect(jobCredentialsReadyToSave([saving, kept])).toBe(true);
  });
});

function repositoryNeedingPush(): GetRepositoriesApiResponse {
  return {
    data: {
      status: "valid",
      connection: {
        id: "connection-1",
        provider_id: "gitlab",
        status: "disconnected",
      },
      metadata: {
        git_url: "https://gitlab.example.com/group/push-repo.git",
        pull_permission: true,
        push_permission: false,
        visibility: "private",
      },
    },
    error: false,
    url: "https://gitlab.example.com/group/push-repo.git",
  };
}

function connector({
  id = "connector",
  expires_at = "2999-01-01T00:00:00Z",
  sensitiveFieldValues = {},
  saveCredentials = false,
}: {
  id?: string;
  expires_at?: string;
  sensitiveFieldValues?: Record<string, string>;
  saveCredentials?: boolean;
}): SessionStartDataConnectorConfiguration {
  return {
    active: true,
    dataConnector: {
      id,
      name: id,
      expires_at,
    },
    saveCredentials,
    savedCredentialFields: [],
    sensitiveFieldDefinitions: [],
    sensitiveFieldValues,
    skip: false,
    touched: false,
  } as unknown as SessionStartDataConnectorConfiguration;
}
