/*!
 * Copyright 2023 - Swiss Data Science Center (SDSC)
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

describe("launch sessions with data connectors", () => {
  beforeEach(() => {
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
      .sessionLaunchers({
        fixture: "projectV2/session-launchers.json",
      })
      .sessionLauncherDataConnectors()
      .sessionLauncherSecrets()
      .sessionServersEmptyV2()
      .sessionImage()
      .newLauncher()
      .environments()
      .sessionSecretSlots({
        fixture: "projectV2SessionSecrets/empty_list.json",
      })
      .sessionSecrets({
        fixture: "projectV2SessionSecrets/empty_list.json",
      })
      .getRepositoryMetadata({
        repositoryUrl: "https://domain.name/repo1.git",
      });
    cy.visit("/p/user1-uuid/test-2-v2-project");
  });

  it("launch session with public data connector", () => {
    fixtures
      .testCloudStorage()
      .listProjectDataConnectors()
      .getDataConnector({
        fixture: "dataConnector/data-connector-public.json",
      })
      .getRepositoryMetadata({
        repositoryUrl: "https://domain.name/repo2.git",
      });

    cy.visit("/p/user1-uuid/test-2-v2-project");
    cy.wait("@readProjectV2WithoutDocumentation");
    cy.wait("@sessionServersEmptyV2");
    cy.wait("@sessionLaunchers");
    cy.wait("@listProjectDataConnectors");

    // ensure the data connector is there
    cy.getDataCy("data-connector-name").should(
      "contain.text",
      "example storage",
    );
    cy.getDataCy("data-connector-name").click();
    cy.getDataCy("data-connector-title").should(
      "contain.text",
      "example storage",
    );
    cy.getDataCy("data-connector-credentials-box")
      .contains("No")
      .should("be.visible");
    cy.getDataCy("data-connector-close-offcanvas-button").click();

    // ensure the session launcher is there
    cy.getDataCy("session-launcher-item")
      .first()
      .within(() => {
        cy.getDataCy("session-name").should("contain.text", "Session-custom");
        cy.getDataCy("start-session-button").should("contain.text", "Launch");
      });

    fixtures.dataConnectorSecrets({
      dataConnectorId: "ULID-1",
      fixture: "dataConnector/data-connector-secrets-empty.json",
    });
    // start session
    cy.fixture("sessions/sessionV2.json").then((session) => {
      // eslint-disable-next-line max-nested-callbacks
      cy.intercept("POST", "/api/data/sessions", (req) => {
        const dcOverrides = req.body.data_connectors_overrides;
        expect(dcOverrides).to.have.length(0);
        req.reply({ body: session, delay: 2000 });
      }).as("createSession");
    });
    fixtures.getSessionsV2({ fixture: "sessions/sessionsV2.json" });
    cy.getDataCy("session-launcher-item").within(() => {
      cy.getDataCy("start-session-button").click();
    });
    cy.wait("@getResourceClass");
    cy.url().should("match", /\/p\/.*\/sessions\/.*\/start$/);
    cy.wait("@createSession");
    cy.url().should("match", /\/p\/.*\/sessions\/show\/.*/);
  });

  it("launch session with data connector requiring credentials", () => {
    fixtures
      .testCloudStorage()
      .listProjectDataConnectors()
      .getDataConnector()
      .dataConnectorSecrets({
        fixture: "dataConnector/data-connector-secrets-empty.json",
      })
      .getRepositoryMetadata({
        repositoryUrl: "https://domain.name/repo2.git",
      });

    cy.visit("/p/user1-uuid/test-2-v2-project");
    cy.wait("@readProjectV2WithoutDocumentation");
    cy.wait("@sessionServersEmptyV2");
    cy.wait("@sessionLaunchers");
    cy.wait("@listProjectDataConnectors");

    // ensure the data connector is there
    cy.getDataCy("data-connector-name").should(
      "contain.text",
      "example storage",
    );
    cy.getDataCy("data-connector-name").click();
    cy.getDataCy("data-connector-title").should(
      "contain.text",
      "example storage",
    );
    cy.getDataCy("data-connector-credentials-box")
      .contains("Yes")
      .should("be.visible");
    cy.getDataCy("data-connector-close-offcanvas-button").click();

    // ensure the session launcher is there
    cy.getDataCy("session-launcher-item")
      .first()
      .within(() => {
        cy.getDataCy("session-name").should("contain.text", "Session-custom");
        cy.getDataCy("start-session-button").should("contain.text", "Launch");
      });

    // start session
    cy.fixture("sessions/sessionV2.json").then((session) => {
      // eslint-disable-next-line max-nested-callbacks
      cy.intercept("POST", "/api/data/sessions", (req) => {
        const dcOverrides = req.body.data_connectors_overrides;
        expect(dcOverrides).to.have.length(1);
        const override = dcOverrides[0];
        expect(override.skip).to.be.false;
        expect(override.data_connector_id).to.equal("ULID-1");
        expect(override.configuration).to.have.property("access_key_id");
        expect(override.configuration).to.have.property("secret_access_key");
        expect(override.configuration["access_key_id"]).to.equal("access key");
        expect(override.configuration["secret_access_key"]).to.equal(
          "secret key",
        );
        req.reply({ body: session, delay: 2000 });
      }).as("createSession");
    });
    fixtures.getSessionsV2({ fixture: "sessions/sessionsV2.json" });
    cy.getDataCy("session-launcher-item")
      .first()
      .within(() => {
        cy.getDataCy("start-session-button").click();
      });
    cy.wait("@getResourceClass");
    cy.url().should("match", /\/p\/.*\/sessions\/.*\/start$/);
    cy.getDataCy("session-data-connector-credentials-modal")
      .should("be.visible")
      .contains("Please provide")
      .should("not.be.visible");

    cy.getDataCy("session-data-connector-credentials-modal")
      .contains("button:visible", "Test connection")
      .click();
    cy.getDataCy("session-data-connector-credentials-modal")
      .contains("Please provide")
      .should("be.visible");
    cy.getDataCy("session-data-connector-credentials-modal")
      .find('[name="access_key_id"]')
      .type("access key");
    cy.getDataCy("session-data-connector-credentials-modal")
      .contains("Secret Access Key (password)")
      .should("be.visible");
    cy.getDataCy("session-data-connector-credentials-modal")
      .find('[name="secret_access_key"]')
      .type("secret key");
    cy.getDataCy("session-data-connector-credentials-modal")
      .contains("button:visible", "Test connection")
      .click();
    cy.wait("@testCloudStorage");
    cy.getDataCy("prerequisites-wizard-submit").click();
    cy.wait("@createSession");
    cy.url().should("match", /\/p\/.*\/sessions\/show\/.*/);
  });

  it("launch session with data connector, saving credentials", () => {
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
          {
            name: "access_key_id",
            value: "access key",
          },
          {
            name: "secret_access_key",
            value: "secret key",
          },
        ],
      })
      .getRepositoryMetadata({
        repositoryUrl: "https://domain.name/repo2.git",
      });

    cy.visit("/p/user1-uuid/test-2-v2-project");
    cy.wait("@readProjectV2WithoutDocumentation");
    cy.wait("@sessionServersEmptyV2");
    cy.wait("@sessionLaunchers");
    cy.wait("@listProjectDataConnectors");
    cy.getDataCy("data-connector-name").contains("example storage");

    cy.fixture("sessions/sessionV2.json").then((session) => {
      // eslint-disable-next-line max-nested-callbacks
      cy.intercept("POST", "/api/data/sessions", (req) => {
        const dcOverrides = req.body.data_connectors_overrides;
        expect(dcOverrides).to.have.length(0);
        req.reply({ body: session, delay: 2000 });
      }).as("createSession");
    });

    fixtures.getSessionsV2({ fixture: "sessions/sessionsV2.json" });
    cy.getDataCy("session-launcher-item")
      .first()
      .within(() => {
        cy.getDataCy("start-session-button").click();
      });

    cy.wait("@getDataConnectorSecrets");

    cy.getDataCy("session-data-connector-credentials-modal")
      .should("be.visible")
      .contains("Please provide")
      .should("not.be.visible");

    cy.getDataCy("session-data-connector-credentials-modal")
      .contains("button:visible", "Test connection")
      .click();
    cy.getDataCy("session-data-connector-credentials-modal")
      .contains("Please provide")
      .should("be.visible");
    cy.getDataCy("session-data-connector-credentials-modal")
      .find('[name="access_key_id"]')
      .type("access key");
    cy.getDataCy("session-data-connector-credentials-modal")
      .contains("Secret Access Key (password)")
      .should("be.visible");
    cy.getDataCy("session-data-connector-credentials-modal")
      .find('[name="secret_access_key"]')
      .type("secret key");
    cy.get('[name="saveCredentials"]:visible').first().click();

    fixtures.dataConnectorSecrets({
      dataConnectorId: "ULID-1",
      fixture: "dataConnector/data-connector-secrets.json",
      name: "getDataConnectorSecretsAfterSaving",
    });

    cy.getDataCy("session-data-connector-credentials-modal")
      .contains("button:visible", "Test connection")
      .click();
    cy.wait("@testCloudStorage");
    cy.getDataCy("prerequisites-wizard-submit").click();
    cy.contains("Saving credentials").should("be.visible");
    cy.wait("@patchDataConnectorSecrets");
    cy.wait("@getDataConnectorSecretsAfterSaving");

    cy.wait("@createSession");
    cy.url().should("match", /\/p\/.*\/sessions\/show\/.*/);
  });

  it("launch session with skipped data connector", () => {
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
          {
            name: "access_key_id",
            value: "access key",
          },
          {
            name: "secret_access_key",
            value: "secret key",
          },
        ],
      })
      .getRepositoryMetadata({
        repositoryUrl: "https://domain.name/repo2.git",
      });

    cy.visit("/p/user1-uuid/test-2-v2-project");
    cy.wait("@readProjectV2WithoutDocumentation");
    cy.wait("@sessionServersEmptyV2");
    cy.wait("@sessionLaunchers");
    cy.wait("@listProjectDataConnectors");
    cy.getDataCy("data-connector-name").contains("example storage");

    cy.fixture("sessions/sessionV2.json").then((session) => {
      // eslint-disable-next-line max-nested-callbacks
      cy.intercept("POST", "/api/data/sessions", (req) => {
        const dcOverrides = req.body.data_connectors_overrides;
        expect(dcOverrides).to.have.length(1);
        const override = dcOverrides[0];
        expect(override.skip).to.be.true;
        expect(override.data_connector_id).to.equal("ULID-1");
        req.reply({ body: session, delay: 2000 });
      }).as("createSession");
    });

    fixtures.getSessionsV2({ fixture: "sessions/sessionsV2.json" });
    cy.getDataCy("session-launcher-item")
      .first()
      .within(() => {
        cy.getDataCy("start-session-button").click();
      });
    fixtures.testCloudStorage({ success: false });
    cy.getDataCy("session-data-connector-credentials-modal")
      .find('[name="access_key_id"]')
      .type("access key");
    cy.getDataCy("session-data-connector-credentials-modal")
      .contains("Secret Access Key (password)")
      .should("be.visible");
    cy.getDataCy("session-data-connector-credentials-modal")
      .find('[name="secret_access_key"]')
      .type("secret key");
    cy.get('[name="saveCredentials"]:visible').first().click();
    cy.getDataCy("session-data-connector-credentials-modal")
      .contains("button:visible", "Test connection")
      .click();
    cy.wait("@testCloudStorage");
    fixtures.dataConnectorSecrets({
      dataConnectorId: "ULID-1",
      fixture: "dataConnector/data-connector-secrets.json",
      name: "getDataConnectorSecretsAfterSaving",
    });
    cy.getDataCy("prerequisites-wizard-submit").click();
    cy.wait("@createSession");
    cy.url().should("match", /\/p\/.*\/sessions\/show\/.*/);
  });

  it("launch session with saved credentials", () => {
    fixtures
      .testCloudStorage()
      .sessionServersEmptyV2()
      .listProjectDataConnectors()
      .getDataConnector()
      .dataConnectorSecrets()
      .getRepositoryMetadata({
        repositoryUrl: "https://domain.name/repo2.git",
      });

    cy.visit("/p/user1-uuid/test-2-v2-project");
    cy.wait("@readProjectV2WithoutDocumentation");
    cy.wait("@sessionServersEmptyV2");
    cy.wait("@sessionLaunchers");
    cy.wait("@listProjectDataConnectors");

    // start session
    cy.fixture("sessions/sessionV2.json").then((session) => {
      // eslint-disable-next-line max-nested-callbacks
      cy.intercept("POST", "/api/data/sessions", (req) => {
        const dcOverrides = req.body.data_connectors_overrides;
        expect(dcOverrides).to.have.length(0);
        req.reply({ body: session, delay: 2000 });
      }).as("createSession");
    });

    fixtures.getSessionsV2({ fixture: "sessions/sessionsV2.json" });
    cy.getDataCy("session-launcher-item")
      .first()
      .within(() => {
        cy.getDataCy("start-session-button").click();
        cy.wait("@getDataConnectorSecrets");
      });
    cy.wait("@createSession");
    cy.url().should("match", /\/p\/.*\/sessions\/show\/.*/);
  });

  it("launch session with incomplete saved credentials", () => {
    fixtures
      .testCloudStorage()
      .listProjectDataConnectors()
      .getDataConnector()
      .dataConnectorSecrets({
        fixture: "dataConnector/data-connector-secrets-partial.json",
      })
      .getRepositoryMetadata({
        repositoryUrl: "https://domain.name/repo2.git",
      });

    cy.visit("/p/user1-uuid/test-2-v2-project");
    cy.wait("@readProjectV2WithoutDocumentation");
    cy.wait("@sessionServersEmptyV2");
    cy.wait("@sessionLaunchers");
    cy.wait("@listProjectDataConnectors");

    cy.fixture("sessions/sessionV2.json").then((session) => {
      // eslint-disable-next-line max-nested-callbacks
      cy.intercept("POST", "/api/data/sessions", (req) => {
        const dcOverrides = req.body.data_connectors_overrides;
        expect(dcOverrides).to.have.length(1);
        const override = dcOverrides[0];
        expect(override.skip).to.be.false;
        expect(override.data_connector_id).to.equal("ULID-1");
        expect(override.configuration).to.have.property("access_key_id");
        expect(override.configuration).to.have.property("secret_access_key");
        expect(override.configuration["access_key_id"]).to.equal("access key");
        expect(override.configuration["secret_access_key"]).to.equal(
          "secret key",
        );
        req.reply({ body: session, delay: 2000 });
      }).as("createSession");
    });

    fixtures.getSessionsV2({ fixture: "sessions/sessionsV2.json" });
    cy.getDataCy("session-launcher-item")
      .first()
      .within(() => {
        cy.getDataCy("start-session-button").click();
      });
    cy.getDataCy("session-data-connector-credentials-modal")
      .find('[name="access_key_id"]')
      .type("access key");
    cy.getDataCy("session-data-connector-credentials-modal")
      .contains("Secret Access Key (password)")
      .should("be.visible");
    cy.getDataCy("session-data-connector-credentials-modal")
      .find('[name="secret_access_key"]')
      .type("secret key");
    cy.getDataCy("session-data-connector-credentials-modal")
      .contains("button:visible", "Test connection")
      .click();
    cy.wait("@testCloudStorage");
    cy.getDataCy("prerequisites-wizard-submit").click();
    cy.wait("@createSession");
    cy.url().should("match", /\/p\/.*\/sessions\/show\/.*/);
  });

  it("show warning on launch", () => {
    fixtures.testCloudStorage().listProjectDataConnectors().getDataConnector({
      fixture: "dataConnector/data-connector-public.json",
    });

    cy.visit("/p/user1-uuid/test-2-v2-project");
    cy.wait("@readProjectV2WithoutDocumentation");
    cy.wait("@sessionServersEmptyV2");
    cy.wait("@sessionLaunchers");
    cy.wait("@listProjectDataConnectors");

    // ensure the data connector is there
    cy.getDataCy("data-connector-name").should(
      "contain.text",
      "example storage",
    );
    cy.getDataCy("data-connector-name").click();
    cy.getDataCy("data-connector-title").should(
      "contain.text",
      "example storage",
    );
    cy.getDataCy("data-connector-credentials-box")
      .contains("No")
      .should("be.visible");
    cy.getDataCy("data-connector-close-offcanvas-button").click();

    // ensure the session launcher is there
    cy.getDataCy("session-launcher-item")
      .first()
      .within(() => {
        cy.getDataCy("session-name").should("contain.text", "Session-custom");
        cy.getDataCy("start-session-button").should("contain.text", "Launch");
      });

    fixtures.dataConnectorSecrets({
      dataConnectorId: "ULID-1",
      fixture: "dataConnector/data-connector-secrets-empty.json",
    });
    // start session
    cy.fixture("sessions/sessionV2.json").then((session) => {
      // eslint-disable-next-line max-nested-callbacks
      cy.intercept("POST", "/api/data/sessions", (req) => {
        const dcOverrides = req.body.data_connectors_overrides;
        expect(dcOverrides).to.have.length(0);
        req.reply({ body: session, delay: 2000 });
      }).as("createSession");
    });
    fixtures.getSessionsV2({ fixture: "sessions/sessionsV2.json" });
    cy.getDataCy("session-launcher-item").within(() => {
      cy.getDataCy("start-session-button").click();
    });
    cy.wait("@getResourceClass");
    cy.url().should("match", /\/p\/.*\/sessions\/.*\/start$/);
    cy.getDataCy("session-repositories-warning");
  });

  it.skip("launch session multiple data connectors requiring multiple credentials, saving all", () => {
    fixtures
      .testCloudStorage({ success: false })
      .listProjectDataConnectors({
        fixture: "dataConnector/project-data-connector-links-multiple.json",
      })
      .getDataConnector({
        dataConnectorId: "ULID-1",
        fixture: "dataConnector/data-connector-public.json",
      })
      .getDataConnector({
        dataConnectorId: "ULID-2",
      })
      .getDataConnector({
        dataConnectorId: "ULID-3",
        fixture: "dataConnector/data-connector-webdav.json",
      })
      .dataConnectorSecrets({
        fixture: "dataConnector/data-connector-secrets-empty.json",
      })
      .patchDataConnectorSecrets({
        dataConnectorId: "ULID-2",
        content: [
          {
            name: "access_key_id",
            value: "access key",
          },
          {
            name: "secret_access_key",
            value: "secret key",
          },
        ],
      })
      .patchDataConnectorSecrets({
        dataConnectorId: "ULID-3",
        content: [
          {
            name: "pass",
            value: "webDav pass",
          },
        ],
      })
      .getRepositoryMetadata({
        repositoryUrl: "https://domain.name/repo2.git",
      });

    cy.visit("/p/user1-uuid/test-2-v2-project");
    cy.wait("@readProjectV2WithoutDocumentation");
    cy.wait("@sessionServersEmptyV2");
    cy.wait("@sessionLaunchers");
    cy.wait("@listProjectDataConnectors");

    // start session
    cy.fixture("sessions/sessionV2.json").then((session) => {
      // eslint-disable-next-line max-nested-callbacks
      cy.intercept("POST", "/api/data/sessions", (req) => {
        const csConfig = req.body.cloudstorage;
        expect(csConfig.length).equal(3);
        const s3Storage = csConfig[0];
        expect(s3Storage.configuration).to.not.have.property("access_key_id");
        expect(s3Storage.configuration).to.not.have.property(
          "secret_access_key",
        );

        const s3Storage1 = csConfig[1];
        expect(s3Storage1.configuration).to.have.property("access_key_id");
        expect(s3Storage1.configuration).to.have.property("secret_access_key");
        expect(s3Storage1.configuration["access_key_id"]).to.equal(
          "access key",
        );
        expect(s3Storage1.configuration["secret_access_key"]).to.equal(
          "secret key",
        );
        const webDavStorage = csConfig[2];
        expect(webDavStorage.configuration).to.have.property("pass");
        expect(webDavStorage.configuration["pass"]).to.equal("webDav pass");
        req.reply({ body: session, delay: 2000 });
      }).as("createSession");
    });
    fixtures.getSessionsV2({ fixture: "sessions/sessionsV2.json" });
    cy.getDataCy("session-launcher-item")
      .first()
      .within(() => {
        cy.getDataCy("start-session-button").click();
      });
    cy.getDataCy("session-data-connector-credentials-modal")
      .find('[name="access_key_id"]')
      .type("access key");
    cy.getDataCy("session-data-connector-credentials-modal")
      .find('[name="secret_access_key"]')
      .type("secret key");
    cy.get('[name="saveCredentials"]:visible').first().click();
    fixtures.testCloudStorage({ success: true });
    cy.getDataCy("session-data-connector-credentials-modal")
      .contains("button:visible", "Test connection")
      .click();
    cy.getDataCy("session-data-connector-credentials-modal")
      .find('[name="pass"]')
      .type("webDav pass");
    cy.get('[name="saveCredentials"]:visible').first().click();
    cy.getDataCy("session-data-connector-credentials-modal")
      .contains("button:visible", "Test connection")
      .click();
    cy.wait("@testCloudStorage");
    cy.wait("@getResourceClass");
    cy.wait("@createSession");
    cy.url().should("match", /\/p\/.*\/sessions\/show\/.*/);
  });

  it.skip("launch session multiple data connectors requiring multiple credentials, skipping some", () => {
    fixtures
      .testCloudStorage({ success: false })
      .listProjectDataConnectors({
        fixture: "dataConnector/project-data-connector-links-multiple.json",
      })
      .getDataConnector({
        dataConnectorId: "ULID-1",
        fixture: "dataConnector/data-connector-public.json",
      })
      .getDataConnector({
        dataConnectorId: "ULID-2",
      })
      .getDataConnector({
        dataConnectorId: "ULID-3",
        fixture: "dataConnector/data-connector-webdav.json",
      })
      .dataConnectorSecrets({
        fixture: "dataConnector/data-connector-secrets-empty.json",
      })
      .getRepositoryMetadata({
        repositoryUrl: "https://domain.name/repo2.git",
      });

    cy.visit("/p/user1-uuid/test-2-v2-project");
    cy.wait("@readProjectV2WithoutDocumentation");
    cy.wait("@sessionServersEmptyV2");
    cy.wait("@sessionLaunchers");
    cy.wait("@listProjectDataConnectors");

    // start session
    cy.fixture("sessions/sessionV2.json").then((session) => {
      // eslint-disable-next-line max-nested-callbacks
      cy.intercept("POST", "/api/data/sessions", (req) => {
        const dcOverrides = req.body.data_connectors_overrides;
        expect(dcOverrides).to.have.length(2);
        const skippedIds = [];
        for (const override of dcOverrides) {
          skippedIds.push(override.data_connector_id);
          expect(override.skip).to.equal(true);
        }
        expect(skippedIds).to.have.members(["ULID-2", "ULID-3"]);
        req.reply({ body: session, delay: 2000 });
      }).as("createSession");
    });

    fixtures.getSessionsV2({ fixture: "sessions/sessionsV2.json" });
    cy.getDataCy("session-launcher-item")
      .first()
      .within(() => {
        cy.getDataCy("start-session-button").click();
      });
    cy.getDataCy("session-data-connector-credentials-modal")
      .find('[name="access_key_id"]')
      .type("access key");
    cy.getDataCy("session-data-connector-credentials-modal")
      .find('[name="secret_access_key"]')
      .type("secret key");
    fixtures.testCloudStorage({ success: false });
    cy.getDataCy("session-data-connector-credentials-modal")
      .contains("button:visible", "Test connection")
      .click();
    cy.getDataCy("session-data-connector-credentials-modal")
      .contains("could not be mounted")
      .should("be.visible");
    cy.getDataCy("session-data-connector-credentials-modal")
      .contains("button:visible", "Retry")
      .click();
    cy.getDataCy("session-data-connector-credentials-modal")
      .contains("could not be mounted")
      .should("be.visible");
    cy.getDataCy("session-data-connector-credentials-modal")
      .contains("button:visible", "Skip")
      .click();
    cy.wait("@createSession");
    cy.url().should("match", /\/p\/.*\/sessions\/show\/.*/);
  });

  it.skip("launch session with multiple data connectors requiring credentials, skipping all", () => {
    fixtures
      .testCloudStorage({ success: false })
      .listProjectDataConnectors({
        fixture: "dataConnector/project-data-connector-links-multiple.json",
      })
      .getDataConnector({
        dataConnectorId: "ULID-1",
        fixture: "dataConnector/data-connector-public.json",
      })
      .getDataConnector({
        dataConnectorId: "ULID-2",
      })
      .getDataConnector({
        dataConnectorId: "ULID-3",
        fixture: "dataConnector/data-connector-webdav.json",
      })
      .dataConnectorSecrets({
        fixture: "dataConnector/data-connector-secrets-empty.json",
      })
      .getRepositoryMetadata({
        repositoryUrl: "https://domain.name/repo2.git",
      });

    cy.visit("/p/user1-uuid/test-2-v2-project");
    cy.wait("@readProjectV2");
    cy.wait("@sessionServersEmptyV2");
    cy.wait("@sessionLaunchers");
    cy.wait("@listProjectDataConnectors");

    // start session
    cy.fixture("sessions/sessionV2.json").then((session) => {
      // eslint-disable-next-line max-nested-callbacks
      cy.intercept("POST", "/api/data/sessions", (req) => {
        const dcOverrides = req.body.data_connectors_overrides;
        expect(dcOverrides).to.have.length(2);
        const skippedIds = [];
        for (const override of dcOverrides) {
          skippedIds.push(override.data_connector_id);
          expect(override.skip).to.equal(true);
        }
        expect(skippedIds).to.have.members(["ULID-2", "ULID-3"]);
        req.reply({ body: session, delay: 2000 });
      }).as("createSession");
    });

    fixtures.getSessionsV2({ fixture: "sessions/sessionsV2.json" });
    cy.getDataCy("session-launcher-item")
      .first()
      .within(() => {
        cy.getDataCy("start-session-button").click();
      });
    cy.getDataCy("session-data-connector-credentials-modal")
      .contains("button:visible", "Skip")
      .click();
    cy.wait("@createSession");
    cy.url().should("match", /\/p\/.*\/sessions\/show\/.*/);
  });
});

describe("launch sessions with secrets", () => {
  beforeEach(() => {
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
      .getStorageSchema({ fixture: "cloudStorage/storage-schema-s3.json" })
      .resourcePoolsTest()
      .getResourceClass()
      .listProjectV2Members()
      .sessionLaunchers({
        fixture: "projectV2/session-launchers.json",
      })
      .sessionLauncherDataConnectors()
      .sessionLauncherSecrets()
      .sessionServersEmptyV2()
      .sessionImage()
      .newLauncher()
      .environments()
      .listProjectDataConnectors({
        fixture: "dataConnector/empty-list.json",
      })
      .getRepositoryMetadata({
        repositoryUrl: "https://domain.name/repo1.git",
      })
      .getRepositoryMetadata({
        repositoryUrl: "https://domain.name/repo2.git",
      });
    cy.visit("/p/user1-uuid/test-2-v2-project");
  });

  it("launch session without secrets", () => {
    fixtures
      .sessionSecretSlots({
        fixture: "projectV2SessionSecrets/empty_list.json",
      })
      .sessionSecrets({
        fixture: "projectV2SessionSecrets/empty_list.json",
      });

    cy.visit("/p/user1-uuid/test-2-v2-project");
    cy.wait("@readProjectV2");
    cy.wait("@sessionServersEmptyV2");
    cy.wait("@sessionLaunchers");
    cy.wait("@listProjectDataConnectors");

    // ensure the session launcher is there
    cy.getDataCy("session-launcher-item")
      .first()
      .within(() => {
        cy.getDataCy("session-name").should("contain.text", "Session-custom");
        cy.getDataCy("start-session-button").should("contain.text", "Launch");
      });

    // start session
    cy.fixture("sessions/sessionV2.json").then((session) => {
      // eslint-disable-next-line max-nested-callbacks
      cy.intercept("POST", "/api/data/sessions", (req) => {
        req.reply({ body: session, delay: 2000 });
      }).as("createSession");
    });
    fixtures.getSessionsV2({ fixture: "sessions/sessionsV2.json" });
    cy.getDataCy("session-launcher-item")
      .first()
      .within(() => {
        cy.getDataCy("start-session-button").click();
      });
    cy.wait("@getResourceClass");
    cy.url().should("match", /\/p\/.*\/sessions\/.*\/start$/);
    cy.wait("@createSession");
    cy.url().should("match", /\/p\/.*\/sessions\/show\/.*/);
  });

  it("launch session requiring secrets, skipping", () => {
    fixtures.sessionSecretSlots().sessionSecrets();

    cy.visit("/p/user1-uuid/test-2-v2-project");
    cy.wait("@readProjectV2");
    cy.wait("@sessionServersEmptyV2");
    cy.wait("@sessionLaunchers");
    cy.wait("@listProjectDataConnectors");

    // ensure the session launcher is there
    cy.getDataCy("session-launcher-item")
      .first()
      .within(() => {
        cy.getDataCy("session-name").should("contain.text", "Session-custom");
        cy.getDataCy("start-session-button").should("contain.text", "Launch");
      });

    // start session
    cy.fixture("sessions/sessionV2.json").then((session) => {
      // eslint-disable-next-line max-nested-callbacks
      cy.intercept("POST", "/api/data/sessions", (req) => {
        req.reply({ body: session, delay: 2000 });
      }).as("createSession");
    });
    fixtures.getSessionsV2({ fixture: "sessions/sessionsV2.json" });
    cy.getDataCy("session-launcher-item")
      .first()
      .within(() => {
        cy.getDataCy("start-session-button").click();
      });
    cy.wait("@getResourceClass");
    cy.url().should("match", /\/p\/.*\/sessions\/.*\/start$/);

    cy.getDataCy("prerequisites-wizard").should("be.visible");
    cy.getDataCy("session-secrets-modal").should("be.visible");
    cy.getDataCy("prerequisites-wizard-submit").click();

    cy.wait("@createSession");
    cy.url().should("match", /\/p\/.*\/sessions\/show\/.*/);
  });

  it("launch session requiring secrets, saving new secret", () => {
    fixtures.sessionSecretSlots().sessionSecrets();

    cy.visit("/p/user1-uuid/test-2-v2-project");
    cy.wait("@readProjectV2");
    cy.wait("@sessionServersEmptyV2");
    cy.wait("@sessionLaunchers");
    cy.wait("@listProjectDataConnectors");

    // ensure the session launcher is there
    cy.getDataCy("session-launcher-item")
      .first()
      .within(() => {
        cy.getDataCy("session-name").should("contain.text", "Session-custom");
        cy.getDataCy("start-session-button").should("contain.text", "Launch");
      });

    // start session
    cy.fixture("sessions/sessionV2.json").then((session) => {
      // eslint-disable-next-line max-nested-callbacks
      cy.intercept("POST", "/api/data/sessions", (req) => {
        req.reply({ body: session, delay: 2000 });
      }).as("createSession");
    });
    fixtures.getSessionsV2({ fixture: "sessions/sessionsV2.json" });
    cy.getDataCy("session-launcher-item")
      .first()
      .within(() => {
        cy.getDataCy("start-session-button").click();
      });
    cy.wait("@getResourceClass");
    cy.url().should("match", /\/p\/.*\/sessions\/.*\/start$/);

    cy.getDataCy("prerequisites-wizard").should("be.visible");
    cy.getDataCy("session-secrets-modal").should("be.visible");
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

    cy.get("@unreadySecret")
      .contains("button", "Save new secret")
      .should("be.visible")
      .click();
    cy.wait("@patchSessionSecrets").wait("@updatedSessionSecrets");
    cy.getDataCy("prerequisites-wizard-submit").click();

    cy.wait("@createSession");
    cy.url().should("match", /\/p\/.*\/sessions\/show\/.*/);
  });
});

describe("view autostart link", () => {
  beforeEach(() => {
    fixtures
      .config()
      .versions()
      .userTest()
      .listNamespaceV2()
      .dataServicesUser({
        response: {
          id: "0945f006-e117-49b7-8966-4c0842146313",
          username: "user-1",
          email: "user1@email.com",
        },
      })
      .projects()
      .readGroupV2Namespace({ groupSlug: "user1-uuid" })
      .landingUserProjects()
      .readProjectV2()
      .readProjectV2WithoutDocumentation({
        fixture: "projectV2/read-projectV2-empty.json",
      })
      .getStorageSchema({ fixture: "cloudStorage/storage-schema-s3.json" })
      .resourcePoolsTest()
      .getResourceClass()
      .getProjectV2Permissions({ projectId: "01HYJE5FR1JV4CWFMBFJQFQ4RM" })
      .listProjectV2Members()
      .sessionLaunchers({
        fixture: "projectV2/session-launchers.json",
      })
      .sessionLauncherDataConnectors()
      .sessionLauncherSecrets()
      .sessionServersEmptyV2()
      .sessionImage()
      .newLauncher()
      .environments()
      .sessionSecretSlots({
        fixture: "projectV2SessionSecrets/empty_list.json",
      })
      .sessionSecrets({
        fixture: "projectV2SessionSecrets/empty_list.json",
      });
    cy.visit("/p/user1-uuid/test-2-v2-project");
    cy.wait("@readProjectV2WithoutDocumentation");
  });

  it("use autostart link", () => {
    fixtures.testCloudStorage().listProjectDataConnectors().getDataConnector({
      fixture: "dataConnector/data-connector-public.json",
    });

    cy.visit("/p/user1-uuid/test-2-v2-project");
    cy.wait("@readProjectV2WithoutDocumentation");
    cy.wait("@sessionServersEmptyV2");
    cy.wait("@sessionLaunchers");
    cy.wait("@listProjectDataConnectors");

    // check session launcher view and edit session launcher
    cy.getDataCy("session-launcher-item")
      .find('[data-cy="button-with-menu-dropdown"]')
      .click();
    cy.getDataCy("session-launcher-menu-share-link").click();
    cy.contains("Copy Launch Link").should("be.visible");

    // start session
    cy.fixture("sessions/sessionV2.json").then((session) => {
      // eslint-disable-next-line max-nested-callbacks
      cy.intercept("POST", "/api/data/sessions", (req) => {
        const dcOverrides = req.body.data_connectors_overrides;
        expect(dcOverrides).to.have.length(0);
        req.reply({ body: session, delay: 2000 });
      }).as("createSession");
    });
    fixtures.getSessionsV2({ fixture: "sessions/sessionsV2.json" });
    cy.visit(
      "/p/user1-uuid/test-2-v2-project/sessions/01HYJE99XEKWNKPYN8WRB6QA8Z/start",
    );
    cy.wait("@getResourceClass");
    cy.url().should("match", /\/p\/.*\/sessions\/.*\/start$/);
    cy.wait("@createSession");
    cy.url().should("match", /\/p\/.*\/sessions\/show\/.*/);
  });
});

describe("launch sessions with resource quotas", () => {
  beforeEach(() => {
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
      .getStorageSchema({ fixture: "cloudStorage/storage-schema-s3.json" })
      .getResourceClass()
      .listProjectV2Members()
      .sessionLaunchers({
        fixture: "projectV2/session-launchers.json",
      })
      .sessionLauncherDataConnectors()
      .sessionLauncherSecrets()
      .sessionImage()
      .environments()
      .listProjectDataConnectors({
        fixture: "dataConnector/empty-list.json",
      })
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
    cy.visit("/p/user1-uuid/test-2-v2-project");
    cy.wait("@readProjectV2");
  });

  it("launch session without resource limits", () => {
    fixtures.resourcePoolsTest().sessionServersEmptyV2();
    cy.visit("/p/user1-uuid/test-2-v2-project");
    cy.wait("@readProjectV2");
    cy.wait("@sessionServersEmptyV2");
    cy.wait("@sessionLaunchers");
    cy.wait("@listProjectDataConnectors");

    // ensure the session launcher is there
    cy.getDataCy("session-launcher-item")
      .first()
      .within(() => {
        cy.getDataCy("session-name").should("contain.text", "Session-custom");
        cy.getDataCy("start-session-button").should("contain.text", "Launch");
      });

    // start session
    cy.fixture("sessions/sessionV2.json").then((session) => {
      // eslint-disable-next-line max-nested-callbacks
      cy.intercept("POST", "/api/data/sessions", (req) => {
        req.reply({ body: session, delay: 2000 });
      }).as("createSession");
    });
    fixtures.getSessionsV2({ fixture: "sessions/sessionsV2.json" });
    cy.getDataCy("session-launcher-item")
      .first()
      .within(() => {
        cy.getDataCy("start-session-button").click();
      });
    cy.wait("@getResourceClass");
    cy.url().should("match", /\/p\/.*\/sessions\/.*\/start$/);
    cy.wait("@createSession");
    cy.url().should("match", /\/p\/.*\/sessions\/show\/.*/);
  });

  it("launch session with resource quota consumed", () => {
    fixtures
      .resourcePoolsTest({
        fixture: "dataServices/resource-pools-consumed.json",
      })
      .sessionServersEmptyV2();
    cy.visit("/p/user1-uuid/test-2-v2-project");
    cy.wait("@readProjectV2");
    cy.wait("@sessionServersEmptyV2");
    cy.wait("@sessionLaunchers");
    cy.wait("@listProjectDataConnectors");

    // ensure the session launcher is there
    cy.getDataCy("session-launcher-item")
      .first()
      .within(() => {
        cy.getDataCy("session-name").should("contain.text", "Session-custom");
        cy.getDataCy("start-session-button").should(
          "contain.text",
          "Quota Reached",
        );
      })
      .click();
    cy.getDataCy("session-view-resource-class-availability").should(
      "contain.text",
      "Usage quota for this resource pool has been reached",
    );
    cy.getDataCy("session-launcher-close-offcanvas-button").click();

    // start session
    cy.fixture("sessions/sessionV2.json").then((session) => {
      // eslint-disable-next-line max-nested-callbacks
      cy.intercept("POST", "/api/data/sessions", (req) => {
        req.reply({ body: session, delay: 2000 });
      }).as("createSession");
    });
    fixtures.getSessionsV2({ fixture: "sessions/sessionsV2.json" });
    cy.getDataCy("session-launcher-item")
      .first()
      .within(() => {
        cy.getDataCy("start-session-button").should("be.disabled");
        cy.getDataCy("button-with-menu-dropdown").click();
        cy.getDataCy("start-custom-session-button").click();
      });
    cy.wait("@getResourcePools");
    cy.get(".modal-body").within(() => {
      cy.get("p").should(
        "contain.text",
        "Please select one of your available resource classes to continue.",
      );
      cy.contains("Select...").should("be.visible").click();
    });
    cy.get("[role='listbox']")
      .should("be.visible")
      .within(() => {
        cy.contains("0h available").should("be.visible");
        cy.contains("200h available").should("be.visible").click();
      });
    cy.get("button").contains("Launch session").click();
    cy.contains("200h of compute time until quota is used").should(
      "be.visible",
    );
  });

  it("resume session with resource quota consumed", () => {
    fixtures
      .resourcePoolsTest({
        fixture: "dataServices/resource-pools-consumed.json",
      })
      .getSessionsV2({ fixture: "sessions/sessionsV2Paused.json" });
    cy.visit("/p/user1-uuid/test-2-v2-project");
    cy.wait("@readProjectV2");
    cy.wait("@getSessionsV2");
    cy.wait("@sessionLaunchers");
    cy.wait("@listProjectDataConnectors");
    cy.wait("@getResourcePools");

    cy.getDataCy("session-launcher-item")
      .first()
      .within(() => {
        cy.getDataCy("start-session-button").should("be.disabled");
        // The resume button should not be disabled at the moment
        // cy.getDataCy("resume-session-button").should("be.disabled");
        cy.getDataCy("resume-session-button").should("be.enabled");
      });
  });
});

describe("launch session prerequisites", () => {
  beforeEach(() => {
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
      .getStorageSchema({ fixture: "cloudStorage/storage-schema-s3.json" })
      .resourcePoolsTest()
      .getResourceClass()
      .listProjectV2Members()
      .sessionLaunchers({
        fixture: "projectV2/session-launchers.json",
      })
      .sessionLauncherDataConnectors()
      .sessionLauncherSecrets()
      .sessionServersEmptyV2()
      .sessionImage()
      .environments()
      .listProjectDataConnectors({
        fixture: "dataConnector/empty-list.json",
      })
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
    cy.intercept("GET", "/api/data/user/ssh_keys", { body: [] }).as(
      "getUserSshKeys",
    );
    cy.visit("/p/user1-uuid/test-2-v2-project");
    cy.wait("@readProjectV2");
  });

  it("launch session requiring an SSH key", () => {
    fixtures.sessionLaunchers({
      fixture: "projectV2/session-launchers-ssh.json",
    });
    cy.visit("/p/user1-uuid/test-2-v2-project");
    cy.wait("@readProjectV2");
    cy.wait("@sessionServersEmptyV2");
    cy.wait("@sessionLaunchers");
    cy.wait("@listProjectDataConnectors");

    cy.fixture("sessions/sessionV2.json").then((session) => {
      // eslint-disable-next-line max-nested-callbacks
      cy.intercept("POST", "/api/data/sessions", (req) => {
        req.reply({ body: session, delay: 2000 });
      }).as("createSession");
    });
    fixtures.getSessionsV2({ fixture: "sessions/sessionsV2.json" });
    cy.getDataCy("session-launcher-item")
      .first()
      .within(() => {
        cy.getDataCy("start-session-button").click();
      });
    cy.wait("@getResourceClass");
    cy.url().should("match", /\/p\/.*\/sessions\/.*\/start$/);
    cy.getDataCy("session-ssh-key-required-modal").should("be.visible");
    cy.getDataCy("session-ssh-key-required-warning").should(
      "contain.text",
      "You have not set up an SSH key yet. Without one, you will not be able to connect to the session over SSH.",
    );
    cy.getDataCy("prerequisites-wizard-submit").click();
    cy.wait("@createSession");
    cy.url().should("match", /\/p\/.*\/sessions\/show\/.*/);
  });

  it("launch session with an expired data connector", () => {
    fixtures
      .listProjectDataConnectors()
      .getDataConnector({
        fixture: "dataConnector/data-connector-expired.json",
      })
      .dataConnectorSecrets({
        fixture: "dataConnector/data-connector-secrets-empty.json",
      });
    cy.visit("/p/user1-uuid/test-2-v2-project");
    cy.wait("@readProjectV2");
    cy.wait("@sessionServersEmptyV2");
    cy.wait("@sessionLaunchers");
    cy.wait("@listProjectDataConnectors");

    cy.fixture("sessions/sessionV2.json").then((session) => {
      // eslint-disable-next-line max-nested-callbacks
      cy.intercept("POST", "/api/data/sessions", (req) => {
        const override = req.body.data_connectors_overrides[0];
        expect(override.skip).to.equal(true);
        expect(override.data_connector_id).to.equal("ULID-1");
        req.reply({ body: session, delay: 2000 });
      }).as("createSession");
    });
    fixtures.getSessionsV2({ fixture: "sessions/sessionsV2.json" });
    cy.getDataCy("session-launcher-item")
      .first()
      .within(() => {
        cy.getDataCy("start-session-button").click();
      });
    cy.wait("@getResourceClass");
    cy.url().should("match", /\/p\/.*\/sessions\/.*\/start$/);
    cy.getDataCy("session-expired-data-connectors-modal").should("be.visible");
    cy.getDataCy("session-expired-data-connectors-warning").should(
      "contain.text",
      "1 data connector that has expired",
    );
    cy.getDataCy("prerequisites-wizard-submit").click();
    cy.wait("@createSession");
    cy.url().should("match", /\/p\/.*\/sessions\/show\/.*/);
  });

  it("shows every missing launch prerequisite and navigates without launching", () => {
    mockAllMissingLaunchPrerequisites();
    cy.visit("/p/user1-uuid/test-2-v2-project");
    cy.wait("@readProjectV2");
    cy.wait("@sessionServersEmptyV2");
    cy.wait("@sessionLaunchers");
    cy.wait("@listProjectDataConnectors");
    cy.getDataCy("session-launcher-item")
      .first()
      .within(() => {
        cy.getDataCy("start-session-button").click();
      });
    cy.url().should("match", /\/p\/.*\/sessions\/.*\/start$/);
    cy.getDataCy("prerequisites-wizard").should("be.visible");

    assertWizardStepList();
    cy.getDataCy("prerequisites-wizard-skip-all-panel").should("be.disabled");
    cy.getDataCy("prerequisites-wizard-skip-all-note-panel").should(
      "contain.text",
      "Finish resource class first.",
    );

    LAUNCH_WIZARD_STEPS.forEach((step, index) => {
      assertWizardStep(step);
      const nextStep = LAUNCH_WIZARD_STEPS[index + 1];
      if (nextStep == null || step.continueLabel == null) {
        return;
      }
      cy.getDataCy("prerequisites-wizard-continue")
        .should("contain.text", step.continueLabel)
        .click();
    });

    goToWizardStep(LAUNCH_WIZARD_STEPS[0]);
    cy.getDataCy("prerequisites-wizard-submit").should("not.exist");
    goToWizardStep(LAUNCH_WIZARD_STEPS[2]);
    goToWizardStep(LAUNCH_WIZARD_STEPS[LAUNCH_WIZARD_STEPS.length - 1]);
    cy.getDataCy("prerequisites-wizard-continue").should("not.exist");
    cy.getDataCy("prerequisites-wizard-submit")
      .should("be.visible")
      .and("be.disabled")
      .and("contain.text", "Skip all and launch session");
    cy.get("@createSession.all").should("have.length", 0);
  });

  it("launch session with no available resource pool", () => {
    cy.intercept("GET", "/api/data/resource_pools*", { body: [] }).as(
      "getResourcePools",
    );
    cy.visit("/p/user1-uuid/test-2-v2-project");
    cy.wait("@readProjectV2");
    cy.wait("@sessionServersEmptyV2");
    cy.wait("@sessionLaunchers");
    cy.wait("@listProjectDataConnectors");

    cy.getDataCy("session-launcher-item")
      .first()
      .within(() => {
        cy.getDataCy("start-session-button").click();
      });
    cy.wait("@getResourceClass");
    cy.url().should("match", /\/p\/.*\/sessions\/.*\/start$/);
    cy.contains("Error on loading available session resource pools").should(
      "be.visible",
    );
  });
});

describe("session alerts on session show page", () => {
  const sessionName = "renku-2-86688c93091df68dffdc594bfd022ce3";
  const sessionShowPagePath = `/p/user1-uuid/test-2-v2-project/sessions/show/${sessionName}`;

  beforeEach(() => {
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
      .resourcePoolsTest()
      .listProjectV2Members()
      .sessionLaunchers({
        fixture: "projectV2/session-launchers.json",
      })
      .getSessionsV2({ fixture: "sessions/sessionsV2.json" })
      .sessionImage()
      .newLauncher()
      .environments();
  });

  it("shows tooltip when there are no active alerts", () => {
    cy.intercept("GET", "/api/data/alerts*", { body: [] }).as("getAlerts");

    cy.visit(sessionShowPagePath);
    cy.wait("@readProjectV2WithoutDocumentation");
    cy.wait("@sessionLaunchers");
    cy.wait("@getSessionsV2");
    cy.wait("@getAlerts");

    cy.getDataCy("session-alerts").trigger("mouseover");
    cy.contains(".tooltip", "Session alerts").should("be.visible");
    cy.get(".session-alerts-popover").should("not.exist");
  });

  it("shows active alert status and closes popover with the close button", () => {
    cy.intercept("GET", "/api/data/alerts*", {
      body: [
        {
          id: "01J00QXZ",
          title: "Session warning",
          message: "A test alert message. [Link](https://example.com)",
          event_type: "test",
          user_id: "user1-uuid",
          session_name: sessionName,
          creation_date: "2026-07-10T12:00:00Z",
          resolved_date: null,
        },
        {
          id: "01J00QXY",
          title: "Session error",
          message:
            "A test error message. [Link](https://example.com) [Link](https://example.com)",
          event_type: "test",
          user_id: "user1-uuid",
          session_name: sessionName,
          creation_date: "2026-07-10T12:00:00Z",
          resolved_date: null,
        },
      ],
    }).as("getAlerts");

    cy.visit(sessionShowPagePath);
    cy.wait("@readProjectV2WithoutDocumentation");
    cy.wait("@sessionLaunchers");
    cy.wait("@getSessionsV2");
    cy.wait("@getAlerts");

    cy.get(".session-alerts-popover").should("be.visible");
    cy.getDataCy("session-alerts-close").should("be.visible").click();
    cy.get(".session-alerts-popover").should("not.exist");

    cy.getDataCy("session-alerts").click();
    cy.get(".session-alerts-popover").should("be.visible");
    cy.contains(".popover-header", "Session alerts").should("be.visible");
    cy.contains(".popover-body", "A test alert message.").should("be.visible");
  });
});

const LAUNCHER_RESOURCE_CLASS_ID = 2;

const LAUNCH_DATA_CONNECTORS = [
  expiredDataConnector("ULID-1", "Expired connector 1"),
  expiredDataConnector("ULID-2", "Expired connector 2"),
  expiredDataConnector("ULID-3", "Expired connector 3"),
  credentialDataConnector("ULID-4", "Storage credentials 1"),
  credentialDataConnector("ULID-5", "Storage credentials 2"),
];

const SESSION_SECRET_SLOTS = [1, 2, 3].map((index) => ({
  id: `SECRET-SLOT-${index}`,
  project_id: "THEPROJECTULID26CHARACTERS",
  name: `Session secret ${index}`,
  filename: `session_secret_${index}`,
  etag: `"SECRET-${index}"`,
}));

interface LaunchWizardStep {
  id: string;
  label: string;
  summaries: string[];
  continueLabel?: string;
  content: string[];
}

const LAUNCH_WIZARD_STEPS: LaunchWizardStep[] = [
  {
    id: "resourceClass",
    label: "Resource class",
    summaries: ["Required"],
    continueLabel: "Continue to repositories",
    content: [
      "You do not have access to the default resource class of this session launcher.",
    ],
  },
  {
    id: "repositories",
    label: "Repositories",
    summaries: ["0 of 2 resolved", "2 pending"],
    continueLabel: "Skip all and continue to expired data connectors",
    content: ["2 repositories", "repo1", "repo2"],
  },
  {
    id: "expiredDataConnectors",
    label: "Expired data connectors",
    summaries: ["0 of 3 resolved", "3 pending"],
    continueLabel: "Skip all and continue to session secrets",
    content: [
      "3 data connectors that have expired",
      "Expired connector 1",
      "Expired connector 2",
      "Expired connector 3",
    ],
  },
  {
    id: "sessionSecrets",
    label: "Session secrets",
    summaries: ["0 of 3 resolved", "3 pending"],
    continueLabel: "Skip all and continue to SSH key",
    content: [
      "3 session secrets",
      "Session secret 1",
      "Session secret 2",
      "Session secret 3",
    ],
  },
  {
    id: "sshKey",
    label: "SSH key",
    summaries: ["0 of 1 resolved", "1 pending"],
    continueLabel: "Skip all and continue to storage credentials",
    content: ["1 SSH key", "You have not set up an SSH key"],
  },
  {
    id: "storageCredentials",
    label: "Storage credentials",
    summaries: ["0 of 2 resolved", "2 pending"],
    content: [
      "2 data connectors",
      "Storage credentials 1",
      "Storage credentials 2",
    ],
  },
];

function mockAllMissingLaunchPrerequisites() {
  cy.fixture("dataServices/resource-pools.json").then((pools) => {
    cy.intercept("GET", "/api/data/resource_pools*", {
      body: withLauncherClassUnavailable(pools),
    }).as("getResourcePools");
  });
  cy.intercept("GET", "/api/data/projects/*/data_connector_links", {
    body: LAUNCH_DATA_CONNECTORS.map((connector) => ({
      id: `LINK-${connector.id}`,
      data_connector_id: connector.id,
      project_id: "THEPROJECTULID26CHARACTERS",
      creation_date: "2023-11-15T09:55:59Z",
      created_by: { id: "user1-uuid" },
    })),
  }).as("listProjectDataConnectors");
  cy.intercept("GET", "/api/data/data_connectors/*", (req) => {
    const id = req.url.split("?")[0].split("/").pop();
    const connector = LAUNCH_DATA_CONNECTORS.find((item) => item.id === id);
    req.reply(
      connector == null ? { statusCode: 404, body: {} } : { body: connector },
    );
  }).as("getDataConnector");
  cy.intercept("GET", "/api/data/data_connectors/*/secrets", { body: [] }).as(
    "getDataConnectorSecrets",
  );
  cy.intercept("GET", "/api/data/projects/*/session_secret_slots", {
    body: SESSION_SECRET_SLOTS,
  }).as("sessionSecretSlots");
  cy.intercept("GET", "/api/data/projects/*/session_secrets", { body: [] }).as(
    "sessionSecrets",
  );
  cy.intercept("GET", "/api/data/user/secrets*", { body: [] }).as(
    "listUserSecrets",
  );
  cy.intercept("GET", "/api/data/user/ssh_keys", { body: [] }).as(
    "getUserSshKeys",
  );
  cy.intercept("GET", "/api/data/repository?*", {
    fixture: "repositories/repository-metadata-required.json",
  }).as("getRepositoryMetadata");
  cy.intercept("POST", "/api/data/sessions", () => {
    throw new Error("The prerequisites wizard must not launch a session.");
  }).as("createSession");
  fixtures.sessionLaunchers({
    fixture: "projectV2/session-launchers-ssh.json",
  });
}

function assertWizardStepList() {
  cy.getDataCy("prerequisites-wizard-panel")
    .find("ol > li")
    .should("have.length", LAUNCH_WIZARD_STEPS.length);
  LAUNCH_WIZARD_STEPS.forEach((step) => {
    const stepButton = () =>
      cy.getDataCy(`prerequisites-wizard-step-${step.id}-panel`);
    stepButton().should("contain.text", step.label);
    step.summaries.forEach((summary) => {
      stepButton().should("contain.text", summary);
    });
  });
}

function assertWizardStep(step: LaunchWizardStep) {
  assertWizardStepHeading(step);
  cy.getDataCy("prerequisites-wizard-step-content").within(() => {
    step.content.forEach((text) => {
      cy.contains(text).should("exist");
    });
  });
}

function assertWizardStepHeading(step: LaunchWizardStep) {
  cy.getDataCy(`prerequisites-wizard-step-${step.id}-panel`).should(
    "have.attr",
    "aria-current",
    "step",
  );
  cy.getDataCy("prerequisites-wizard-step-content")
    .contains("h3", step.label)
    .should("be.visible");
}

function goToWizardStep(step: LaunchWizardStep) {
  cy.getDataCy(`prerequisites-wizard-step-${step.id}-panel`).click();
  assertWizardStepHeading(step);
}

function withLauncherClassUnavailable(
  pools: { classes?: { id: number; matching?: boolean }[] }[],
) {
  return pools.map((pool) => ({
    ...pool,
    classes: pool.classes?.map((resourceClass) =>
      resourceClass.id === LAUNCHER_RESOURCE_CLASS_ID
        ? { ...resourceClass, matching: false }
        : resourceClass,
    ),
  }));
}

function expiredDataConnector(id: string, name: string) {
  return {
    id,
    name,
    namespace: "user1-uuid",
    slug: id.toLowerCase(),
    storage: {
      storage_type: "s3",
      configuration: { type: "s3", provider: "AWS" },
      source_path: `bucket/${id}`,
      target_path: `external_storage/${id}`,
      readonly: true,
      sensitive_fields: [],
    },
    creation_date: "2023-11-15T09:55:59Z",
    created_by: { id: "user1-uuid" },
    visibility: "public",
    expires_at: "2020-01-01T00:00:00Z",
  };
}

function credentialDataConnector(id: string, name: string) {
  return {
    ...expiredDataConnector(id, name),
    expires_at: null,
    storage: {
      storage_type: "s3",
      configuration: {
        type: "s3",
        provider: "AWS",
        access_key_id: "<sensitive>",
        secret_access_key: "<sensitive>",
      },
      source_path: `bucket/${id}`,
      target_path: `external_storage/${id}`,
      readonly: true,
      sensitive_fields: [
        sensitiveField(
          "access_key_id",
          "AWS Access Key ID.\n\nLeave blank for anonymous access or runtime credentials.",
        ),
        sensitiveField(
          "secret_access_key",
          "AWS Secret Access Key (password).\n\nLeave blank for anonymous access or runtime credentials.",
        ),
      ],
    },
  };
}

function sensitiveField(name: string, help: string) {
  return {
    name,
    help,
    provider: "",
    default: "",
    default_str: "",
    required: false,
    sensitive: true,
    advanced: false,
    exclusive: false,
  };
}
