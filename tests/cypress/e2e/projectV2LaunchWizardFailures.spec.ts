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

/**
 * Failure and edge cases of the launch (session) and submit (job) wizards:
 * save failures, steps that stay listed once resolved, refetch on window focus,
 * resource class validation, image access and connection tests in progress.
 */

const PROJECT_PATH = "/p/user1-uuid/test-2-v2-project";
const SESSION_LAUNCHER_ID = "01HYJE99XEKWNKPYN8WRB6QA8Z";
const CUSTOM_LAUNCH_SEARCH = "?renku_custom_launch=1";

function setupProject({
  launchersFixture = "projectV2/session-launchers.json",
}: { launchersFixture?: string } = {}) {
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
    .getProjectV2Permissions({
      fixture: "projectV2/projectV2-permissions-editor.json",
    })
    .getStorageSchema({ fixture: "cloudStorage/storage-schema-s3.json" })
    .listProjectV2Members()
    .sessionLaunchers({ fixture: launchersFixture })
    .sessionServersEmptyV2()
    .sessionImage()
    .resourcePoolsTest()
    .getResourceClass()
    .environments()
    .getRepositoryMetadata({ repositoryUrl: "https://domain.name/repo1.git" })
    .getRepositoryMetadata({ repositoryUrl: "https://domain.name/repo2.git" })
    .sessionLauncherDataConnectors()
    .sessionLauncherSecrets()
    .listProjectDataConnectors({ fixture: "dataConnector/empty-list.json" })
    .sessionSecretSlots({ fixture: "projectV2SessionSecrets/empty_list.json" })
    .sessionSecrets({ fixture: "projectV2SessionSecrets/empty_list.json" });
  cy.intercept("GET", "/api/data/user/ssh_keys", { body: [] }).as(
    "getUserSshKeys",
  );
}

function visitStartPage(search = "") {
  cy.visit(`${PROJECT_PATH}/sessions/${SESSION_LAUNCHER_ID}/start${search}`);
  cy.get("[data-cy=prerequisites-wizard]", { timeout: 20000 }).should(
    "be.visible",
  );
}

function visitProjectPage() {
  cy.visit(PROJECT_PATH);
  cy.wait("@readProjectV2WithoutDocumentation", { timeout: 20000 });
  cy.wait("@sessionLaunchers", { timeout: 20000 });
  cy.wait("@sessionServersEmptyV2", { timeout: 20000 });
  cy.wait("@getProjectV2Permissions", { timeout: 20000 });
}

function openSubmitJob() {
  cy.getDataCy("session-launcher-item")
    .first()
    .within(() => {
      cy.getDataCy("submit-job-button").click();
    });
  cy.getDataCy("submit-job-submission-id-input").should("not.have.value", "");
}

/** Counts the POST requests that create a session or a job. */
function interceptCreateSession() {
  const state = { posted: 0 };
  fixtures.getSessionsV2({ fixture: "sessions/sessionsV2.json" });
  cy.fixture("sessions/sessionV2.json").then((session) => {
    cy.intercept("POST", "/api/data/sessions", (req) => {
      state.posted += 1;
      req.reply({ body: session });
    }).as("createSession");
  });
  return state;
}

function stepAriaLabel(stepId: string) {
  return cy
    .getDataCy(`prerequisites-wizard-step-${stepId}-panel`)
    .should("have.attr", "aria-label");
}

function interceptDataConnectorWithCredentials() {
  fixtures
    .testCloudStorage()
    .listProjectDataConnectors()
    .getDataConnector()
    .dataConnectorSecrets({
      dataConnectorId: "ULID-1",
      fixture: "dataConnector/data-connector-secrets-empty.json",
    });
}

function fillStorageCredentials(
  dataCy:
    | "session-data-connector-credentials-modal"
    | "job-data-connector-credentials-modal",
  { save }: { save: boolean },
) {
  cy.getDataCy(dataCy).find('[name="access_key_id"]').type("access key");
  cy.getDataCy(dataCy).find('[name="secret_access_key"]').type("secret key");
  if (save) {
    cy.get('[name="saveCredentials"]:visible').first().click();
  }
  cy.getDataCy(dataCy).contains("button:visible", "Test connection").click();
  cy.wait("@testCloudStorage");
}

function openSecretsStepAndTypeNewValue() {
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
}

describe("session launch wizard - failures", () => {
  beforeEach(() => {
    setupProject();
  });

  it("returns to the wizard when saving credentials fails and launches on retry", () => {
    interceptDataConnectorWithCredentials();
    fixtures.patchDataConnectorSecrets({
      dataConnectorId: "ULID-1",
      content: [
        { name: "access_key_id", value: "access key" },
        { name: "secret_access_key", value: "secret key" },
      ],
    });
    // Defined last so it answers first, and only once.
    cy.intercept(
      {
        method: "PATCH",
        url: "/api/data/data_connectors/ULID-1/secrets",
        times: 1,
      },
      {
        statusCode: 500,
        body: { error: { message: "Could not save credentials" } },
      },
    ).as("patchDataConnectorSecretsFailed");
    const requests = interceptCreateSession();

    visitStartPage();
    cy.getDataCy("prerequisites-wizard").should("be.visible");
    fillStorageCredentials("session-data-connector-credentials-modal", {
      save: true,
    });
    cy.getDataCy("prerequisites-wizard-submit").click();

    cy.wait("@patchDataConnectorSecretsFailed");
    cy.getDataCy("prerequisites-wizard").should("be.visible");
    cy.getDataCy("prerequisites-wizard-notice")
      .find("[data-cy=credential-save-error]")
      .should("be.visible");
    cy.contains("Saving credentials").should("not.exist");
    cy.then(() => {
      expect(requests.posted).to.equal(0);
    });

    cy.getDataCy("prerequisites-wizard-submit").click();
    cy.wait("@patchDataConnectorSecrets");
    cy.wait("@createSession");
    cy.url().should("match", /\/p\/.*\/sessions\/show\/.*/);
  });

  it("blocks launching while a connection test is running", () => {
    interceptDataConnectorWithCredentials();
    cy.intercept("POST", "/api/data/storage_schema/test_connection", {
      statusCode: 200,
      delay: 1500,
    }).as("testCloudStorageSlow");
    interceptCreateSession();

    visitStartPage();
    const dataCy = "session-data-connector-credentials-modal";
    cy.getDataCy(dataCy).find('[name="access_key_id"]').type("access key");
    cy.getDataCy(dataCy).find('[name="secret_access_key"]').type("secret key");
    cy.getDataCy(dataCy).contains("button:visible", "Test connection").click();
    cy.getDataCy("prerequisites-wizard-submit").should("be.disabled");
    cy.wait("@testCloudStorageSlow");
    cy.getDataCy("prerequisites-wizard-submit").should("be.enabled");
  });

  it("shows the error when saving a session secret fails and lets the user retry", () => {
    fixtures.sessionSecretSlots().sessionSecrets();
    interceptCreateSession();
    cy.intercept("PATCH", "/api/data/projects/*/session_secrets", {
      statusCode: 500,
      body: { error: { message: "Could not save the secret" } },
    }).as("patchSessionSecretsFailed");

    visitStartPage();
    cy.getDataCy("prerequisites-wizard").should("be.visible");
    openSecretsStepAndTypeNewValue();
    cy.get("@unreadySecret").contains("button", "Save new secret").click();
    cy.wait("@patchSessionSecretsFailed");

    cy.get("@unreadySecret").find(".alert").should("be.visible");
    cy.getDataCy("prerequisites-wizard").should("be.visible");
    stepAriaLabel("sessionSecrets").should("match", /pending/);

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
    stepAriaLabel("sessionSecrets").should("match", /done/);
  });
});

describe("session launch wizard - steps and progress", () => {
  beforeEach(() => {
    setupProject();
  });

  it("keeps a resolved step listed instead of dropping it", () => {
    fixtures.sessionSecretSlots().sessionSecrets();
    interceptCreateSession();

    visitStartPage();
    cy.getDataCy("prerequisites-wizard").should("be.visible");
    stepAriaLabel("sessionSecrets").should("match", /pending/);
    openSecretsStepAndTypeNewValue();
    fixtures
      .patchSessionSecrets({
        fixture: "projectV2SessionSecrets/patch_secrets_with_new_value.json",
      })
      .sessionSecrets({
        fixture: "projectV2SessionSecrets/patched_secrets_with_new_value.json",
        name: "updatedSessionSecrets",
      });
    cy.get("@unreadySecret").contains("button", "Save new secret").click();
    cy.wait("@patchSessionSecrets").wait("@updatedSessionSecrets");

    // The step is still part of the wizard, now marked as done.
    cy.getDataCy("prerequisites-wizard").should("be.visible");
    stepAriaLabel("sessionSecrets").should("match", /done/);
    cy.getDataCy("prerequisites-wizard-submit").should("be.enabled");
  });

  it("updates the progress when the window regains focus", () => {
    fixtures.sessionSecretSlots().sessionSecrets();
    interceptCreateSession();

    visitStartPage();
    cy.getDataCy("prerequisites-wizard").should("be.visible");
    stepAriaLabel("sessionSecrets").should("match", /pending/);

    // The secret is provided somewhere else, for example in another tab.
    fixtures.sessionSecrets({
      fixture: "projectV2SessionSecrets/patched_secrets_with_new_value.json",
      name: "updatedSessionSecrets",
    });
    cy.window().then((win) => {
      win.dispatchEvent(new win.Event("focus"));
    });
    cy.wait("@updatedSessionSecrets");
    cy.getDataCy("prerequisites-wizard").should("be.visible");
    stepAriaLabel("sessionSecrets").should("match", /done/);
  });

  it("shows the SSH key requirement as resolved once a key is added", () => {
    fixtures.sessionLaunchers({
      fixture: "projectV2/session-launchers-ssh.json",
    });
    interceptCreateSession();

    visitStartPage();
    cy.getDataCy("session-ssh-key-required-warning").should("be.visible");
    cy.getDataCy("session-ssh-key-required-setup").should(
      "contain.text",
      "Set up an SSH key",
    );
    stepAriaLabel("sshKey").should("match", /pending/);

    // The key is added somewhere else, for example in another tab.
    cy.intercept("GET", "/api/data/user/ssh_keys", {
      body: [
        {
          id: "01HYJE99XEKWNKPYN8WRB6QSSH",
          public_key: "ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAItest",
          key_type: "ssh-ed25519",
          fingerprint: "SHA256:test",
          name: "my key",
          created_at: "2026-01-01T00:00:00Z",
        },
      ],
    }).as("getUserSshKeysWithKey");
    cy.window().then((win) => {
      win.dispatchEvent(new win.Event("focus"));
    });
    cy.wait("@getUserSshKeysWithKey");

    cy.getDataCy("session-ssh-key-resolved")
      .should("be.visible")
      .and("contain.text", "An SSH key is available in your account");
    cy.getDataCy("session-ssh-key-required-warning").should("not.exist");
    cy.getDataCy("session-ssh-key-resolved-badge")
      .should("be.visible")
      .and("contain.text", "Resolved");
    cy.getDataCy("session-ssh-key-skipped-badge").should("not.exist");
    cy.getDataCy("session-ssh-key-required-setup")
      .should("contain.text", "View SSH keys")
      .and("have.attr", "target", "_blank");
    stepAriaLabel("sshKey").should("match", /done/);
  });

  it("marks the SSH key step as skipped when the user continues without a key", () => {
    fixtures.sessionLaunchers({
      fixture: "projectV2/session-launchers-ssh.json",
    });
    interceptDataConnectorWithCredentials();
    interceptCreateSession();

    visitStartPage();
    cy.getDataCy("session-ssh-key-required-warning").should("be.visible");
    cy.getDataCy("session-ssh-key-skipped-badge").should("not.exist");
    cy.getDataCy("prerequisites-wizard-continue").click();
    cy.getDataCy("prerequisites-wizard-step-sshKey-panel").click();

    cy.getDataCy("prerequisites-wizard-step-content")
      .find("h3")
      .should("contain.text", "SSH key")
      .parent()
      .find("[data-cy=session-ssh-key-skipped-badge]")
      .should("be.visible")
      .and("contain.text", "Skipped");
    cy.getDataCy("session-ssh-key-resolved-badge").should("not.exist");
    cy.getDataCy("session-ssh-key-required-warning").should("be.visible");
  });

  it("asks anonymous users to log in for SSH sessions", () => {
    fixtures.userNone().sessionLaunchers({
      fixture: "projectV2/session-launchers-ssh.json",
    });

    visitStartPage();
    cy.getDataCy("session-ssh-anonymous-warning")
      .should("be.visible")
      .and("contain.text", "Anonymous users will not be able to connect")
      .find("a")
      .should("contain.text", "Log in");
    cy.getDataCy("session-ssh-key-required-warning").should("not.exist");
    stepAriaLabel("sshKey").should("match", /pending/);
  });

  it("asks for the environment image when it is not accessible and launches anyway", () => {
    cy.fixture("projectV2/session-launchers.json").then((launchers) => {
      const [launcher] = launchers;
      cy.intercept("GET", "/api/data/projects/*/session_launchers", {
        body: [
          {
            ...launcher,
            environment: {
              ...launcher.environment,
              environment_kind: "CUSTOM",
              environment_image_source: "image",
            },
          },
        ],
      }).as("sessionLaunchers");
    });
    cy.intercept("GET", "/api/data/sessions/images*", {
      body: { accessible: false },
    }).as("sessionImage");
    interceptCreateSession();

    visitStartPage();
    cy.getDataCy("prerequisites-wizard").should("be.visible");
    stepAriaLabel("image").should("match", /pending/);
    cy.getDataCy("session-image-warning").should(
      "contain.text",
      "1 environment image",
    );
    cy.getDataCy("prerequisites-wizard-submit").click();
    cy.wait("@createSession");
    cy.url().should("match", /\/p\/.*\/sessions\/show\/.*/);
  });

  it("requires a valid disk storage before launching a custom session", () => {
    const requests = interceptCreateSession();

    visitStartPage(CUSTOM_LAUNCH_SEARCH);
    cy.getDataCy("prerequisites-wizard").should("be.visible");
    cy.getDataCy("session-class-select").children().first().click();
    cy.get("[role='listbox']")
      .contains("span.text-break", "public class 2")
      .click();
    cy.getDataCy("prerequisites-wizard-step-content")
      .find("input[type=number]")
      .should("be.visible")
      .clear()
      .type("999");
    cy.getDataCy("prerequisites-wizard-step-content").should(
      "contain.text",
      "Please provide a valid value for disk storage.",
    );
    cy.getDataCy("prerequisites-wizard-submit").should("be.disabled");
    cy.then(() => {
      expect(requests.posted).to.equal(0);
    });

    cy.getDataCy("prerequisites-wizard-step-content")
      .find("input[type=number]")
      .clear()
      .type("10");
    cy.getDataCy("prerequisites-wizard-submit").should("be.enabled").click();
    cy.wait("@createSession")
      .its("request.body")
      .should((body) => {
        expect(body.resource_class_id).to.equal(2);
        expect(body.disk_storage).to.equal(10);
      });
  });
});

describe("job submit wizard - failures", () => {
  beforeEach(() => {
    setupProject({ launchersFixture: "projectV2/session-launchers-job.json" });
  });

  it("blocks submitting while a connection test is running", () => {
    interceptDataConnectorWithCredentials();
    cy.intercept("POST", "/api/data/storage_schema/test_connection", {
      statusCode: 200,
      delay: 1500,
    }).as("testCloudStorageSlow");
    visitProjectPage();
    openSubmitJob();

    cy.getDataCy("prerequisites-wizard-step-storageCredentials-panel").click();
    const dataCy = "job-data-connector-credentials-modal";
    cy.getDataCy(dataCy).find('[name="access_key_id"]').type("access key");
    cy.getDataCy(dataCy).find('[name="secret_access_key"]').type("secret key");
    cy.getDataCy(dataCy).contains("button:visible", "Test connection").click();
    cy.getDataCy("prerequisites-wizard-submit").should("be.disabled");
    cy.getDataCy("prerequisites-wizard-skip-all-note-panel").should(
      "contain.text",
      "Wait for the connection test to finish.",
    );
    cy.wait("@testCloudStorageSlow");
    cy.getDataCy("prerequisites-wizard-submit").should("be.enabled");
  });

  it("shows the error when saving a session secret fails in the job wizard", () => {
    fixtures.sessionSecretSlots().sessionSecrets();
    cy.intercept("PATCH", "/api/data/projects/*/session_secrets", {
      statusCode: 500,
      body: { error: { message: "Could not save the secret" } },
    }).as("patchSessionSecretsFailed");
    visitProjectPage();
    openSubmitJob();

    cy.getDataCy("prerequisites-wizard-step-sessionSecrets-panel").click();
    openSecretsStepAndTypeNewValue();
    cy.get("@unreadySecret").contains("button", "Save new secret").click();
    cy.wait("@patchSessionSecretsFailed");
    cy.get("@unreadySecret").find(".alert").should("be.visible");
    stepAriaLabel("sessionSecrets").should("match", /pending/);
    cy.getDataCy("prerequisites-wizard").should("be.visible");
  });

  it("treats a repository that cannot be loaded as needing attention", () => {
    cy.intercept(
      { method: "GET", pathname: "/api/data/repository" },
      {
        statusCode: 500,
        body: {},
      },
    ).as("getRepositoryMetadataFailed");
    visitProjectPage();
    openSubmitJob();

    cy.getDataCy("prerequisites-wizard").should("be.visible");
    cy.getDataCy("prerequisites-wizard-step-repositories-panel").should(
      "be.visible",
    );
    stepAriaLabel("repositories").should("match", /pending/);
  });
});
