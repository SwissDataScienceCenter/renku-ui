import {
  index,
  prefix,
  route,
  type RouteConfig,
} from "@react-router/dev/routes";

import { RELATIVE_ROUTES } from "./routing/routes.constants";

/**
 * Routes
 *
 * Docs:
 * - https://reactrouter.com/api/framework-conventions/routes.ts
 * - https://reactrouter.com/start/framework/routing
 */

export default [
  // Index page "/", which is the landing page for anonymous users and the dashboard for logged in users
  index("routes/index.tsx"),
  // Help pages
  route(RELATIVE_ROUTES.v2.help.root, "routes/help/root.tsx", [
    index("routes/help/index.tsx"),
    route(RELATIVE_ROUTES.v2.help.status, "routes/help/status.tsx"),
    route(RELATIVE_ROUTES.v2.help.release, "routes/help/release.tsx"),
    route(RELATIVE_ROUTES.v2.help.tos, "routes/help/tos.tsx"),
    route(RELATIVE_ROUTES.v2.help.privacy, "routes/help/privacy.tsx"),
  ]),
  // Not found page for /help/*
  route(`${RELATIVE_ROUTES.v2.help.root}/*`, "routes/help/catchall.tsx"),
  // Some project pages
  ...prefix("p", [
    route(":namespace/:slug", "routes/projects/root.tsx", [
      index("routes/projects/index.tsx"),
      route(
        RELATIVE_ROUTES.v2.projects.show.settings,
        "routes/projects/settings.tsx",
      ),
    ]),
  ]),
  // Group pages
  ...prefix(RELATIVE_ROUTES.v2.groups.root, [
    index("routes/groups/searchRedirect.tsx"),
    route(RELATIVE_ROUTES.v2.groups.show.root, "routes/groups/root.tsx", [
      index("routes/groups/index.tsx"),
      route(RELATIVE_ROUTES.v2.groups.show.search, "routes/groups/search.tsx"),
      route(
        RELATIVE_ROUTES.v2.groups.show.settings,
        "routes/groups/settings.tsx",
      ),
    ]),
    // Not found page for /g/*
    route("*", "routes/groups/catchall.tsx"),
  ]),
  // User pages
  ...prefix(RELATIVE_ROUTES.v2.users.root, [
    index("routes/users/searchRedirect.tsx"),
    route(RELATIVE_ROUTES.v2.users.show.root, "routes/users/root.tsx", [
      index("routes/users/index.tsx"),
      route(RELATIVE_ROUTES.v2.users.show.search, "routes/users/search.tsx"),
    ]),
    // Not found page for /u/*
    route("*", "routes/users/catchall.tsx"),
  ]),
  // Data connector pages
  ...prefix(RELATIVE_ROUTES.v2.dataConnectors.root, [
    index("routes/dataConnectors/searchRedirect.tsx"),
    route(
      RELATIVE_ROUTES.v2.dataConnectors.show.root,
      "routes/dataConnectors/root.tsx",
      [
        index("routes/dataConnectors/index.tsx"),
        route(
          RELATIVE_ROUTES.v2.dataConnectors.show.settings,
          "routes/dataConnectors/settings.tsx",
        ),
      ],
    ),
    // Not found page for /d/*
    route("*", "routes/dataConnectors/catchall.tsx"),
  ]),
  // Session pages
  ...prefix(RELATIVE_ROUTES.v2.sessions.root, [
    route(RELATIVE_ROUTES.v2.sessions.show, "routes/sessions/redirect.tsx"),
  ]),
  // Admin pages
  route(RELATIVE_ROUTES.v2.admin.root, "routes/admin/root.tsx", [
    index("routes/admin/index.tsx"),
    route(
      RELATIVE_ROUTES.v2.admin.computeResources,
      "routes/admin/computeResources.tsx",
    ),
    route(
      RELATIVE_ROUTES.v2.admin.integrations,
      "routes/admin/integrations.tsx",
    ),
    route(
      RELATIVE_ROUTES.v2.admin.sessionEnvironments,
      "routes/admin/sessionEnvironments.tsx",
    ),
    route(
      RELATIVE_ROUTES.v2.admin.projectStorage,
      "routes/admin/projectStorage.tsx",
    ),
    route(RELATIVE_ROUTES.v2.admin.maintenance, "routes/admin/maintenance.tsx"),
  ]),
  // Integrations pages
  ...prefix(RELATIVE_ROUTES.v2.integrations.root, [
    index("routes/integrations/index.tsx"),
    route(
      RELATIVE_ROUTES.v2.integrations.complete,
      "routes/integrations/complete.tsx",
    ),
  ]),
  // SSH keys page
  route(RELATIVE_ROUTES.v2.ssh_keys, "routes/sshKeys.tsx"),
  // User secrets page
  route(RELATIVE_ROUTES.v2.secrets, "routes/secrets.tsx"),
  // Legacy projects (may redirect)
  route(RELATIVE_ROUTES.projects.splat, "routes/legacy/projects.tsx"),
  // Legacy datasets
  ...prefix(RELATIVE_ROUTES.datasets.root, [
    // Redirect to data connector search
    index("routes/legacy/datasets/index.tsx"),
    route(
      RELATIVE_ROUTES.datasets.splat,
      "routes/legacy/datasets/catchall.tsx",
    ),
  ]),
  // Legacy pages
  route(RELATIVE_ROUTES.v1.splat, "routes/legacy/index.tsx"),
  // * matches all URLs, the ? makes it optional so it will match / as well
  route("*?", "routes/catchall.tsx"),
] satisfies RouteConfig;
