/*!
 * Copyright 2024 - Swiss Data Science Center (SDSC)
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
 * limitations under the License
 */

import { CircleSquare, Gear, PlayCircle } from "react-bootstrap-icons";

import {
  NEW_DOCS_CREATE_ENV_CUSTOM_PACKAGES_INSTALLED,
  NEW_DOCS_CSCS_INTEGRATION,
} from "~/utils/constants/NewDocs";
import faviconICO from "../../styles/assets/favicon/Favicon.ico";
import faviconSVG from "../../styles/assets/favicon/Favicon.svg";
import favicon16px from "../../styles/assets/favicon/Favicon16px.png";
import favicon32px from "../../styles/assets/favicon/Favicon32px.png";
import faviconErrorICO from "../../styles/assets/favicon/FaviconError.ico";
import faviconErrorSVG from "../../styles/assets/favicon/FaviconError.svg";
import faviconError16px from "../../styles/assets/favicon/FaviconError16px.png";
import faviconError32px from "../../styles/assets/favicon/FaviconError32px.png";
import faviconPauseICO from "../../styles/assets/favicon/FaviconPause.ico";
import faviconPauseSVG from "../../styles/assets/favicon/FaviconPause.svg";
import faviconPause16px from "../../styles/assets/favicon/FaviconPause16px.png";
import faviconPause32px from "../../styles/assets/favicon/FaviconPause32px.png";
import faviconRunningICO from "../../styles/assets/favicon/FaviconRunning.ico";
import faviconRunningSVG from "../../styles/assets/favicon/FaviconRunning.svg";
import faviconRunning16px from "../../styles/assets/favicon/FaviconRunning16px.png";
import faviconRunning32px from "../../styles/assets/favicon/FaviconRunning32px.png";
import faviconWaitingICO from "../../styles/assets/favicon/FaviconWaiting.ico";
import faviconWaitingSVG from "../../styles/assets/favicon/FaviconWaiting.svg";
import faviconWaiting16px from "../../styles/assets/favicon/FaviconWaiting16px.png";
import faviconWaiting32px from "../../styles/assets/favicon/FaviconWaiting32px.png";
import type { RemoteConfiguration } from "./api/computeResources.api";
import {
  SESSION_LAUNCHER_KIND,
  type BuilderSelectorOption,
  type LauncherCategory,
  type LauncherCategoryDefinition,
} from "./sessionsV2.types";

export const DEFAULT_URL = "/";
export const DEFAULT_PORT = 8888;
export const FAVICON_BY_SESSION_STATUS = {
  general: {
    ico: faviconICO,
    png_16x16: favicon16px,
    png_32x32: favicon32px,
    svg: faviconSVG,
  },
  running: {
    ico: faviconRunningICO,
    png_16x16: faviconRunning16px,
    png_32x32: faviconRunning32px,
    svg: faviconRunningSVG,
  },
  waiting: {
    ico: faviconWaitingICO,
    png_16x16: faviconWaiting16px,
    png_32x32: faviconWaiting32px,
    svg: faviconWaitingSVG,
  },
  error: {
    ico: faviconErrorICO,
    png_16x16: faviconError16px,
    png_32x32: faviconError32px,
    svg: faviconErrorSVG,
  },
  pause: {
    ico: faviconPauseICO,
    png_16x16: faviconPause16px,
    png_32x32: faviconPause32px,
    svg: faviconPauseSVG,
  },
};

export const CUSTOM_LAUNCH_SEARCH_PARAM = "renku_custom_launch";

export const ENV_VARIABLES_RESERVED_PREFIX = "RENKU";

export const ENVIRONMENT_VALUES_DESCRIPTION = {
  urlPath: (
    <>
      Specify a subpath for your Renku session. By default, the session opens at
      the path defined by the environment variable{" "}
      <code>RENKU_SESSION_PATH</code>. If you set a subpath (e.g.,
      &quot;foo&quot;), the session will open at{" "}
      <code>{"<RENKU_SESSION_PATH>/foo"}</code>.
    </>
  ),
  port: (
    <>
      The network port that your application will use to listen for incoming
      connections.
      <br />
      Default: <code>8080</code>.
    </>
  ),
  workingDirectory: `Set the directory where your session will open. If not specified, Renku uses the Docker image setting. Renku will also create the project inside this directory including any data sources and repositories.`,
  uid: (
    <>
      The identifier assigned to the user that will run the application. This
      determines file permissions and ownership.
      <br />
      Default: <code>1000</code>.
    </>
  ),
  gid: (
    <>
      The identifier assigned to the group that will run the application. This
      helps manage group-based permissions.
      <br />
      Default: <code>1000</code>.
    </>
  ),
  mountDirectory: `Renku will provide persistent storage for your session even when you pause or resume it. Set the location where this storage should be mounted. It should be the same as or a parent of the working directory to avoid data loss. Defaults to the working directory if not specified.`,
  command: (
    <>
      The command that will be run i.e. will overwrite the image Dockerfile{" "}
      <code>ENTRYPOINT</code>.
    </>
  ),
  args: (
    <>
      The arguments that will follow the command, i.e. will overwrite the image
      Dockerfile <code>CMD</code>.
    </>
  ),
  stripPathPrefix: `When this is activated then the server that is running in the session container will receive all requests with the path prefix stripped out. Note that this is an advanced feature which usually requires the server application running inside the session to be made aware that a proxy is rewriting the URL paths and also to be informed of the real path prefix that is being stripped.`,
};

export const CONTAINER_IMAGE_PATTERN =
  /^[a-z0-9]+((\.|_|__|-+)[a-z0-9]+)*(\/[a-z0-9]+((\.|_|__|-+)[a-z0-9]+)*)*(:[a-zA-Z0-9_][a-zA-Z0-9._-]{0,127}|@sha256:[a-fA-F0-9]{64}){0,1}$/;

export const BUILDER_IMAGE_NOT_READY_VALUE = "image:unknown-at-the-moment";

export const BUILDER_TYPES = [
  {
    value: "python",
    label: "Python",
    description: (
      <>
        Create a Python environment from an <code>environment.yml</code> file.
        This file must be at the root of the repository. See the documentation
        for examples.
      </>
    ),
  },
  {
    value: "r",
    label: "R",
    description: (
      <>
        Create a R environment from an <code>renv.lock</code> file. This file
        must be at the root of the repository. See the documentation for
        examples. Only compatible with RStudio for now
      </>
    ),
  },
] as readonly BuilderSelectorOption[];

export const BUILDER_FRONTENDS = [
  {
    /* eslint-disable spellcheck/spell-checker */
    value: "vscodium",
    label: "VSCodium",
    description: "A freely-licensed version Microsoft’s editor VS Code.",
    /* eslint-enable spellcheck/spell-checker */
  },
  {
    /* eslint-disable spellcheck/spell-checker */
    value: "jupyterlab",
    label: "Jupyterlab",
    description:
      "Web-based interactive development environment for Jupyter notebooks, code and data.",
    /* eslint-enable spellcheck/spell-checker */
  },
  {
    /* eslint-disable spellcheck/spell-checker */
    value: "ttyd",
    label: "ttyd",
    description: "Web-based terminal, with minimalist interface.",
    /* eslint-enable spellcheck/spell-checker */
  },
  {
    value: "ssh",
    label: "SSH",
    description:
      "Access the session via SSH. Currently does not support an additional frontend.",
  },
  {
    value: "rstudio",
    label: "RStudio",
    description: "Web-based integrated development environment for R.",
  },
  {
    /* eslint-disable spellcheck/spell-checker */
    value: "infer",
    label: "Auto-Detect",
    description:
      "Auto-detect the frontend from dependencies. Currently only Marimo is supported.",
    /* eslint-enable spellcheck/spell-checker */
  },
  {
    /* eslint-disable spellcheck/spell-checker */
    value: "none",
    label: "Custom / No Frontend",
    description:
      "Renku does not add a frontend. Define an entrypoint in a Procfile with a " +
      "“web” process, and make it listen on $RENKU_SESSION_PORT.",
    /* eslint-enable spellcheck/spell-checker */
  },
] as readonly BuilderSelectorOption[];

/* eslint-disable spellcheck/spell-checker */
export const BUILDER_FRONTEND_COMBINATIONS: Record<string, string[]> = {
  python: ["vscodium", "jupyterlab", "ttyd", "ssh", "infer", "none"],
  r: ["rstudio", "ssh", "none"],
};

export const getCompatibleFrontends = (builderVariant: string) => {
  return BUILDER_FRONTEND_COMBINATIONS[builderVariant] ?? [];
};
/* eslint-enable spellcheck/spell-checker */

export const BUILDER_PLATFORMS = [
  {
    value: "linux/amd64" as const,
    label: "linux/amd64",
    description:
      "The default runtime platform. Select this option unless you know your session will run on a different platform.",
  },
  {
    value: "linux/arm64" as const,
    label: "linux/arm64",
    description:
      "Select this option if your session will run on ARM64 compute resources.",
  },
] as readonly BuilderSelectorOption<"linux/amd64" | "linux/arm64">[];

/* eslint-disable spellcheck/spell-checker */
export const CODING_AGENTS: readonly BuilderSelectorOption[] = [
  {
    value: "claude",
    label: "Claude Code",
    description: "Add your ANTHROPIC_API_KEY, or sign in yourself after launch",
  },
  {
    value: "pi",
    label: "Pi",
    description: "Minimal, extensible · bring your own model provider",
  },
  {
    value: "codex",
    label: "Codex",
    description:
      "OpenAI · add your OPENAI_API_KEY, or sign in yourself after launch",
  },
];
/* eslint-enable spellcheck/spell-checker */

export function codingAgentLabel(value: string): string {
  return CODING_AGENTS.find((agent) => agent.value === value)?.label ?? value;
}

export function formatCodingAgents(
  agents: readonly string[] | null | undefined,
): string {
  if (agents == null || agents.length === 0) {
    return "project.toml";
  }
  return agents.map(codingAgentLabel).join(", ");
}

export const IMAGE_BUILD_DOCS = NEW_DOCS_CREATE_ENV_CUSTOM_PACKAGES_INSTALLED;

export const LAUNCHER_CONTAINER_IMAGE_VALIDATION_MESSAGE = {
  required: "Please provide a container image.",
  pattern: "Please provide a valid container image.",
};

export const JOB_COMMAND_VALIDATION_MESSAGE = {
  required: "Job command is required.",
  invalid: "Invalid job command format.",
  empty: "Job command can't be empty.",
};

export const LAUNCHER_CONTAINER_IMAGE_QUERY_DEBOUNCE = 1_000;

export const PAUSE_SESSION_WARNING_DEBOUNCE_SECONDS = 30;

export const PAUSE_SESSION_WARNING_GRACE_PERIOD_SECONDS = 10 * 60;

export const DEFAULT_POLLING_INTERVAL_MS = 5_000;

export const MIN_SESSION_STORAGE_GB = 1;

export const STEP_SESSION_STORAGE_GB = 1;

export const SUBMISSION_ID_PATTERN = /^[a-z][-0-9a-z]{3,19}$/;

export const SUBMISSION_ID_VALIDATION_MESSAGE = {
  required: "Please provide a submission id.",
  pattern:
    "Submission ID must start with a lowercase letter, and use letters, numbers, or hyphens (min 4 characters, no spaces).",
  maxLength: "Submission ID must be less than 20 characters.",
  taken: "This submission ID is already used for a job on this launcher.",
  helpText:
    "Must start with a lowercase letter, and use letters, numbers, or hyphens (min 4 characters, no spaces).",
};

export const LAUNCHER_OPTIONS: LauncherCategory[] = ["session", "job", "app"];

export const LAUNCHER_BY_CATEGORY: Record<
  LauncherCategory,
  LauncherCategoryDefinition
> = {
  session: {
    apiType: SESSION_LAUNCHER_KIND.INTERACTIVE,
    text: {
      display: "Session",
      inline: "session",
      action: "launch",
      state: {
        running: "Launched",
        starting: "Launching",
        hibernated: "Paused session",
        hibernatedAndDelete: "Session will be deleted in",
        failed: "Error in session",
        stopping: "Stopping",
        succeeded: "Succeeded",
      },
      delete: {
        title: "Shut down session",
        action: "Shutting down session",
        button: "Yes, shut down session",
      },
    },
    icon: PlayCircle,
    description:
      "Launch an interactive environment for coding and data exploration.",
    allowedEnvironmentSelects: ["global", "custom + build", "custom + image"],
  },
  job: {
    apiType: SESSION_LAUNCHER_KIND.NON_INTERACTIVE,
    text: {
      display: "Job",
      inline: "job",
      action: "submit",
      state: {
        running: "Running",
        starting: "Starting",
        hibernated: "Paused",
        hibernatedAndDelete: "Job will be dismissed in",
        failed: "Errored", //eslint-disable-line
        stopping: "Stopping",
        succeeded: "Completed",
      },
      delete: {
        title: "Cancel job",
        action: "Dismissing job",
        button: "Yes, cancel job",
      },
    },
    icon: Gear,
    description: "Submit a job that runs in the background.",
    allowedEnvironmentSelects: ["custom + build", "custom + image"],
  },
  app: {
    apiType: SESSION_LAUNCHER_KIND.APP,
    text: {
      display: "App",
      inline: "app",
      action: "start",
      state: {
        running: "Live",
        starting: "Starting",
        hibernated: "Stopped",
        hibernatedAndDelete: "App will be deleted in",
        failed: "Error",
        stopping: "Stopping",
        succeeded: "Live",
      },
      delete: {
        title: "Delete app",
        action: "Deleting app",
        button: "Yes, delete app",
      },
    },
    icon: CircleSquare,
    description: "Create and share a dashboard or app",
    allowedEnvironmentSelects: ["custom + build", "custom + image"],
  },
};

export type RemoteKind = RemoteConfiguration["kind"] | "cluster";

export const REMOTE_KIND_TEXT: Record<
  RemoteKind,
  { title: string; description: string }
> = {
  firecrest: {
    title: "HPC resource pool",
    description: "on a remote HPC system through FirecREST", // eslint-disable-line spellcheck/spell-checker
  },
  runai: {
    title: "Run:ai resource pool",
    description: "on a Run:ai cluster",
  },
  cluster: {
    title: "Remote resource pool",
    description: "on a remote cluster",
  },
};

/** Identifies remote resource pools by remote kind and the domain hosting their API. */
export interface RemotePoolMatcher {
  kind: RemoteConfiguration["kind"];
  apiDomain: string;
}

/** An environment variable that launchers must set to run on matching remote resource pools. */
export interface RemotePoolRequiredEnvVariable {
  match: RemotePoolMatcher;
  platformName: string;
  name: string;
  valueDescription: string; // What the value should be, e.g. "your CSCS project".
  example?: string;
  docsUrl?: string;
}

// NOTE: Matching the API domain is hard-coded for now. Ideally we should get
// resource pool requirements.
export const REMOTE_POOL_REQUIRED_ENV_VARIABLES: RemotePoolRequiredEnvVariable[] =
  [
    {
      match: { kind: "firecrest", apiDomain: "cscs.ch" },
      platformName: "CSCS",
      name: "SLURM_ACCOUNT",
      valueDescription: "your CSCS project",
      example: "g159",
      docsUrl: NEW_DOCS_CSCS_INTEGRATION,
    },
  ];
