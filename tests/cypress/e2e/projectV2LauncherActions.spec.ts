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

import fixtures from "../support/renkulab-fixtures";

const PROJECT_PATH = "/p/user1-uuid/test-2-v2-project";
const PROJECT_ID = "THEPROJECTULID26CHARACTERS";

function setupProjectSessionsPage({
  launchersFixture = "projectV2/session-launchers.json",
  permissionsFixture,
}: {
  launchersFixture?: string;
  permissionsFixture?: string;
} = {}) {
  fixtures
    .config()
    .versions()
    .userTest()
    .dataServicesUser({
      response: {
        id: "user1-uuid",
        username: "user-1",
        email: "user1@email.com",
      },
    })
    .projects()
    .readGroupV2Namespace({ groupSlug: "user1-uuid" })
    .landingUserProjects()
    .readProjectV2()
    .readProjectV2WithoutDocumentation()
    .getStorageSchema({ fixture: "cloudStorage/storage-schema-s3.json" })
    .listProjectV2Members()
    .sessionLaunchers({ fixture: launchersFixture })
    .sessionServersEmptyV2()
    .sessionImage()
    .resourcePoolsTest()
    .getResourceClass()
    .getRepositoryMetadata({
      repositoryUrl: "https://domain.name/repo1.git",
    })
    .getRepositoryMetadata({
      repositoryUrl: "https://domain.name/repo2.git",
    })
    .sessionLauncherDataConnectors()
    .sessionLauncherSecrets()
    .listProjectDataConnectors({
      fixture: "dataConnector/empty-list.json",
    })
    .sessionSecretSlots({
      fixture: "projectV2SessionSecrets/empty_list.json",
    })
    .sessionSecrets({
      fixture: "projectV2SessionSecrets/empty_list.json",
    });

  if (permissionsFixture) {
    fixtures.getProjectV2Permissions({
      fixture: permissionsFixture,
    });
  }
}

function visitProjectSessions() {
  cy.visit(PROJECT_PATH);
  cy.wait("@readProjectV2WithoutDocumentation");
  cy.wait("@sessionLaunchers");
}

function withinFirstSessionLauncher(
  callback: () => void,
  emptySessions = true,
) {
  if (emptySessions) cy.wait("@sessionServersEmptyV2");

  cy.getDataCy("session-launcher-item").first().within(callback);
}

function assertLaunchButtonShowsText(text: string) {
  cy.getDataCy("start-session-button").should("contain.text", text);
}

function assertLaunchButtonShowsLaunch() {
  assertLaunchButtonShowsText("Launch");
}

function openDropdownMenu() {
  cy.getDataCy("button-with-menu-dropdown").click();
}

function assertDropdownHasItems() {
  cy.get(".dropdown-menu.show .dropdown-item").should("have.length.gte", 1);
}

function openDropdownAndAssertNotEmpty() {
  openDropdownMenu();
  assertDropdownHasItems();
}

function assertLaunchButtonDisabled() {
  cy.getDataCy("start-session-button").should(
    "have.attr",
    "aria-disabled",
    "true",
  );
}

function setupRunningSessionOnLauncher(launcherId: string) {
  cy.fixture("sessions/sessionsV2.json").then((sessions) => {
    cy.intercept("GET", "/api/data/sessions*", {
      body: [
        {
          ...sessions[0],
          launcher_id: launcherId,
        },
      ],
    }).as("getSessionsV2");
    cy.reload();
    cy.wait("@sessionLaunchers");
    cy.wait("@getSessionsV2");
  });
}

function setupBuildLauncherIntercept() {
  cy.fixture("projectV2/session-launchers-build.json").then((launchers) => {
    const launcher = launchers[0];
    cy.intercept("GET", "/api/data/projects/*/session_launchers", {
      body: launchers,
    }).as("sessionLaunchers");
    cy.intercept(
      "GET",
      `/api/data/environments/${launcher.environment.id}/builds`,
      {
        body: [
          {
            id: "build-in-progress",
            status: "in_progress",
            created_at: "2024-05-23T09:59:59Z",
          },
        ],
      },
    ).as("environmentBuilds");
  });
}

function clickDropdownMenuIfPresent() {
  cy.getDataCy("button-with-menu-dropdown").then(($toggle) => {
    if ($toggle.length > 0) {
      cy.wrap($toggle).click();
      assertDropdownHasItems();
    }
  });
}

function clickSubmitJobButton() {
  cy.getDataCy("submit-job-button").should("contain.text", "Submit").click();
}

function assertSubmitJobButtonEnabled() {
  cy.getDataCy("submit-job-button").should("not.be.disabled");
}

function assertOlderImageLaunchTooltipInPanel() {
  cy.get(".offcanvas.show")
    .find("[data-cy=start-session-button]")
    .should("be.visible")
    .trigger("mouseover");

  cy.getDataCy("start-session-tooltip").should("contain.text", "older image");
}

function openFirstLauncherPanel() {
  cy.getDataCy("session-launcher-item").first().click();
}

function setupOldImageBuildIntercept() {
  cy.fixture("projectV2/session-launchers-build.json").then((launchers) => {
    const launcher = launchers[0];
    cy.intercept("GET", "/api/data/projects/*/session_launchers", {
      body: launchers,
    }).as("sessionLaunchers");
    cy.intercept(
      "GET",
      `/api/data/environments/${launcher.environment.id}/builds`,
      {
        body: [
          {
            id: "build-in-progress",
            status: "in_progress",
            created_at: "2024-05-23T09:59:59Z",
          },
          {
            id: "build-old-success",
            status: "succeeded",
            created_at: "2024-05-22T09:59:59Z",
            result: { completed_at: "2024-05-22T10:59:59Z" },
          },
        ],
      },
    ).as("environmentBuilds");
  });
}

function revisitProjectSessions() {
  visitProjectSessions();
  cy.wait("@sessionServersEmptyV2");
  cy.wait("@getProjectV2Permissions");
}

function openSubmitJob() {
  withinFirstSessionLauncher(clickSubmitJobButton, false);
  cy.getDataCy("submit-job-submission-id-input")
    .should("not.have.value", "")
    .invoke("val")
    .as("submissionId");
}

function submitJobAndSeeItListed(
  clickSubmit: () => void,
  assertRequest?: (body: {
    data_connectors_overrides?: Array<Record<string, unknown>>;
    launcher_id: string;
    submission_id: string;
  }) => void,
) {
  cy.get("@submissionId").then((submissionId) => {
    cy.fixture("sessions/sessionV2.json").then((session) => {
      let launcherId = "";
      cy.intercept("POST", "/api/data/sessions", (req) => {
        launcherId = req.body.launcher_id;
        expect(req.body.submission_id).to.equal(submissionId);
        assertRequest?.(req.body);
        req.reply({
          body: {
            ...session,
            launcher_id: req.body.launcher_id,
            project_id: PROJECT_ID,
            session_type: "non-interactive",
            submission_id: submissionId,
          },
        });
      }).as("createSession");
      cy.intercept({ method: "GET", pathname: "/api/data/sessions" }, (req) => {
        req.reply({
          body: [
            {
              ...session,
              launcher_id: launcherId,
              project_id: PROJECT_ID,
              session_type: "non-interactive",
              submission_id: submissionId,
            },
          ],
        });
      }).as("getSessionsAfterSubmit");
      clickSubmit();
      cy.wait("@createSession");
      cy.getDataCy("submit-job-modal").should("not.exist");
      cy.getDataCy("prerequisites-wizard").should("not.exist");
      cy.getDataCy("job-submission-id").should(
        "contain.text",
        String(submissionId),
      );
    });
  });
}

function fillStorageCredentials(saveCredentials: boolean) {
  cy.getDataCy("job-data-connector-credentials-modal")
    .find('[name="access_key_id"]')
    .type("access key");
  cy.getDataCy("job-data-connector-credentials-modal")
    .find('[name="secret_access_key"]')
    .type("secret key");
  if (saveCredentials) {
    cy.get('[name="saveCredentials"]:visible').first().click();
  }
  cy.getDataCy("job-data-connector-credentials-modal")
    .contains("button:visible", "Test connection")
    .click();
  cy.wait("@testCloudStorage");
}

function setupRunningJob() {
  cy.intercept("GET", "/api/data/sessions*", {
    body: [
      {
        name: "job-run-1",
        project_id: "01HYJE5FR1JV4CWFMBFJQFQ4RM",
        launcher_id: "01HYJE99XEKWNKPYN8WRB6QA9Z",
        session_type: "non-interactive",
        status: { state: "running" },
      },
    ],
  }).as("getSessionsV2");
  cy.reload();
  cy.wait("@sessionLaunchers");
  cy.wait("@getSessionsV2");
}

describe("launcher card actions", () => {
  describe("session launcher", () => {
    beforeEach(() => {
      setupProjectSessionsPage();
      visitProjectSessions();
    });

    it("shows launch on card", () => {
      withinFirstSessionLauncher(assertLaunchButtonShowsLaunch);
    });

    it("shows custom launch in dropdown", () => {
      withinFirstSessionLauncher(openDropdownMenu);
      cy.getDataCy("start-custom-session-button").should(
        "contain.text",
        "Custom launch",
      );
    });

    it("never shows an empty dropdown menu", () => {
      withinFirstSessionLauncher(openDropdownAndAssertNotEmpty);
    });

    it("disables launch when a session is already running", () => {
      setupRunningSessionOnLauncher("01HYJE99XEKWNKPYN8WRB6QA8Z");
      withinFirstSessionLauncher(assertLaunchButtonDisabled, false);
    });

    it("shows launch when build is in progress but container image is accessible", () => {
      fixtures.getProjectV2Permissions();
      setupBuildLauncherIntercept();

      cy.intercept("GET", "/api/data/sessions/images?image_url=*", {
        body: { accessible: true },
      }).as("sessionImage");

      withinFirstSessionLauncher(assertLaunchButtonShowsLaunch);
    });

    it("does not show an empty dropdown when launch is unavailable during build", () => {
      setupBuildLauncherIntercept();

      cy.intercept("GET", "/api/data/sessions/images?image_url=*", {
        body: { accessible: false },
      }).as("sessionImage");

      withinFirstSessionLauncher(clickDropdownMenuIfPresent);
    });
  });

  describe("job launcher", () => {
    beforeEach(() => {
      setupProjectSessionsPage({
        launchersFixture: "projectV2/session-launchers-job.json",
        permissionsFixture: "projectV2/projectV2-permissions-editor.json",
      });
      visitProjectSessions();
      cy.wait("@getProjectV2Permissions");
    });

    it("opens submit job modal from card", () => {
      withinFirstSessionLauncher(clickSubmitJobButton);
      cy.getDataCy("submit-job-modal").should("be.visible");
      cy.getDataCy("submit-job-confirm-button").should(
        "contain.text",
        "Submit job",
      );
    });

    it("allows submit when a job is already running", () => {
      setupRunningJob();
      withinFirstSessionLauncher(assertSubmitJobButtonEnabled, false);
    });
  });
});

describe("submit a job", () => {
  beforeEach(() => {
    setupProjectSessionsPage({
      launchersFixture: "projectV2/session-launchers-job.json",
      permissionsFixture: "projectV2/projectV2-permissions-editor.json",
    });
    visitProjectSessions();
    cy.wait("@sessionServersEmptyV2");
    cy.wait("@getProjectV2Permissions");
  });

  it("submits from the form when nothing needs attention", () => {
    openSubmitJob();
    cy.getDataCy("submit-job-modal").should("be.visible");
    cy.getDataCy("submit-job-environment").should(
      "contain.text",
      "External image environment",
    );
    cy.getDataCy("submit-job-confirm-button").should("be.enabled");
    submitJobAndSeeItListed(() => {
      cy.getDataCy("submit-job-confirm-button").click();
    });
  });

  it("keeps submit disabled until review is valid", () => {
    openSubmitJob();
    cy.getDataCy("submit-job-confirm-button").should("be.enabled");
    cy.getDataCy("submit-job-submission-id-input").clear();
    cy.getDataCy("submit-job-confirm-button").should("be.disabled");
    cy.getDataCy("submit-job-submission-id-input").type("job-1");
    cy.getDataCy("submit-job-confirm-button").should("be.enabled");
    cy.getDataCy("submit-job-command-input").type("not-json");
    cy.getDataCy("submit-job-confirm-button").should("be.disabled");
  });

  it("keeps submit disabled when no resource class is available", () => {
    cy.intercept("GET", "/api/data/resource_pools*", { body: [] }).as(
      "getResourcePools",
    );
    revisitProjectSessions();
    openSubmitJob();
    cy.getDataCy("submit-job-confirm-button").should("be.disabled");
  });

  it("keeps submit disabled when the environment cannot launch", () => {
    cy.fixture("projectV2/session-launchers-build.json").then((launchers) => {
      const launcher = {
        ...launchers[0],
        launcher_type: "non-interactive",
        name: "Job-build",
      };
      cy.intercept("GET", "/api/data/projects/*/session_launchers", {
        body: [launcher],
      }).as("sessionLaunchers");
      cy.intercept(
        "GET",
        `/api/data/environments/${launcher.environment.id}/builds`,
        {
          body: [
            {
              id: "build-in-progress",
              status: "in_progress",
              created_at: "2024-05-23T09:59:59Z",
            },
          ],
        },
      ).as("environmentBuilds");
    });
    cy.intercept("GET", "/api/data/sessions/images*", {
      body: { accessible: false },
    }).as("sessionImage");
    revisitProjectSessions();
    cy.getDataCy("session-launcher-item")
      .first()
      .within(() => {
        cy.contains("Build in progress").should("be.visible");
        cy.contains("Building for").should("be.visible");
        cy.getDataCy("submit-job-button")
          .should("have.attr", "aria-disabled", "true")
          .click();
      });
    cy.getDataCy("submit-job-modal").should("not.exist");
    cy.getDataCy("prerequisites-wizard").should("not.exist");
  });

  it("shows an old image warning and still allows submit", () => {
    cy.fixture("projectV2/session-launchers-build.json").then((launchers) => {
      const launcher = {
        ...launchers[0],
        launcher_type: "non-interactive",
        name: "Job-build",
      };
      cy.intercept("GET", "/api/data/projects/*/session_launchers", {
        body: [launcher],
      }).as("sessionLaunchers");
      cy.intercept(
        "GET",
        `/api/data/environments/${launcher.environment.id}/builds`,
        {
          body: [
            {
              id: "build-failed",
              status: "failed",
              created_at: "2024-05-24T09:59:59Z",
            },
            {
              id: "build-ok",
              status: "succeeded",
              created_at: "2024-05-23T09:59:59Z",
              result: { completed_at: "2024-05-23T10:00:00Z" },
            },
          ],
        },
      ).as("environmentBuilds");
    });
    revisitProjectSessions();
    openSubmitJob();
    cy.getDataCy("submit-job-old-image-warning").should("be.visible");
    cy.getDataCy("submit-job-command-input").type('["python","main.py"]', {
      parseSpecialCharSequences: false,
    });
    cy.getDataCy("submit-job-confirm-button").should("be.enabled");
  });

  it("shows an inaccessible image warning and still allows submit", () => {
    cy.intercept("GET", "/api/data/sessions/images*", {
      body: { accessible: false },
    }).as("sessionImage");
    revisitProjectSessions();
    openSubmitJob();
    cy.getDataCy("submit-job-inaccessible-image-warning").should("be.visible");
    cy.getDataCy("submit-job-confirm-button").should("be.enabled");
  });

  it("skips repositories that need attention and submits", () => {
    fixtures.getRepositoryMetadata({
      repositoryUrl: "https://domain.name/repo2.git",
      fixture: "repositories/repository-metadata-required.json",
      name: "getRepositoryMetadataRequired",
    });
    revisitProjectSessions();
    openSubmitJob();
    cy.getDataCy("prerequisites-wizard").should("be.visible");
    cy.getDataCy("prerequisites-wizard-step-repositories-panel").should(
      "contain.text",
      "Repositories",
    );
    cy.getDataCy("submit-job-submission-id-input").clear();
    cy.getDataCy("prerequisites-wizard-skip-all-panel").should("be.disabled");
    cy.getDataCy("submit-job-submission-id-input").type("job-1");
    cy.getDataCy("submit-job-submission-id-input")
      .invoke("val")
      .as("submissionId");
    cy.getDataCy("prerequisites-wizard-skip-all-panel").should("be.enabled");
    submitJobAndSeeItListed(() => {
      cy.getDataCy("prerequisites-wizard-skip-all-panel").click();
    });
  });

  it("skips an expired data connector and submits", () => {
    fixtures
      .listProjectDataConnectors()
      .getDataConnector({
        fixture: "dataConnector/data-connector-expired.json",
      })
      .dataConnectorSecrets({
        fixture: "dataConnector/data-connector-secrets-empty.json",
      });
    revisitProjectSessions();
    openSubmitJob();
    cy.getDataCy("session-expired-data-connectors-modal").should("not.exist");
    cy.getDataCy(
      "prerequisites-wizard-step-expiredDataConnectors-panel",
    ).click();
    cy.getDataCy("session-expired-data-connectors-modal").should("be.visible");
    cy.getDataCy("prerequisites-wizard-step-review-panel").click();
    submitJobAndSeeItListed(
      () => {
        cy.getDataCy("prerequisites-wizard-skip-all-panel").click();
      },
      (body) => {
        const override = body.data_connectors_overrides?.[0];
        expect(override?.skip).to.equal(true);
        expect(override?.data_connector_id).to.equal("ULID-1");
      },
    );
  });

  it("skips session secrets and submits", () => {
    fixtures.sessionSecretSlots().sessionSecrets();
    revisitProjectSessions();
    openSubmitJob();
    cy.getDataCy("prerequisites-wizard-step-sessionSecrets-panel").click();
    cy.getDataCy("session-secrets-modal").should("be.visible");
    submitJobAndSeeItListed(() => {
      cy.getDataCy("prerequisites-wizard-submit").click();
    });
  });

  it("submits after providing a session secret", () => {
    fixtures.sessionSecretSlots().sessionSecrets();
    revisitProjectSessions();
    openSubmitJob();
    cy.getDataCy("prerequisites-wizard-step-sessionSecrets-panel").click();
    cy.getDataCy("session-secrets-modal")
      .contains("[data-cy=session-secrets-unready-item]", "Another Secret")
      .should("be.visible")
      .as("unreadySecret");
    cy.get("@unreadySecret")
      .contains("label", "Provide a new secret value")
      .click();
    cy.get("@unreadySecret")
      .contains("label", "Secret value")
      .click()
      .type("my new secret value");
    fixtures
      .patchSessionSecrets({
        fixture: "projectV2SessionSecrets/patch_secrets_with_new_value.json",
      })
      .sessionSecrets({
        fixture: "projectV2SessionSecrets/patched_secrets_with_new_value.json",
        name: "updatedSessionSecrets",
      });
    cy.get("@unreadySecret").contains("button", "Save new secret").click();
    cy.wait("@patchSessionSecrets");
    submitJobAndSeeItListed(() => {
      cy.getDataCy("prerequisites-wizard-submit").click();
    });
  });

  it("submits storage credentials without saving them", () => {
    fixtures
      .testCloudStorage()
      .listProjectDataConnectors()
      .getDataConnector()
      .dataConnectorSecrets({
        fixture: "dataConnector/data-connector-secrets-empty.json",
      });
    revisitProjectSessions();
    openSubmitJob();
    cy.getDataCy("prerequisites-wizard-step-storageCredentials-panel").click();
    fillStorageCredentials(false);
    submitJobAndSeeItListed(
      () => {
        cy.getDataCy("prerequisites-wizard-submit").click();
      },
      (body) => {
        const override = body.data_connectors_overrides?.[0];
        expect(override?.skip).to.equal(false);
        expect(override?.data_connector_id).to.equal("ULID-1");
      },
    );
    cy.contains("Saving credentials").should("not.exist");
  });

  it("saves storage credentials after the wizard closes", () => {
    fixtures
      .testCloudStorage()
      .listProjectDataConnectors()
      .getDataConnector()
      .dataConnectorSecrets({
        dataConnectorId: "ULID-1",
        fixture: "dataConnector/data-connector-secrets-empty.json",
      })
      .patchDataConnectorSecrets({
        dataConnectorId: "ULID-1",
        content: [
          { name: "access_key_id", value: "access key" },
          { name: "secret_access_key", value: "secret key" },
        ],
      });
    revisitProjectSessions();
    openSubmitJob();
    cy.getDataCy("prerequisites-wizard-step-storageCredentials-panel").click();
    fillStorageCredentials(true);
    submitJobAndSeeItListed(
      () => {
        cy.getDataCy("prerequisites-wizard-submit").click();
        cy.contains("Saving credentials").should("be.visible");
        cy.wait("@patchDataConnectorSecrets");
      },
      (body) => {
        expect(body.data_connectors_overrides ?? []).to.have.length(0);
      },
    );
  });

  it("returns to the wizard when saving credentials fails", () => {
    fixtures
      .testCloudStorage()
      .listProjectDataConnectors()
      .getDataConnector()
      .dataConnectorSecrets({
        dataConnectorId: "ULID-1",
        fixture: "dataConnector/data-connector-secrets-empty.json",
      });
    cy.intercept("PATCH", "/api/data/data_connectors/ULID-1/secrets", {
      statusCode: 500,
      body: { error: { message: "Could not save credentials" } },
      delay: 500,
    }).as("patchDataConnectorSecretsFailed");
    let posted = false;
    cy.intercept("POST", "/api/data/sessions", () => {
      posted = true;
    }).as("createSession");
    revisitProjectSessions();
    openSubmitJob();
    cy.getDataCy("prerequisites-wizard-step-storageCredentials-panel").click();
    fillStorageCredentials(true);
    cy.getDataCy("prerequisites-wizard-submit").click();
    cy.contains("Saving credentials").should("be.visible");
    cy.wait("@patchDataConnectorSecretsFailed");
    cy.getDataCy("prerequisites-wizard").should("be.visible");
    cy.getDataCy("credential-save-error").should("be.visible");
    cy.contains("Saving credentials").should("not.exist");
    cy.then(() => {
      expect(posted).to.equal(false);
    });
  });

  it("skips a data connector that still needs credentials", () => {
    fixtures
      .listProjectDataConnectors()
      .getDataConnector()
      .dataConnectorSecrets({
        fixture: "dataConnector/data-connector-secrets-empty.json",
      });
    revisitProjectSessions();
    openSubmitJob();
    cy.getDataCy("prerequisites-wizard-step-storageCredentials-panel").should(
      "contain.text",
      "Storage credentials",
    );
    submitJobAndSeeItListed(
      () => {
        cy.getDataCy("prerequisites-wizard-skip-all-panel").click();
      },
      (body) => {
        expect(body.data_connectors_overrides?.[0]?.skip).to.equal(true);
      },
    );
  });

  it("submits from the form when credentials are already saved", () => {
    fixtures
      .listProjectDataConnectors()
      .getDataConnector()
      .dataConnectorSecrets();
    revisitProjectSessions();
    openSubmitJob();
    cy.getDataCy("submit-job-modal").should("be.visible");
    cy.getDataCy("prerequisites-wizard").should("not.exist");
    submitJobAndSeeItListed(
      () => {
        cy.getDataCy("submit-job-confirm-button").click();
      },
      (body) => {
        expect(body.data_connectors_overrides ?? []).to.have.length(0);
      },
    );
  });

  it("asks for credentials that are only partly saved", () => {
    fixtures
      .testCloudStorage()
      .listProjectDataConnectors()
      .getDataConnector()
      .dataConnectorSecrets({
        fixture: "dataConnector/data-connector-secrets-partial.json",
      });
    revisitProjectSessions();
    openSubmitJob();
    cy.getDataCy("prerequisites-wizard-step-storageCredentials-panel").click();
    cy.getDataCy("job-data-connector-credentials-modal").should("be.visible");
    fillStorageCredentials(false);
    submitJobAndSeeItListed(() => {
      cy.getDataCy("prerequisites-wizard-submit").click();
    });
  });

  it("lists every missing prerequisite, navigates without submitting, then skip-all submits", () => {
    fixtures
      .getRepositoryMetadata({
        repositoryUrl: "https://domain.name/repo1.git",
        fixture: "repositories/repository-metadata-required.json",
        name: "getRepositoryMetadataRequired",
      })
      .listProjectDataConnectors()
      .getDataConnector({
        fixture: "dataConnector/data-connector-expired.json",
      })
      .dataConnectorSecrets({
        fixture: "dataConnector/data-connector-secrets-empty.json",
      })
      .sessionSecretSlots()
      .sessionSecrets({
        fixture: "projectV2SessionSecrets/empty_list.json",
      });
    cy.intercept("POST", "/api/data/sessions", () => {
      throw new Error("Navigating the wizard must not submit the job.");
    }).as("createSessionBlocked");
    revisitProjectSessions();
    openSubmitJob();
    cy.getDataCy("prerequisites-wizard").should("be.visible");
    [
      "Review job",
      "Repositories",
      "Expired data connectors",
      "Session secrets",
    ].forEach((label) => {
      cy.getDataCy("prerequisites-wizard-panel").should("contain.text", label);
    });
    cy.getDataCy("prerequisites-wizard-step-sessionSecrets-panel").click();
    cy.getDataCy("session-secrets-modal").should("be.visible");
    cy.getDataCy("prerequisites-wizard-step-review-panel").click();
    cy.get("@createSessionBlocked.all").should("have.length", 0);
    submitJobAndSeeItListed(() => {
      cy.getDataCy("prerequisites-wizard-skip-all-panel").click();
    });
  });

  it("keeps the dialog open when the post fails", () => {
    cy.intercept("POST", "/api/data/sessions", {
      statusCode: 500,
      body: { error: { message: "Unable to submit job" } },
    }).as("createSessionFailed");
    openSubmitJob();
    cy.getDataCy("submit-job-confirm-button").should("be.enabled").click();
    cy.wait("@createSessionFailed");
    cy.getDataCy("submit-job-modal").should("be.visible");
    cy.getDataCy("submit-job-modal").find(".alert").should("be.visible");
  });

  it("shows a permissions error and blocks submit", () => {
    cy.intercept("GET", "/api/data/projects/*/permissions", {
      statusCode: 500,
      body: {},
    }).as("getProjectV2Permissions");
    revisitProjectSessions();
    withinFirstSessionLauncher(clickSubmitJobButton, false);
    cy.getDataCy("submit-job-modal").find(".alert").should("be.visible");
    cy.getDataCy("submit-job-confirm-button").should("be.disabled");
  });

  it("shows a launcher resources error and blocks submit", () => {
    cy.intercept("GET", "/api/data/session_launchers/*/data_connectors", {
      statusCode: 500,
      body: {},
    }).as("sessionLauncherDataConnectors");
    revisitProjectSessions();
    withinFirstSessionLauncher(clickSubmitJobButton, false);
    cy.getDataCy("submit-job-modal").find(".alert").should("be.visible");
    cy.getDataCy("submit-job-confirm-button").should("be.disabled");
  });
});

describe("read-only user on job launcher", () => {
  beforeEach(() => {
    setupProjectSessionsPage({
      launchersFixture: "projectV2/session-launchers-job.json",
      permissionsFixture: "projectV2/projectV2-permissions-viewer.json",
    });
    visitProjectSessions();
    cy.wait("@sessionServersEmptyV2");
    cy.wait("@getProjectV2Permissions");
  });

  it("shows submit only without management dropdown", () => {
    cy.getDataCy("session-launcher-item")
      .first()
      .within(() => {
        assertSubmitJobButtonEnabled();
        cy.getDataCy("button-with-menu-dropdown").should("not.exist");
      });
  });
});

describe("launcher panel actions", () => {
  it("shows force launch on main button for inaccessible external image", () => {
    fixtures
      .config()
      .versions()
      .userTest()
      .dataServicesUser({
        response: {
          id: "user1-uuid",
          username: "user-1",
          email: "user1@email.com",
        },
      })
      .projects()
      .readGroupV2Namespace({ groupSlug: "user1-uuid" })
      .landingUserProjects()
      .readProjectV2()
      .readProjectV2WithoutDocumentation()
      .getStorageSchema({ fixture: "cloudStorage/storage-schema-s3.json" })
      .listProjectV2Members()
      .sessionServersEmptyV2()
      .resourcePoolsTest()
      .getResourceClass()
      .getRepositoryMetadata({
        repositoryUrl: "https://domain.name/repo1.git",
      })
      .sessionSecretSlots({
        fixture: "projectV2SessionSecrets/empty_list.json",
      })
      .sessionSecrets({
        fixture: "projectV2SessionSecrets/empty_list.json",
      });

    cy.fixture("projectV2/session-launchers.json").then((launchers) => {
      const launcher = {
        ...launchers[0],
        environment: {
          ...launchers[0].environment,
          environment_image_source: "image",
        },
      };
      cy.intercept("GET", "/api/data/projects/*/session_launchers", {
        body: [launcher],
      }).as("sessionLaunchers");
    });

    cy.intercept("GET", "/api/data/sessions/images?image_url=*", {
      body: { accessible: false },
    }).as("sessionImage");

    cy.visit(PROJECT_PATH);
    cy.wait("@readProjectV2WithoutDocumentation");
    cy.wait("@sessionLaunchers");
    cy.wait("@sessionImage");

    cy.getDataCy("session-launcher-item").first().click();
    cy.getDataCy("start-session-button").should("contain.text", "Force launch");
  });

  it("shows launch in panel when build is in progress but container image is accessible", () => {
    fixtures.getProjectV2Permissions();
    setupProjectSessionsPage();
    setupBuildLauncherIntercept();

    cy.intercept("GET", "/api/data/sessions/images?image_url=*", {
      body: {
        accessible: true,
        platforms: [
          {
            architecture: "amd64",
            os: "linux",
          },
          {
            architecture: "arm64",
            os: "linux",
          },
        ],
      },
    }).as("sessionImage");

    visitProjectSessions();
    openFirstLauncherPanel();
    cy.getDataCy("start-session-button").should("contain.text", "Launch");
  });

  it("shows older image tooltip on launch button in panel", () => {
    fixtures.getProjectV2Permissions();
    setupProjectSessionsPage({
      launchersFixture: "projectV2/session-launchers-build.json",
    });
    setupOldImageBuildIntercept();

    cy.intercept("GET", "/api/data/sessions/images?image_url=*", {
      body: { accessible: true },
    }).as("sessionImage");

    visitProjectSessions();
    cy.wait("@getProjectV2Permissions");
    cy.wait("@environmentBuilds");
    cy.wait("@sessionImage");
    openFirstLauncherPanel();
    assertOlderImageLaunchTooltipInPanel();
  });

  it("shows submit only in read-only job launcher panel", () => {
    setupProjectSessionsPage({
      launchersFixture: "projectV2/session-launchers-job.json",
      permissionsFixture: "projectV2/projectV2-permissions-viewer.json",
    });
    visitProjectSessions();
    cy.wait("@sessionServersEmptyV2");
    cy.wait("@getProjectV2Permissions");
    assertSubmitJobButtonEnabled();
    cy.getDataCy("job-button-with-menu-dropdown").should("not.exist");
  });

  it("shows submit only in job launcher panel", () => {
    setupProjectSessionsPage({
      launchersFixture: "projectV2/session-launchers-job.json",
    });
    visitProjectSessions();

    cy.getDataCy("session-launcher-item").first().click();
    cy.getDataCy("submit-job-button").should("be.visible");
    cy.getDataCy("job-button-with-menu-dropdown").should("not.exist");
  });
});
