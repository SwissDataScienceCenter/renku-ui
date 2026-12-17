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

describe("admin page", () => {
  beforeEach(() => {
    fixtures.config().versions();
  });

  it("should not show the link to the admin page to an anonymous user", () => {
    fixtures.userNone();
    cy.visit("/");
    cy.wait("@getUser");

    cy.visit("/admin");
    cy.contains("Page not found").should("be.visible");
  });

  it("should not show the admin page to a regular user", () => {
    fixtures.userTest();
    cy.visit("/");
    cy.wait("@getUser");

    cy.visit("/admin");
    cy.contains("Page not found").should("be.visible");
  });

  it("should not show the link to the admin page to a regular user", () => {
    fixtures.userTest();
    cy.visit("/");
    cy.wait("@getUser");

    cy.get("#profile-dropdown").should("be.visible").click();

    cy.get("#profile-dropdown")
      .siblings(".dropdown-menu")
      .should("be.visible")
      .contains("Account");

    cy.get("#profile-dropdown")
      .siblings(".dropdown-menu")
      .contains("Admin Panel")
      .should("not.exist");
  });

  it("should show the admin page", () => {
    fixtures.userAdmin();
    cy.visit("/");
    cy.wait("@getUser");

    cy.visit("/admin");

    cy.get("h1").contains("Admin Panel").should("be.visible");
    cy.get("h2").contains("Resource pools").should("be.visible");
    cy.location("pathname").should("eq", "/admin/compute-resources");

    cy.getDataCy("admin-incidents-link").click();
    cy.location("pathname").should("eq", "/admin/maintenance");
    cy.get("h2").contains("Maintenance banners").should("be.visible");
  });

  it("should show the link to the admin page", () => {
    fixtures.userAdmin();
    cy.visit("/");
    cy.wait("@getUser");

    cy.get("#profile-dropdown").should("be.visible").click();

    cy.get("#profile-dropdown")
      .siblings(".dropdown-menu")
      .should("be.visible")
      .contains("Account");

    cy.get("#profile-dropdown")
      .siblings(".dropdown-menu")
      .find("a")
      .contains("Admin Panel")
      .should("be.visible")
      .and("have.attr", "href", "/admin");
  });

  it("should show compute resources", () => {
    fixtures
      .userAdmin()
      .resourcePoolsTest()
      .adminResourcePoolUsers()
      .adminKeycloakUser()
      .resourcePoolMembers();
    cy.visit("/");
    cy.wait("@getUser");

    cy.visit("/admin/compute-resources");

    cy.get("h1").contains("Admin Panel").should("be.visible");

    // Check the "Add resource pool" button
    cy.get("button").contains("Add resource pool").should("be.visible").click();
    cy.get(".modal").within(() => {
      cy.contains(".modal-title", "Add resource pool").should("be.visible");

      // The thresholds are pre-filled with suggested values
      cy.get("#addResourcePoolIdleThreshold").should("have.value", "1440");
      cy.get("#addResourcePoolPauseWarningMinutes").should("have.value", "10");
      cy.get("#addResourcePoolHibernationThreshold").should(
        "have.value",
        "4320",
      );
      cy.get("#addResourcePoolIdleThreshold").should(
        "not.have.class",
        "is-invalid",
      );
      cy.getDataCy("addResourcePoolIdleThreshold-feedback").should(
        "not.be.visible",
      );

      // Empty values are highlighted
      cy.get("#addResourcePoolIdleThreshold").clear();
      cy.get("#addResourcePoolIdleThreshold").should(
        "have.class",
        "is-invalid",
      );
      cy.getDataCy("addResourcePoolIdleThreshold-feedback").should(
        "be.visible",
      );

      // 0 is a value and is not highlighted
      cy.get("#addResourcePoolIdleThreshold").type("0");
      cy.get("#addResourcePoolIdleThreshold").should(
        "not.have.class",
        "is-invalid",
      );
    });
    cy.get(".modal").contains("button", "Close").should("be.visible").click();

    // check public resource pool
    cy.get(".card")
      .contains("button", "Public pool")
      .should("be.visible")
      .click();
    cy.get(".card")
      .contains(".card", "Public pool")
      .contains("Hibernate after not set")
      .should("be.visible");
    cy.get(".card")
      .contains(".card", "Public pool")
      .contains("Warn in advance not set")
      .should("be.visible");
    cy.get(".card")
      .contains(".card", "Public pool")
      .contains("Delete after not set")
      .should("be.visible");

    // Check one of the private pools
    cy.get(".card")
      .contains("button", "Special GPU pool")
      .should("be.visible")
      .click();

    cy.get(".card")
      .contains(".card", "Special GPU pool")
      .contains("Private pool")
      .should("be.visible");

    cy.get(".card")
      .contains(".card", "Special GPU pool")
      .contains("Quota")
      .siblings()
      .contains("500 GPUs")
      .should("be.visible");

    cy.get(".card")
      .contains(".card", "Special GPU pool")
      .contains("Hibernate after 1d 10h 17m 36s")
      .should("be.visible");
    cy.get(".card")
      .contains(".card", "Special GPU pool")
      .contains("Delete after 11d 10h 20m 54s")
      .should("be.visible");

    cy.get(".card")
      .contains(".card", "Special GPU pool")
      .contains("button", "Add Class")
      .should("be.visible")
      .click();
    cy.get(".modal")
      .contains(".modal-title", "Add resource class to Special GPU pool")
      .should("be.visible");
    cy.get(".modal").contains("button", "Close").should("be.visible").click();

    cy.get(".card")
      .contains(".card", "Special GPU pool")
      .contains("High-GPU class 1")
      .should("be.visible");
    cy.get(".card")
      .contains(".card", "Special GPU pool")
      .contains("li", "High-GPU class 1")
      .contains("button", "Delete")
      .should("be.visible");

    cy.get(".card")
      .contains(".card", "Special GPU pool")
      .contains("button", "Add Member")
      .should("be.visible")
      .click();
    cy.get(".modal")
      .contains(".modal-title", "Add Member to Resource Pool: Special GPU pool")
      .should("be.visible");
    cy.get(".modal").contains("button", "Close").should("be.visible").click();

    cy.get(".card")
      .contains(".card", "Special GPU pool")
      .contains("user1@renku.ch")
      .should("be.visible");
    cy.get(".card")
      .contains(".card", "Special GPU pool")
      .contains("li", "user1@renku.ch")
      .contains("button", "Remove")
      .should("be.visible");

    cy.get(".card")
      .contains(".card", "Special GPU pool")
      .contains("button", "Delete")
      .last()
      .should("be.visible")
      .click();
    cy.get(".modal")
      .contains(
        "Please confirm that you want to delete the High-GPU class 1 resource class from the Special GPU pool resource pool.",
      )
      .should("be.visible");
    cy.get(".modal").contains("button", "Cancel").should("be.visible").click();
  });

  it("should show support local resources", () => {
    fixtures
      .userAdmin()
      .resourcePoolsTest()
      .adminResourcePoolUsers()
      .adminKeycloakUser()
      .postResourcePool();
    cy.visit("/");
    cy.wait("@getUser");

    cy.visit("/admin/compute-resources");

    cy.get("h1").contains("Admin Panel").should("be.visible");

    // Check the "Add resource pool" button
    cy.get("button").contains("Add resource pool").should("be.visible").click();
    cy.get(".modal").within(() => {
      cy.contains(".modal-title", "Add resource pool").should("be.visible");
      cy.get("#addResourcePoolName").should("be.visible").type("Local pool");
      // An empty threshold is highlighted but does not block submitting
      cy.get("#addResourcePoolHibernationThreshold").clear();
    });
    cy.get(".modal")
      .contains("button", "Add resource pool")
      .should("be.visible")
      .click();
    cy.wait("@postResourcePool")
      .its("request.body")
      .should((body) => {
        expect(body.idle_threshold).to.equal(24 * 60 * 60);
        expect(body.hibernation_warning_period).to.equal(10 * 60);
        expect(body.hibernation_threshold).to.be.undefined;
      });
  });

  it("should show support remote resources", () => {
    fixtures
      .userAdmin()
      .resourcePoolsTest()
      .adminResourcePoolUsers()
      .adminKeycloakUser()
      .postResourcePool({
        remote: {
          kind: "runai",
          base_url: "https://runai.example.com",
        },
      });
    cy.visit("/");
    cy.wait("@getUser");

    cy.visit("/admin/compute-resources");

    cy.get("h1").contains("Admin Panel").should("be.visible");

    // Check the "Add resource pool" button
    cy.get("button").contains("Add resource pool").should("be.visible").click();
    cy.get(".modal").within(() => {
      cy.contains(".modal-title", "Add resource pool").should("be.visible");
      cy.get("#addResourcePoolRemote").should("be.visible").click();
      cy.get("#addResourcePoolName").should("be.visible").type("Remote pool");
      cy.get("#addResourcePoolKind-firecrest").should("be.visible");
      cy.get("#addResourcePoolKind-runai").should("be.visible").click();
      cy.get("#addResourcePoolRemoteBaseUrl")
        .should("be.visible")
        .type("https://runai.example.com");
    });
    cy.get(".modal")
      .contains("button", "Add resource pool")
      .should("be.visible")
      .click();
    cy.wait("@postResourcePool");
  });

  it("should allow editing usage quotas", () => {
    fixtures
      .userAdmin()
      .resourcePoolsTest()
      .resourcePoolLimits({ resourcePoolId: 2 })
      .putResourcePoolLimits({
        resourcePoolId: 2,
        totalLimit: 100,
        userLimit: 10,
      })
      .adminResourcePoolUsers()
      .adminKeycloakUser();
    cy.visit("/");
    cy.wait("@getUser");

    cy.visit("/admin/compute-resources");

    // check public resource pool
    cy.get(".card")
      .contains("button", "Special pool")
      .should("be.visible")
      .click();
    cy.get(".card")
      .contains(".card", "Special pool")
      .within(() => {
        cy.contains("10 credits / user").should("be.visible");
        cy.getDataCy("update-resource-pool-usage-limits-button")
          .should("be.visible")
          .click();
      });
    cy.get(".modal button[type='submit']").should("be.visible").click();
    cy.wait("@putResourcePoolLimits");
    cy.get(".card")
      .contains(".card", "Special pool")
      .within(() => {
        cy.getDataCy("update-resource-class-cost-button")
          .first()
          .should("be.visible")
          .click();
      });
    cy.get("#UpdateResourceClassCost-2").type("2");
    cy.contains("5.00 hours / user").should("be.visible");
  });

  it("should add members via the batch flow", () => {
    fixtures
      .userAdmin()
      .resourcePoolsTest()
      .adminResourcePoolUsers()
      .adminKeycloakUser()
      .adminKeycloakUsers()
      .resourcePoolMembers()
      .postResourcePoolMembers();
    cy.visit("/");
    cy.wait("@getUser");

    cy.visit("/admin/compute-resources");

    // open the Special GPU pool and the Add Member modal
    cy.get(".card")
      .contains("button", "Special GPU pool")
      .should("be.visible")
      .click();
    cy.get(".card")
      .contains(".card", "Special GPU pool")
      .contains("button", "Add Member")
      .should("be.visible")
      .click();

    // switch to Batch mode and paste a user email
    cy.getDataCy("add-member-input-mode-batch").should("be.visible").click();
    cy.get("#addMembersBatchInput").should("be.visible").type("user1@renku.ch");

    // find the batch items
    cy.get(".modal")
      .contains("button", "Next: find (1)")
      .should("be.visible")
      .click();
    cy.wait("@getKeycloakUsers");

    // the resolved row should be found and checked
    cy.get(".modal")
      .contains("li", "user1@renku.ch")
      .find("input[type='checkbox']")
      .should("be.checked");

    // the Add button should reflect the selected count and be clickable
    cy.get(".modal")
      .contains("button", "Add (1) Users")
      .should("be.visible")
      .and("not.be.disabled")
      .click();
    cy.wait("@postResourcePoolMembers");
  });
});
