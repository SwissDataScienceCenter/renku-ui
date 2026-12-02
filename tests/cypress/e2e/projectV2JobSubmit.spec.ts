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

function setupJobSubmitPage() {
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
    .resourcePoolsTest()
    .getResourceClass()
    .listProjectV2Members()
    .getProjectV2Permissions({
      fixture: "projectV2/projectV2-permissions-editor.json",
    })
    .sessionLaunchers({ fixture: "projectV2/session-launchers-job.json" })
    .sessionLauncherDataConnectors()
    .sessionLauncherSecrets()
    .sessionServersEmptyV2()
    .sessionImage()
    .listProjectDataConnectors({ fixture: "dataConnector/empty-list.json" })
    .getRepositoryMetadata({
      repositoryUrl: "https://domain.name/repo1.git",
    })
    .getRepositoryMetadata({
      repositoryUrl: "https://domain.name/repo2.git",
    })
    .sessionSecretSlots({
      fixture: "projectV2SessionSecrets/empty_list.json",
    })
    .sessionSecrets({
      fixture: "projectV2SessionSecrets/empty_list.json",
    });
}

function visitJobSubmitPage() {
  cy.visit(PROJECT_PATH);
  cy.wait("@readProjectV2");
  cy.wait("@sessionLaunchers");
  cy.wait("@sessionServersEmptyV2");
}

function clickSubmitJob() {
  cy.getDataCy("session-launcher-item")
    .first()
    .within(() => {
      cy.getDataCy("submit-job-button").click();
    });
}

function openSubmitJob() {
  clickSubmitJob();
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

describe("submit a job", () => {
  beforeEach(() => {
    setupJobSubmitPage();
    visitJobSubmitPage();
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
    visitJobSubmitPage();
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
    visitJobSubmitPage();
    openSubmitJob();
    cy.getDataCy("submit-job-environment").should("contain.text", "Building");
    cy.getDataCy("submit-job-confirm-button").should("be.disabled");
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
    visitJobSubmitPage();
    openSubmitJob();
    cy.getDataCy("submit-job-old-image-warning").should("be.visible");
    cy.getDataCy("submit-job-confirm-button").should("be.enabled");
  });

  it("shows an inaccessible image warning and still allows submit", () => {
    cy.intercept("GET", "/api/data/sessions/images*", {
      body: { accessible: false },
    }).as("sessionImage");
    visitJobSubmitPage();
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
    visitJobSubmitPage();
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
    visitJobSubmitPage();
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
    visitJobSubmitPage();
    openSubmitJob();
    cy.getDataCy("prerequisites-wizard-step-sessionSecrets-panel").click();
    cy.getDataCy("session-secrets-modal").should("be.visible");
    submitJobAndSeeItListed(() => {
      cy.getDataCy("prerequisites-wizard-submit").click();
    });
  });

  it("submits after providing a session secret", () => {
    fixtures.sessionSecretSlots().sessionSecrets();
    visitJobSubmitPage();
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
    visitJobSubmitPage();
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
    visitJobSubmitPage();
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

  it("continues the post when saving credentials fails", () => {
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
    }).as("patchDataConnectorSecretsFailed");
    visitJobSubmitPage();
    openSubmitJob();
    cy.getDataCy("prerequisites-wizard-step-storageCredentials-panel").click();
    fillStorageCredentials(true);
    submitJobAndSeeItListed(() => {
      cy.getDataCy("prerequisites-wizard-submit").click();
      cy.contains("Saving credentials").should("be.visible");
      cy.wait("@patchDataConnectorSecretsFailed");
      cy.getDataCy("submit-job-save-credentials")
        .find(".alert")
        .should("be.visible");
    });
  });

  it("skips a data connector that still needs credentials", () => {
    fixtures
      .listProjectDataConnectors()
      .getDataConnector()
      .dataConnectorSecrets({
        fixture: "dataConnector/data-connector-secrets-empty.json",
      });
    visitJobSubmitPage();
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
    visitJobSubmitPage();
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
    visitJobSubmitPage();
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
    visitJobSubmitPage();
    openSubmitJob();
    cy.getDataCy("prerequisites-wizard").should("be.visible");
    [
      "Review job",
      "Repositories",
      "Expired data connectors",
      "Session secrets",
      "Storage credentials",
    ].forEach((label) => {
      cy.getDataCy("prerequisites-wizard-panel").should("contain.text", label);
    });
    cy.getDataCy("prerequisites-wizard-step-storageCredentials-panel").click();
    cy.getDataCy("job-data-connector-credentials-modal").should("be.visible");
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
    visitJobSubmitPage();
    clickSubmitJob();
    cy.getDataCy("submit-job-modal").find(".alert").should("be.visible");
    cy.getDataCy("submit-job-confirm-button").should("be.disabled");
  });

  it("shows a launcher resources error and blocks submit", () => {
    cy.intercept("GET", "/api/data/session_launchers/*/data_connectors", {
      statusCode: 500,
      body: {},
    }).as("sessionLauncherDataConnectors");
    visitJobSubmitPage();
    clickSubmitJob();
    cy.getDataCy("submit-job-modal").find(".alert").should("be.visible");
    cy.getDataCy("submit-job-confirm-button").should("be.disabled");
  });
});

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
