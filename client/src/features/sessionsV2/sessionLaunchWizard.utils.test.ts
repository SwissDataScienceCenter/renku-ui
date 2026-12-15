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

import type { SessionSecretSlotWithSecret } from "../ProjectPageV2/ProjectPageContent/SessionSecrets/sessionSecrets.types";
import type { GetRepositoriesApiResponse } from "../repositories/api/repositories.api";
import type { SessionLauncher } from "./api/sessionLaunchersV2.api";
import {
  buildSessionLaunchSnapshot,
  getResourceClassStepProgress,
  sessionLaunchSnapshotInput,
  type SessionLaunchSnapshotInput,
  type SessionLaunchSnapshotSource,
} from "./sessionLaunchWizard.utils";
import {
  applyLaunchSkips,
  buildSharedPrerequisiteSteps,
  countResolvedConnectors,
  countResolvedRepositories,
  countResolvedSecrets,
  countResolvedSharedStep,
  mergeConnectorServerFields,
  withCredentialsSkipped,
  withExpiredConnectorsSkipped,
} from "./sharedPrerequisites.utils";
import type { SessionStartDataConnectorConfiguration } from "./startSessionOptionsV2.types";

const emptyInput: SessionLaunchSnapshotInput = {
  resourceClassRequired: false,
  imageRequired: false,
  imageLabel: "image:latest",
  repositories: [],
  expiredDataConnectors: [],
  sessionSecrets: [],
  sshRequired: false,
  storageCredentials: [],
};

describe("getResourceClassStepProgress", () => {
  const selected = {
    diskValid: true,
    hasResourceClass: true,
    isCheckUnsettled: false,
    warningCount: 0,
    warningsSkipped: false,
  };

  it("stays required until a class is selected and the disk value is valid", () => {
    expect(
      getResourceClassStepProgress({ ...selected, hasResourceClass: false }),
    ).toEqual({ state: "required" });
    expect(
      getResourceClassStepProgress({
        ...selected,
        diskValid: false,
        warningCount: 2,
      }),
    ).toEqual({ state: "required" });
  });

  it("stays required while the remote pool check has no result yet", () => {
    expect(
      getResourceClassStepProgress({ ...selected, isCheckUnsettled: true }),
    ).toEqual({ state: "checking" });
    expect(
      getResourceClassStepProgress({
        ...selected,
        isCheckUnsettled: true,
        warningCount: 2,
        warningsSkipped: true,
      }),
    ).toEqual({ state: "checking" });
  });

  it("counts each warning category while the class stays selected", () => {
    expect(
      getResourceClassStepProgress({ ...selected, warningCount: 1 }),
    ).toEqual({ state: "pending", count: 1 });
    expect(
      getResourceClassStepProgress({ ...selected, warningCount: 2 }),
    ).toEqual({ state: "pending", count: 2 });
  });

  it("is done when the selected class has no warnings", () => {
    expect(getResourceClassStepProgress(selected)).toEqual({ state: "done" });
  });

  it("is done after the user skips the warnings for that class", () => {
    expect(
      getResourceClassStepProgress({
        ...selected,
        warningCount: 2,
        warningsSkipped: true,
      }),
    ).toEqual({ state: "done" });
  });
});

describe("buildSharedPrerequisiteSteps", () => {
  it("keeps only the shared steps that need attention, in shared order", () => {
    const steps = buildSharedPrerequisiteSteps({
      repositories: [{ id: "https://example/repo.git", label: "repo" }],
      expiredDataConnectors: [],
      sessionSecrets: [{ id: "slot-1", label: "Token" }],
      storageCredentials: [{ id: "connector-1", label: "Storage" }],
    });

    expect(steps.map((step) => step.id)).toEqual([
      "repositories",
      "sessionSecrets",
      "storageCredentials",
    ]);
  });
});

describe("buildSessionLaunchSnapshot", () => {
  it("keeps only the steps that need attention, in launch order", () => {
    const snapshot = buildSessionLaunchSnapshot({
      ...emptyInput,
      resourceClassRequired: true,
      imageRequired: true,
      repositories: [{ id: "https://example/repo.git", label: "repo" }],
      sessionSecrets: [{ id: "slot-1", label: "Token" }],
      storageCredentials: [{ id: "connector-1", label: "Storage" }],
    });

    expect(snapshot.steps.map((step) => step.id)).toEqual([
      "resourceClass",
      "image",
      "repositories",
      "sessionSecrets",
      "storageCredentials",
    ]);
  });

  it("returns no steps when nothing needs attention", () => {
    expect(buildSessionLaunchSnapshot(emptyInput).steps).toEqual([]);
  });
});

describe("withExpiredConnectorsSkipped", () => {
  it("skips only connectors that are still expired", () => {
    const expired = connector({ expires_at: "2020-01-01T00:00:00Z" });
    const current = connector({
      id: "current",
      expires_at: "2999-01-01T00:00:00Z",
    });

    const next = withExpiredConnectorsSkipped([expired, current]);

    expect(next[0]).toMatchObject({ active: false, skip: true });
    expect(next[1]).toMatchObject({ active: true, skip: false });
  });
});

describe("withCredentialsSkipped", () => {
  it("skips only connectors that still need credentials", () => {
    const missing = connector({
      id: "missing",
      sensitiveFieldValues: { token: "" },
    });
    const provided = connector({
      id: "provided",
      sensitiveFieldValues: { token: "saved-secret" },
    });

    const next = withCredentialsSkipped([missing, provided]);

    expect(next[0]).toMatchObject({
      active: false,
      saveCredentials: false,
      skip: true,
    });
    expect(next[1]).toMatchObject({ active: true, skip: false });
  });
});

describe("applyLaunchSkips", () => {
  it("skips expired connectors and unfinished credentials for those steps", () => {
    const expired = connector({
      id: "expired",
      expires_at: "2020-01-01T00:00:00Z",
    });
    const missing = connector({
      id: "missing",
      sensitiveFieldValues: { token: "" },
    });
    const provided = connector({
      id: "provided",
      sensitiveFieldValues: { token: "saved-secret" },
    });

    const next = applyLaunchSkips(
      [expired, missing, provided],
      ["expiredDataConnectors", "storageCredentials"],
    );

    expect(next[0]).toMatchObject({ active: false, skip: true });
    expect(next[1]).toMatchObject({
      active: false,
      saveCredentials: false,
      skip: true,
    });
    expect(next[2]).toMatchObject({ active: true, skip: false });
  });

  it("leaves credential connectors unchanged when that step is not skipped", () => {
    const missing = connector({
      id: "missing",
      sensitiveFieldValues: { token: "" },
    });

    const next = applyLaunchSkips([missing], ["expiredDataConnectors"]);

    expect(next[0]).toBe(missing);
  });
});

describe("resolved prerequisite counts", () => {
  it("counts repositories, connectors, and secrets that are already resolved", () => {
    const items = [
      { id: "pending", label: "Pending" },
      { id: "ready", label: "Ready" },
    ];
    const repositories = [
      repositoryNeedingPush(),
      {
        ...repositoryNeedingPush(),
        url: "https://gitlab.example.com/group/ready-repo.git",
        data: {
          ...repositoryNeedingPush().data,
          connection: {
            id: "connection-2",
            provider_id: "gitlab",
            status: "connected" as const,
          },
        },
      },
    ];

    expect(
      countResolvedRepositories(
        [
          { id: repositoryNeedingPush().url, label: "Pending" },
          {
            id: "https://gitlab.example.com/group/ready-repo.git",
            label: "Ready",
          },
        ],
        repositories,
        true,
      ),
    ).toBe(1);
    expect(
      countResolvedConnectors(
        items,
        [
          connector({ id: "pending", sensitiveFieldValues: { token: "" } }),
          connector({
            id: "ready",
            sensitiveFieldValues: { token: "saved-secret" },
          }),
        ],
        (config) => Object.values(config.sensitiveFieldValues).includes(""),
      ),
    ).toBe(1);
    expect(
      countResolvedSecrets(items, [
        {
          secretId: null,
          secretSlot: { id: "pending", name: "Pending" },
        } as SessionSecretSlotWithSecret,
        {
          secretId: "secret-1",
          secretSlot: { id: "ready", name: "Ready" },
        } as SessionSecretSlotWithSecret,
      ]),
    ).toBe(1);
  });
});

describe("countResolvedSharedStep", () => {
  const progress = {
    dataConnectors: [
      connector({ id: "missing", sensitiveFieldValues: { token: "" } }),
      connector({ id: "ready", sensitiveFieldValues: { token: "saved" } }),
    ],
    hasWritePermission: true,
    repositories: [] as GetRepositoriesApiResponse[],
    sessionSecretSlotsWithSecrets: [],
    skipped: false,
  };

  it("counts a skipped step as resolved", () => {
    expect(
      countResolvedSharedStep(
        {
          id: "repositories",
          items: [{ id: "https://example/repo.git", label: "repo" }],
        },
        { ...progress, skipped: true },
      ),
    ).toBe(1);
  });

  it("counts storage credentials that no longer need attention", () => {
    expect(
      countResolvedSharedStep(
        {
          id: "storageCredentials",
          items: [
            { id: "missing", label: "Missing" },
            { id: "ready", label: "Ready" },
          ],
        },
        progress,
      ),
    ).toBe(1);
  });
});

describe("solved connector status", () => {
  it("does not count a repository or connector that is missing from the latest data as resolved", () => {
    expect(
      countResolvedRepositories(
        [{ id: "https://example.com/missing.git", label: "Missing" }],
        [],
        true,
      ),
    ).toBe(0);
    expect(
      countResolvedConnectors(
        [{ id: "missing", label: "Missing" }],
        [],
        () => false,
      ),
    ).toBe(0);
  });

  it("keeps typed connector values when server fields change", () => {
    const current = connector({
      id: "kept",
      sensitiveFieldValues: { token: "typed" },
    });
    current.skip = true;
    const incoming = connector({
      id: "kept",
      expires_at: "2000-01-01T00:00:00Z",
    });
    incoming.savedCredentialFields = ["token"];
    const merged = mergeConnectorServerFields([current], [incoming]);

    expect(merged[0]).toMatchObject({
      skip: true,
      savedCredentialFields: ["token"],
      sensitiveFieldValues: { token: "typed" },
    });
    expect(merged[0]?.dataConnector.expires_at).toBe("2000-01-01T00:00:00Z");
  });
});

describe("sessionLaunchSnapshotInput", () => {
  it("waits for the remote pool check on a normal launch", () => {
    expect(
      sessionLaunchSnapshotInput(
        snapshotSource({ remotePoolAttentionSettled: false }),
      ),
    ).toBeNull();
  });

  it("does not wait for the remote pool check when a resource class must already be chosen", () => {
    const custom = sessionLaunchSnapshotInput(
      snapshotSource({
        isCustomLaunch: true,
        remotePoolAttentionSettled: false,
      }),
    );
    const unavailable = sessionLaunchSnapshotInput(
      snapshotSource({
        launcherClassAvailable: false,
        remotePoolAttentionSettled: false,
      }),
    );

    expect(custom?.resourceClassRequired).toBe(true);
    expect(unavailable?.resourceClassRequired).toBe(true);
  });

  it("requires a resource class only when the remote pool needs attention", () => {
    const problem = sessionLaunchSnapshotInput(
      snapshotSource({ remotePoolAttention: true }),
    );
    const healthy = sessionLaunchSnapshotInput(
      snapshotSource({ remotePoolAttention: false }),
    );

    expect(problem?.resourceClassRequired).toBe(true);
    expect(healthy?.resourceClassRequired).toBe(false);
  });

  it("returns null until the launch data has settled", () => {
    expect(
      sessionLaunchSnapshotInput(snapshotSource({ settled: false })),
    ).toBeNull();
    expect(
      sessionLaunchSnapshotInput(snapshotSource({ dataConnectors: undefined })),
    ).toBeNull();
    expect(
      sessionLaunchSnapshotInput(
        snapshotSource({ launcherResourcesError: new Error("unavailable") }),
      ),
    ).toBeNull();
  });

  it("includes an inaccessible external image and omits an accessible one", () => {
    const blocked = sessionLaunchSnapshotInput(
      snapshotSource({
        containerImage: "registry.example/app:1",
        isExternalImageEnvironment: true,
        sessionImageAccessible: false,
      }),
    );
    const ready = sessionLaunchSnapshotInput(
      snapshotSource({
        isExternalImageEnvironment: true,
        sessionImageAccessible: true,
      }),
    );

    expect(blocked?.imageRequired).toBe(true);
    expect(blocked?.imageLabel).toBe("registry.example/app:1");
    expect(ready?.imageRequired).toBe(false);
  });

  it("includes a repository that needs push access only for a writer", () => {
    const repositories = [repositoryNeedingPush()];

    const writer = sessionLaunchSnapshotInput(
      snapshotSource({ hasWritePermission: true, repositories }),
    );
    const reader = sessionLaunchSnapshotInput(
      snapshotSource({ hasWritePermission: false, repositories }),
    );

    expect(writer?.repositories).toEqual([
      {
        id: "https://gitlab.example.com/group/push-repo.git",
        label: "push-repo",
      },
    ]);
    expect(reader?.repositories).toEqual([]);
  });

  it("includes ssh, missing secrets, and connectors that still need credentials", () => {
    const input = sessionLaunchSnapshotInput(
      snapshotSource({
        dataConnectors: [
          connector({ id: "storage", sensitiveFieldValues: { token: "" } }),
        ],
        launcher: sshLauncher(),
        sessionSecretSlotsWithSecrets: [
          {
            secretId: null,
            secretSlot: { id: "slot-1", name: "Token" },
          } as SessionSecretSlotWithSecret,
          {
            secretId: "secret-1",
            secretSlot: { id: "slot-2", name: "Ready" },
          } as SessionSecretSlotWithSecret,
        ],
        sshKeys: [],
      }),
    );

    expect(input?.sshRequired).toBe(true);
    expect(input?.sessionSecrets).toEqual([{ id: "slot-1", label: "Token" }]);
    expect(input?.storageCredentials).toEqual([
      { id: "storage", label: "storage" },
    ]);
  });
});

function snapshotSource(
  overrides: Partial<SessionLaunchSnapshotSource> = {},
): SessionLaunchSnapshotSource {
  return {
    containerImage: "image:latest",
    dataConnectors: [],
    hasWritePermission: false,
    isCustomLaunch: false,
    isExternalImageEnvironment: false,
    launcher: { environment: {} } as SessionLauncher,
    launcherClassAvailable: true,
    launcherResourcesError: null,
    remotePoolAttention: false,
    remotePoolAttentionSettled: true,
    repositories: [],
    sessionImageAccessible: true,
    sessionSecretSlotsWithSecrets: [],
    settled: true,
    sshKeys: [],
    ...overrides,
  };
}

function sshLauncher(): SessionLauncher {
  return {
    environment: {
      build_parameters: { frontend_variant: "ssh" },
    },
  } as SessionLauncher;
}

function repositoryNeedingPush(): GetRepositoriesApiResponse & {
  data: NonNullable<GetRepositoriesApiResponse["data"]>;
} {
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
        visibility: "public",
      },
    },
    error: false,
    url: "https://gitlab.example.com/group/push-repo.git",
  };
}

function connector({
  id = "expired",
  expires_at = "2999-01-01T00:00:00Z",
  sensitiveFieldValues = {},
}: {
  id?: string;
  expires_at?: string;
  sensitiveFieldValues?: Record<string, string>;
}): SessionStartDataConnectorConfiguration {
  return {
    active: true,
    dataConnector: {
      id,
      name: id,
      expires_at,
    },
    saveCredentials: false,
    savedCredentialFields: [],
    sensitiveFieldDefinitions: [],
    sensitiveFieldValues,
    skip: false,
    touched: false,
  } as unknown as SessionStartDataConnectorConfiguration;
}
