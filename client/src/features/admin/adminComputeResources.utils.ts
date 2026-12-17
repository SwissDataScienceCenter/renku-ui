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
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

import type { ResourceFlavorForm } from "./adminComputeResources.types";

interface RemoteKindLike {
  kind: string | null;
}

// Firecrest pools need whole CPU cores (SLURM); K8s allows fractional.
export function poolRequiresIntegerCpu(
  remote: RemoteKindLike | null | undefined,
): boolean {
  return remote?.kind === "firecrest";
}

export interface ResourceClassFormRemote {
  systemName: string;
  partition: string;
  forwardResourceValues: boolean;
}

export function buildResourceClassRemote(
  form: ResourceClassFormRemote,
  isFirecrest: boolean,
):
  | {
      system_name?: string;
      partition?: string;
      forward_resource_values: boolean;
    }
  | undefined {
  if (!isFirecrest) return undefined;
  const system_name = form.systemName.trim() || undefined;
  const partition = form.partition.trim() || undefined;
  return {
    system_name,
    partition,
    forward_resource_values: form.forwardResourceValues,
  };
}

// The API takes an empty description as "clear it"; on create we omit it instead.
export function buildResourceFlavorValues(data: ResourceFlavorForm) {
  return {
    name: data.name.trim(),
    cpu: data.cpu,
    memory: data.memory,
    gpu: data.gpu,
    default_storage: data.default_storage,
    max_storage: data.max_storage,
  };
}

export function buildResourceFlavor(data: ResourceFlavorForm) {
  const description = data.description.trim();
  return {
    ...buildResourceFlavorValues(data),
    ...(description ? { description } : {}),
  };
}

export function buildResourceFlavorPatch(data: ResourceFlavorForm) {
  return {
    ...buildResourceFlavorValues(data),
    description: data.description.trim(),
  };
}

/** Whether a resource pool threshold input has no value (0 is a value). */
export function isThresholdEmpty(value: unknown): boolean {
  return value == null || `${value}`.trim() === "";
}

export function thresholdMinutesToSeconds(
  minutes: number | string | null | undefined,
): number | undefined {
  if (minutes == null || `${minutes}`.trim() === "") {
    return undefined;
  }
  const value = Number(minutes);
  if (!Number.isFinite(value) || value <= 0) {
    return undefined;
  }
  return Math.round(value * 60);
}

export function validatePauseWarningMinutes(
  pauseWarningMinutes: unknown,
  { idleThresholdMinutes }: { idleThresholdMinutes?: number | string },
): true | string {
  const warning = thresholdMinutesToSeconds(
    pauseWarningMinutes as number | string | undefined,
  );
  if (warning == null) {
    return true;
  }
  const idle = thresholdMinutesToSeconds(idleThresholdMinutes);
  if (idle == null) {
    return "A pause warning requires a maximum idle time.";
  }
  if (warning >= idle) {
    return "The pause warning must be shorter than the maximum idle time.";
  }
  return true;
}
