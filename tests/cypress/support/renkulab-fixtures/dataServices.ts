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

import { FixturesConstructor } from "./fixtures";
import { NameOnlyFixture, SimpleFixture } from "./fixtures.types";

interface DataServicesUserFixture extends NameOnlyFixture {
  response: ExactUser;
}

interface ExactUser {
  id: string;
  username: string;
  is_admin?: boolean;
  email?: string;
  first_name?: string;
  last_name?: string;
}

interface PostResourcePoolArgs extends SimpleFixture {
  remote?: {
    kind: string;
    base_url?: string;
  };
}

interface ResourcePoolIdFixture extends SimpleFixture {
  resourcePoolId: number;
}

interface PutResourcePoolLimitsFixture extends Omit<
  ResourcePoolIdFixture,
  "fixture"
> {
  resourcePoolId: number;
  totalLimit: number;
  userLimit: number;
}

interface UrlRedirectFixture extends NameOnlyFixture {
  sourceUrl: string;
  targetUrl: string | null;
}

/**
 * Fixtures for Data Services
 */

export function DataServices<T extends FixturesConstructor>(Parent: T) {
  return class DataServicesFixtures extends Parent {
    resourcePoolsTest(args?: SimpleFixture) {
      const {
        fixture = "dataServices/resource-pools.json",
        name = "getResourcePools",
      } = args ?? {};
      const response = { fixture };
      cy.intercept("GET", "/api/data/resource_pools*", response).as(name);
      return this;
    }

    postResourcePool(args?: PostResourcePoolArgs) {
      const {
        fixture = "dataServices/resource-pools.json",
        name = "postResourcePool",
        remote,
      } = args ?? {};
      cy.fixture(fixture).then((resourcePool) => {
        cy.intercept("POST", "/api/data/resource_pools", (req) => {
          if (remote == null) {
            if (req.body.remote !== undefined) {
              throw new Error("remote must be undefined");
            }
          } else {
            if (req.body.remote.kind != remote.kind) {
              throw new Error(`remote.kind must be ${remote.kind}`);
            }
            if (req.body.remote.base_url != remote.base_url) {
              throw new Error(
                `remote.base_url ${req.body.remote.base_url} must equal ${remote.base_url}`,
              );
            }
          }
          req.reply({ body: resourcePool, statusCode: 201, delay: 1000 });
        }).as(name);
      });
      return this;
    }

    adminResourcePoolUsers(
      name = "getAdminResourcePoolUsers",
      fixture = "dataServices/resource-pool-users.json",
    ) {
      cy.intercept("/api/data/users", {
        fixture,
      }).as(name);
      cy.intercept("/api/data/resource_pools/*/users", {
        fixture,
      });
      return this;
    }

    resourcePoolMembers(
      name = "getResourcePoolMembers",
      fixture = "dataServices/resource-pool-members.json",
    ) {
      cy.intercept("GET", "/api/data/resource_pools/*/members", {
        fixture,
      }).as(name);
      return this;
    }

    postResourcePoolMembers(
      name = "postResourcePoolMembers",
      fixture = "dataServices/resource-pool-members.json",
    ) {
      cy.intercept("POST", "/api/data/resource_pools/*/members", {
        fixture,
        statusCode: 201,
      }).as(name);
      return this;
    }

    resourcePoolLimits(args?: ResourcePoolIdFixture) {
      const {
        fixture = "dataServices/resource-pool-limits.json",
        name = "getResourcePoolLimits",
        resourcePoolId = 1,
      } = args ?? {};
      cy.fixture(fixture).then((limits) => {
        limits = { ...limits, resource_pool_id: resourcePoolId };
        cy.intercept(
          "GET",
          `/api/data/resource_pools/${resourcePoolId}/limits`,
          { body: limits },
        ).as(name);
      });
      return this;
    }

    putResourcePoolLimits(args?: PutResourcePoolLimitsFixture) {
      const {
        name = "putResourcePoolLimits",
        resourcePoolId = 1,
        totalLimit,
        userLimit,
      } = args ?? {};
      const limits = { total_limit: totalLimit, user_limit: userLimit };
      cy.intercept(
        "PUT",
        `/api/data/resource_pools/${resourcePoolId}/limits`,
        (req) => {
          expect(req.body.total_limit).to.equal(totalLimit);
          expect(req.body.user_limit).to.equal(userLimit);
          req.reply({ body: limits });
        },
      ).as(name);
      return this;
    }

    dataServicesUser(args: DataServicesUserFixture) {
      const { response: response_, name = "getDataServicesUser" } = args;
      const response = {
        is_admin: false,
        ...response_,
      };
      cy.intercept("GET", "/api/data/user", {
        body: response,
      }).as(name);
      return this;
    }

    getResourceClass(args?: SimpleFixture) {
      const {
        fixture = "dataServices/resource-class.json",
        name = "getResourceClass",
      } = args ?? {};
      const response = { fixture };
      cy.intercept("GET", "/api/data/classes/*", response).as(name);
      return this;
    }

    /** Serves each resource class by id from a resource pools fixture. */
    getResourceClassFromPools(args?: SimpleFixture) {
      const {
        fixture = "dataServices/resource-pools.json",
        name = "getResourceClass",
      } = args ?? {};
      cy.fixture(fixture).then((pools: { classes: { id: number }[] }[]) => {
        const classes = pools.flatMap(({ classes }) => classes);
        // eslint-disable-next-line max-nested-callbacks
        cy.intercept("GET", "/api/data/classes/*", (req) => {
          const id = parseInt(req.url.split("/").pop() ?? "", 10);
          const resourceClass = classes.find((c) => c.id === id);
          req.reply(
            resourceClass ? { body: resourceClass } : { statusCode: 404 },
          );
        }).as(name);
      });
      return this;
    }

    urlRedirect(args: UrlRedirectFixture) {
      const { sourceUrl, targetUrl, name = "getUrlRedirect" } = args;
      const response = {
        source_url: sourceUrl,
        target_url: targetUrl,
      };
      cy.intercept("GET", `/api/data/platform/redirects/${sourceUrl}`, {
        body: response,
        statusCode: targetUrl ? 200 : 404,
      }).as(name);
      return this;
    }
  };
}
