/*!
 * Copyright 2022 - Swiss Data Science Center (SDSC)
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

interface SessionImageFixture extends NameOnlyFixture {
  platforms?: string[];
}

/**
 * Fixtures for Sessions
 */

export function Sessions<T extends FixturesConstructor>(Parent: T) {
  return class SessionsFixtures extends Parent {
    getSessionsV2(args?: SimpleFixture) {
      const { fixture = "sessions/sessions.json", name = "getSessionsV2" } =
        args ?? {};
      cy.fixture(fixture).then((sessions) => {
        const currentSessions = sessions.map(
          (session: Record<string, unknown>) => {
            const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000);
            session.started = fiveMinutesAgo.toISOString();
            const status = session.status as Record<string, string>;
            if (status.state == "hibernated") {
              status.will_delete_at = new Date(
                fiveMinutesAgo.getTime() + 24 * 60 * 60 * 1000,
              ).toISOString();
            }
            return session;
          },
        );
        // eslint-disable-next-line max-nested-callbacks
        cy.intercept("GET", "/api/data/sessions*", (req) => {
          req.reply({ body: currentSessions });
        }).as(name);
      });
      return this;
    }

    createSessionV2(args?: SimpleFixture) {
      const { fixture = "sessions/sessionV2.json", name = "createSession" } =
        args ?? {};
      cy.intercept("POST", "/api/data/sessions", { fixture }).as(name);
      return this;
    }

    sessionImage(args?: SessionImageFixture) {
      const {
        name = "getSessionImage",
        platforms = ["linux/amd64", "linux/arm64"],
      } = args ?? {};
      const response = {
        accessible: true,
        platforms: platforms.map((platform) => {
          const [os, architecture] = platform.split("/");
          return { architecture, os };
        }),
      };
      cy.intercept("GET", "/api/data/sessions/images?image_url=*", response).as(
        name,
      );
      return this;
    }

    sessionServersEmptyV2(args?: NameOnlyFixture) {
      const { name = "sessionServersEmptyV2" } = args ?? {};
      const response = { body: [] };
      cy.intercept("GET", "/api/data/sessions?*", response).as(name);
      return this;
    }
  };
}
