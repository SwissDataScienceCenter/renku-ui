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

import type { ReactNode } from "react";

import type { WizardStep } from "~/components/prerequisitesWizard/prerequisitesWizard.types";
import type { DataConnectorConfiguration } from "../dataConnectorsV2/components/useDataConnectorConfiguration.hook";
import type { SessionSecretSlotWithSecret } from "../ProjectPageV2/ProjectPageContent/SessionSecrets/sessionSecrets.types";
import type { Project } from "../projectsV2/api/projectV2.api";
import SessionExpiredDataConnectorsModal from "./SessionExpiredDataConnectorsModal";
import SessionRepositoriesModal from "./SessionRepositoriesModal";
import SessionSecretsModal from "./SessionSecretsModal";
import SessionStorageCredentials from "./SessionStorageCredentials";
import type {
  SharedPrerequisiteStep,
  SharedPrerequisiteStepId,
} from "./sharedPrerequisites.utils";

const SHARED_PREREQUISITE_STEP_LABELS: Record<
  SharedPrerequisiteStepId,
  string
> = {
  repositories: "Repositories",
  expiredDataConnectors: "Expired data connectors",
  sessionSecrets: "Session secrets",
  storageCredentials: "Storage credentials",
};

const SHARED_STEP_COPY = {
  session: {
    repositoryWarningIntro: "your attention before launching the session",
    secretRequirement: "a value before launching the session",
  },
  job: {
    repositoryWarningIntro: "your attention before submitting the job",
    secretRequirement: "a value before submitting the job",
  },
} as const;

export type PrerequisiteStepContext = keyof typeof SHARED_STEP_COPY;

export function sharedPrerequisiteWizardStep(
  step: SharedPrerequisiteStep,
  resolved: number,
  content: ReactNode,
): WizardStep {
  return {
    id: step.id,
    kind: "multi",
    label: SHARED_PREREQUISITE_STEP_LABELS[step.id],
    resolved,
    total: step.items.length,
    content,
  };
}

interface SharedPrerequisiteStepContentProps {
  context?: PrerequisiteStepContext;
  dataConnectorConfigs: DataConnectorConfiguration[];
  onCredentialsResolved: (configs: DataConnectorConfiguration[]) => void;
  onStorageTestingChange: (testing: boolean) => void;
  project: Project;
  repositoriesReady: boolean;
  sessionSecretSlotsWithSecrets: SessionSecretSlotWithSecret[];
  step: SharedPrerequisiteStep;
  userSecretsReady: boolean;
}

export default function SharedPrerequisiteStepContent({
  context = "session",
  dataConnectorConfigs,
  onCredentialsResolved,
  onStorageTestingChange,
  project,
  repositoriesReady,
  sessionSecretSlotsWithSecrets,
  step,
  userSecretsReady,
}: SharedPrerequisiteStepContentProps) {
  const copy = SHARED_STEP_COPY[context];
  if (step.id === "repositories") {
    return (
      <SessionRepositoriesModal
        project={project}
        repositoriesReady={repositoriesReady}
        visibleItems={step.items}
        warningIntro={copy.repositoryWarningIntro}
      />
    );
  }
  if (step.id === "expiredDataConnectors") {
    return (
      <SessionExpiredDataConnectorsModal
        dataConnectors={dataConnectorConfigs}
        visibleItems={step.items}
      />
    );
  }
  if (step.id === "sessionSecrets") {
    return (
      <SessionSecretsModal
        project={project}
        requires={copy.secretRequirement}
        sessionSecretSlotsWithSecrets={sessionSecretSlotsWithSecrets}
        userSecretsReady={userSecretsReady}
        visibleItems={step.items}
      />
    );
  }
  if (step.id === "storageCredentials") {
    return (
      <SessionStorageCredentials
        context={context}
        dataConnectorConfigs={dataConnectorConfigs}
        onCredentialResolved={onCredentialsResolved}
        onTestingChange={onStorageTestingChange}
      />
    );
  }
  const unhandled: never = step.id;
  throw new Error(`Unknown prerequisite step: ${unhandled}`);
}
