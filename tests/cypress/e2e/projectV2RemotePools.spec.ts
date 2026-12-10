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
const CSCS_LAUNCHER_ID = "01HYJE99XEKWNKPYN8WRB6QA8Z";
const CLUSTER_LAUNCHER_ID = "01HYJE99XEKWNKPYN8WRB6QA9A";
const CSCS_LAUNCHER_URL = `${PROJECT_PATH}#launcher-${CSCS_LAUNCHER_ID}`;
const CSCS_RESOURCE_CLASS_ID = 2;
const CLUSTER_RESOURCE_CLASS_ID = 21;

const CSCS_CONFIGURED_LAUNCHERS_FIXTURE =
  "projectV2/session-launchers-remote-cscs-slurm-account.json";
const CLUSTER_LAUNCHERS_FIXTURE =
  "projectV2/session-launchers-remote-cluster.json";

function remotePoolFixtures() {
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
    .readProjectV2WithoutDocumentation({
      fixture: "projectV2/read-projectV2-empty.json",
    })
    .getStorageSchema({ fixture: "cloudStorage/storage-schema-s3.json" })
    .listProjectV2Members()
    .getProjectV2Permissions()
    .sessionLaunchers({ fixture: "projectV2/session-launchers.json" })
    .sessionLauncherDataConnectors()
    .sessionLauncherSecrets()
    .sessionServersEmptyV2()
    .resourcePoolsTest({ fixture: "dataServices/resource-pools-remote.json" })
    .getResourceClassFromPools({
      fixture: "dataServices/resource-pools-remote.json",
    })
    .environments()
    .sessionSecretSlots({
      fixture: "projectV2SessionSecrets/empty_list.json",
    })
    .sessionSecrets({
      fixture: "projectV2SessionSecrets/empty_list.json",
    })
    .listProjectDataConnectors({ fixture: "dataConnector/empty-list.json" })
    .sessionImage({ platforms: ["linux/amd64"] })
    .listConnectedServicesProviders({
      fixture: "connectedServicesV2/providers-cscs.json",
    })
    .listConnectedServicesConnections({
      fixture: "connectedServicesV2/connections-cscs.json",
    });
}

function visitProjectPage() {
  cy.visit(PROJECT_PATH);
  cy.wait("@readProjectV2WithoutDocumentation", { timeout: 20000 });
  cy.wait("@sessionLaunchers", { timeout: 20000 });
  cy.wait("@getResourcePools", { timeout: 20000 });
}

function interceptCreateSession() {
  fixtures
    .createSessionV2()
    .getSessionsV2({ fixture: "sessions/sessionsV2.json" });
}

function selectResourceClass(name: string) {
  cy.getDataCy("session-class-select").children().first().click();
  cy.get("[role='listbox']").contains("span.text-break", name).click();
}

function assertCscsRequirementsInWizard() {
  cy.getDataCy("prerequisites-wizard").should("be.visible");
  cy.getDataCy("session-remote-pool-modal").should("not.exist");
  cy.getDataCy("prerequisites-wizard-panel")
    .find("ol > li")
    .should("have.length", 1);
  cy.getDataCy("prerequisites-wizard-step-resourceClass-panel")
    .should("have.attr", "aria-current", "step")
    .and("have.attr", "aria-label", "Resource class, 1 pending")
    .and("contain.text", "1 pending");
  cy.getDataCy("prerequisites-wizard-step-content").within(() => {
    cy.contains(
      "This session launcher uses a remote resource pool with requirements to review.",
    ).should("be.visible");
    cy.getDataCy("remote-pool-launch-notice").should("be.visible");
    cy.getDataCy("session-class-remote-alert")
      .should("contain.text", "through FirecREST")
      .and("contain.text", "CSCS Eiger")
      .and("contain.text", "linux/amd64");
    cy.getDataCy("remote-pool-launch-env")
      .should("contain.text", "SLURM_ACCOUNT")
      .and("contain.text", "your CSCS project")
      .and("contain.text", "g159")
      .contains("a", "CSCS guide")
      .should("have.attr", "href");
    cy.getDataCy("image-platform-mismatch").should("not.exist");
    cy.getDataCy("remote-pool-launch-integration").should("not.exist");
  });
  cy.getDataCy("prerequisites-wizard-submit")
    .should("be.enabled")
    .and("contain.text", "Skip all and launch session");
}

function visitStartPage(launcherId: string, search = "") {
  cy.visit(`${PROJECT_PATH}/sessions/${launcherId}/start${search}`);
  cy.wait("@getResourcePools");
  cy.wait("@getResourceClass");
}

describe("remote resource pools - launcher card", () => {
  beforeEach(() => {
    remotePoolFixtures();
  });

  it("warns about the variables required by the pool", () => {
    visitProjectPage();

    cy.getDataCy("session-launcher-item")
      .first()
      .within(() => {
        cy.getDataCy("remote-pool-env-variables-badge").should(
          "contain.text",
          "Metadata missing",
        );
      });

    cy.getDataCy("remote-pool-env-variables-badge").focus();
    cy.getDataCy("remote-pool-env-variables-details")
      .should("be.visible")
      .and("contain.text", "CSCS Eiger")
      .and("contain.text", "SLURM_ACCOUNT")
      .and("contain.text", "your CSCS project")
      .and("contain.text", "g159");
    cy.getDataCy("remote-pool-env-variables-details")
      .contains("a", "CSCS guide")
      .should("have.attr", "href");
  });

  it("does not warn when the launcher sets the required variables", () => {
    fixtures.sessionLaunchers({ fixture: CSCS_CONFIGURED_LAUNCHERS_FIXTURE });
    visitProjectPage();

    cy.getDataCy("session-launcher-item")
      .first()
      .within(() => {
        cy.getDataCy("session-name").should("contain.text", "Session-custom");
        cy.getDataCy("remote-pool-env-variables-badge").should("not.exist");
      });
  });

  it("does not require variables on remote clusters", () => {
    fixtures.sessionLaunchers({ fixture: CLUSTER_LAUNCHERS_FIXTURE });
    visitProjectPage();

    cy.getDataCy("session-launcher-item")
      .first()
      .within(() => {
        cy.getDataCy("session-name").should("contain.text", "Session-cluster");
        cy.getDataCy("remote-pool-env-variables-badge").should("not.exist");
      });
  });

  it("shows the remote pool on running sessions", () => {
    fixtures.sessionLaunchers({ fixture: CSCS_CONFIGURED_LAUNCHERS_FIXTURE });
    fixtures.getSessionsV2({
      fixture: "sessions/sessionsV2-remote-cscs.json",
    });
    visitProjectPage();
    cy.wait("@getSessionsV2");

    cy.getDataCy("session-item")
      .first()
      .within(() => {
        cy.getDataCy("session-remote-pool").should(
          "contain.text",
          "Remote pool",
        );
      });
  });
});

describe("remote resource pools - launcher side panel", () => {
  beforeEach(() => {
    remotePoolFixtures();
  });

  function openLauncherPanel() {
    cy.getDataCy("session-launcher-item").first().click();
    cy.getDataCy("session-view-resource-class-heading").should("be.visible");
  }

  function focusResourceClassRemotePoolBadge() {
    cy.getDataCy("session-view-resource-class-heading")
      .closest(".card")
      .find("[data-cy='session-remote-pool']")
      .should("contain.text", "Remote pool")
      .focus();
  }

  it("describes the remote pool and its warnings", () => {
    fixtures.listConnectedServicesConnections({ empty: true });
    visitProjectPage();
    openLauncherPanel();
    cy.wait("@listConnections");

    focusResourceClassRemotePoolBadge();
    cy.get(".popover")
      .should("contain.text", "HPC resource pool")
      .and("contain.text", "CSCS Eiger");
    cy.getDataCy("session-remote-pool-details")
      .should("contain.text", "linux/amd64")
      .and("contain.text", "can be preempted");
    cy.getDataCy("session-remote-pool-connect")
      .should("contain.text", "CSCS account is not connected")
      .find("a")
      .should("have.attr", "href")
      .and("include", "/integrations");
    cy.getDataCy("image-platform-mismatch").should("not.exist");
  });

  it("does not warn when the pool requirements are met", () => {
    fixtures.sessionLaunchers({ fixture: CSCS_CONFIGURED_LAUNCHERS_FIXTURE });
    visitProjectPage();
    openLauncherPanel();
    cy.wait("@listConnections");
    cy.wait("@getSessionImage");

    cy.getDataCy("remote-pool-env-variables-alert").should("not.exist");
    focusResourceClassRemotePoolBadge();
    cy.getDataCy("session-remote-pool-details").should("be.visible");
    cy.getDataCy("session-remote-pool-connect").should("not.exist");
    cy.getDataCy("image-platform-mismatch").should("not.exist");
  });

  it("warns when the image does not support the pool platform", () => {
    fixtures.sessionLaunchers({ fixture: CSCS_CONFIGURED_LAUNCHERS_FIXTURE });
    fixtures.sessionImage({ platforms: ["linux/arm64"] });
    visitProjectPage();
    openLauncherPanel();
    cy.wait("@getSessionImage");

    focusResourceClassRemotePoolBadge();
    cy.getDataCy("session-remote-pool-details")
      .find("[data-cy='image-platform-mismatch']")
      .should("be.visible")
      .and("contain.text", "linux/arm64");
  });

  it("describes remote clusters without HPC requirements", () => {
    fixtures.sessionLaunchers({ fixture: CLUSTER_LAUNCHERS_FIXTURE });
    visitProjectPage();
    openLauncherPanel();

    cy.getDataCy("remote-pool-env-variables-alert").should("not.exist");
    focusResourceClassRemotePoolBadge();
    cy.get(".popover")
      .should("contain.text", "Remote resource pool")
      .and("contain.text", "Remote cluster");
    cy.getDataCy("session-remote-pool-connect").should("not.exist");
  });

  it("shows the missing variables and lets users add them", () => {
    fixtures.editLauncher();
    visitProjectPage();
    openLauncherPanel();

    cy.getDataCy("remote-pool-env-variables-alert")
      .should("contain.text", "SLURM_ACCOUNT")
      .and("contain.text", "CSCS Eiger")
      .and("contain.text", "your CSCS project");
    cy.getDataCy("remote-pool-open-launcher").should("not.exist");

    cy.getDataCy("remote-pool-env-variables-edit").click();
    cy.getDataCy("remote-pool-env-variables-info")
      .should("be.visible")
      .and("contain.text", "CSCS Eiger");
    cy.getDataCy("remote-pool-env-variables-info-SLURM_ACCOUNT").should(
      "contain.text",
      "your CSCS project",
    );

    // Add the variable from the requirements and fill its value
    cy.getDataCy("remote-pool-env-variables-add-SLURM_ACCOUNT").click();
    cy.getDataCy("remote-pool-env-variables-add-SLURM_ACCOUNT").should(
      "not.exist",
    );
    cy.getDataCy("env-variables-input_2-name").should(
      "have.value",
      "SLURM_ACCOUNT",
    );
    cy.getDataCy("env-variables-input_2-value").should("be.focused");
    cy.getDataCy("env-variables-input_2-value").type("g159");

    cy.getDataCy("edit-session-button").click();
    cy.wait("@editLauncher")
      .its("request.body.env_variables")
      .should("deep.include", { name: "SLURM_ACCOUNT", value: "g159" });
  });

  it("informs about remote pools when changing the resource class", () => {
    fixtures.sessionLaunchers({ fixture: CLUSTER_LAUNCHERS_FIXTURE });
    visitProjectPage();
    openLauncherPanel();

    cy.getDataCy("session-view-resource-class-edit-button").click();
    cy.getDataCy("set-resource-class-header").should("be.visible");

    // The current class is on the remote cluster
    cy.getDataCy("session-class-remote-alert")
      .should("contain.text", "on a remote cluster")
      .and("contain.text", "Remote cluster");

    // Switching to the CSCS pool updates the alert
    selectResourceClass("eiger small");
    cy.getDataCy("session-class-remote-alert")
      .should("contain.text", "through FirecREST")
      .and("contain.text", "CSCS Eiger")
      .and("contain.text", "linux/amd64");

    // Local pools do not show the alert
    selectResourceClass("public class 1");
    cy.getDataCy("session-class-remote-alert").should("not.exist");
  });
});

describe("remote resource pools - session launch", () => {
  beforeEach(() => {
    remotePoolFixtures();
  });

  it("asks to review the missing variable and still launches the CSCS class", () => {
    interceptCreateSession();
    visitStartPage(CSCS_LAUNCHER_ID);

    assertCscsRequirementsInWizard();

    cy.getDataCy("prerequisites-wizard-submit").click();
    cy.wait("@createSession")
      .its("request.body")
      .should((body) => {
        expect(body.resource_class_id).to.equal(CSCS_RESOURCE_CLASS_ID);
        expect(body.env_variable_overrides).to.deep.equal([]);
      });
    cy.getDataCy("prerequisites-wizard").should("not.exist");
    cy.url().should("match", /\/p\/.*\/sessions\/show\/.*/);
  });

  it("goes back to the project when cancelling", () => {
    visitStartPage(CSCS_LAUNCHER_ID);

    cy.getDataCy("prerequisites-wizard").should("be.visible");
    cy.getDataCy("prerequisites-wizard-cancel").click();
    cy.location("pathname").should("eq", PROJECT_PATH);
  });

  it("links to the launcher so the required variables can be edited", () => {
    visitStartPage(CSCS_LAUNCHER_ID);

    assertCscsRequirementsInWizard();
    cy.getDataCy("remote-pool-open-launcher")
      .should("contain.text", "Open launcher")
      .and("have.attr", "href", CSCS_LAUNCHER_URL)
      .and("have.attr", "target", "_blank");
    cy.getDataCy("prerequisites-wizard").should("be.visible");
  });

  it("launches directly when the launch link sets the variable", () => {
    interceptCreateSession();
    visitStartPage(CSCS_LAUNCHER_ID, "?SLURM_ACCOUNT=g159");

    cy.wait("@createSession")
      .its("request.body")
      .should((body) => {
        expect(body.resource_class_id).to.equal(CSCS_RESOURCE_CLASS_ID);
        expect(body.env_variable_overrides).to.deep.include({
          name: "SLURM_ACCOUNT",
          value: "g159",
        });
      });
    cy.getDataCy("prerequisites-wizard").should("not.exist");
    cy.getDataCy("session-remote-pool-modal").should("not.exist");
  });

  it("warns about an incompatible image and still launches", () => {
    fixtures.sessionLaunchers({ fixture: CSCS_CONFIGURED_LAUNCHERS_FIXTURE });
    fixtures.sessionImage({ platforms: ["linux/arm64"] });
    interceptCreateSession();
    visitStartPage(CSCS_LAUNCHER_ID);
    cy.wait("@getSessionImage");

    cy.getDataCy("prerequisites-wizard").should("be.visible");
    cy.getDataCy("session-remote-pool-modal").should("not.exist");
    cy.getDataCy("prerequisites-wizard-step-content").within(() => {
      cy.getDataCy("session-class-remote-alert")
        .should("be.visible")
        .and("contain.text", "CSCS Eiger")
        .and("contain.text", "linux/amd64");
      cy.getDataCy("image-platform-mismatch")
        .should("be.visible")
        .and("contain.text", "linux/arm64");
      cy.getDataCy("remote-pool-launch-env").should("not.exist");
    });
    cy.getDataCy("prerequisites-wizard-step-resourceClass-panel").should(
      "have.attr",
      "aria-label",
      "Resource class, 1 pending",
    );
    cy.getDataCy("prerequisites-wizard-submit")
      .should("be.enabled")
      .and("contain.text", "Skip all and launch session")
      .click();
    cy.wait("@createSession")
      .its("request.body.resource_class_id")
      .should("eq", CSCS_RESOURCE_CLASS_ID);
    cy.url().should("match", /\/p\/.*\/sessions\/show\/.*/);
  });

  it("counts an incompatible image and a missing variable as two pending warnings", () => {
    fixtures.sessionImage({ platforms: ["linux/arm64"] });
    interceptCreateSession();
    visitStartPage(CSCS_LAUNCHER_ID);
    cy.wait("@getSessionImage");

    cy.getDataCy("prerequisites-wizard").should("be.visible");
    cy.getDataCy("session-remote-pool-modal").should("not.exist");
    cy.getDataCy("prerequisites-wizard-step-content").within(() => {
      cy.getDataCy("image-platform-mismatch")
        .should("be.visible")
        .and("contain.text", "linux/arm64");
      cy.getDataCy("remote-pool-launch-env").should(
        "contain.text",
        "SLURM_ACCOUNT",
      );
    });
    cy.getDataCy("prerequisites-wizard-step-resourceClass-panel")
      .should("have.attr", "aria-label", "Resource class, 2 pending")
      .and("contain.text", "2 pending");
    cy.getDataCy("prerequisites-wizard-submit")
      .should("be.enabled")
      .and("contain.text", "Skip all and launch session")
      .click();
    cy.wait("@createSession")
      .its("request.body.resource_class_id")
      .should("eq", CSCS_RESOURCE_CLASS_ID);
  });

  it("asks to connect the integration and still launches", () => {
    fixtures.listConnectedServicesConnections({ empty: true });
    interceptCreateSession();
    visitStartPage(CSCS_LAUNCHER_ID, "?SLURM_ACCOUNT=g159");

    cy.getDataCy("prerequisites-wizard").should("be.visible");
    cy.getDataCy("prerequisites-wizard-step-resourceClass-panel")
      .should("have.attr", "aria-label", "Resource class, 1 pending")
      .and("contain.text", "1 pending");
    cy.getDataCy("prerequisites-wizard-step-content").within(() => {
      cy.getDataCy("remote-pool-launch-integration")
        .should("be.visible")
        .and("contain.text", "not connected");
      cy.getDataCy("remote-pool-launch-env").should("not.exist");
      cy.getDataCy("remote-pool-launch-connect-integration")
        .should("contain.text", "Connect")
        .and("have.attr", "href")
        .and("include", "/integrations");
    });
    cy.getDataCy("prerequisites-wizard-submit")
      .should("be.enabled")
      .and("contain.text", "Skip all and launch session")
      .click();
    cy.wait("@createSession")
      .its("request.body.resource_class_id")
      .should("eq", CSCS_RESOURCE_CLASS_ID);
  });

  it("counts a missing integration and a missing variable as two pending warnings", () => {
    fixtures.listConnectedServicesConnections({ empty: true });
    visitStartPage(CSCS_LAUNCHER_ID);

    cy.getDataCy("prerequisites-wizard-step-resourceClass-panel")
      .should("have.attr", "aria-label", "Resource class, 2 pending")
      .and("contain.text", "2 pending");
    cy.getDataCy("prerequisites-wizard-step-content").within(() => {
      cy.getDataCy("remote-pool-launch-integration").should("be.visible");
      cy.getDataCy("remote-pool-launch-env").should(
        "contain.text",
        "SLURM_ACCOUNT",
      );
    });
  });

  it("launches remote cluster sessions without requirements", () => {
    fixtures.sessionLaunchers({ fixture: CLUSTER_LAUNCHERS_FIXTURE });
    interceptCreateSession();
    visitStartPage(CLUSTER_LAUNCHER_ID);

    cy.wait("@createSession")
      .its("request.body.resource_class_id")
      .should("eq", CLUSTER_RESOURCE_CLASS_ID);
    cy.getDataCy("prerequisites-wizard").should("not.exist");
    cy.getDataCy("session-remote-pool-modal").should("not.exist");
    cy.url().should("match", /\/p\/.*\/sessions\/show\/.*/);
  });

  it("launches the resource class selected in the wizard", () => {
    interceptCreateSession();
    visitStartPage(CSCS_LAUNCHER_ID);

    assertCscsRequirementsInWizard();

    selectResourceClass("public class 1");
    cy.getDataCy("remote-pool-launch-notice").should("not.exist");
    cy.getDataCy("prerequisites-wizard-step-resourceClass-panel").should(
      "have.attr",
      "aria-label",
      "Resource class, done",
    );

    selectResourceClass("cluster small");
    cy.getDataCy("session-class-remote-alert")
      .should("contain.text", "on a remote cluster")
      .and("contain.text", "Remote cluster");
    cy.getDataCy("remote-pool-launch-env").should("not.exist");
    cy.getDataCy("prerequisites-wizard-step-resourceClass-panel").should(
      "have.attr",
      "aria-label",
      "Resource class, done",
    );
    cy.getDataCy("prerequisites-wizard-submit")
      .should("contain.text", "Launch session")
      .and("not.contain.text", "Skip all");

    cy.getDataCy("prerequisites-wizard-submit").click();
    cy.wait("@createSession")
      .its("request.body.resource_class_id")
      .should("eq", CLUSTER_RESOURCE_CLASS_ID);
  });
});
