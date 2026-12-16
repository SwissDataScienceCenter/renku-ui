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

import { type RemoteConfiguration as BackendRemoteConfiguration } from "../sessionsV2/api/computeResources.generated-api";
import { type ResourceClassFormRemote } from "./adminComputeResources.utils";

export interface ResourcePoolForm {
  name: string;
  public: boolean;
  quota: ResourcePoolFormQuota;
  hibernationThresholdMinutes?: number;
  idleThresholdMinutes?: number;
  pauseWarningMinutes?: number;
  clusterId: string;
  remote: RemoteConfiguration;
}

export interface ResourcePoolFormQuota {
  cpu: number;
  memory: number;
  gpu: number;
}

export interface RemoteConfiguration {
  enabled: boolean;
  kind: BackendRemoteConfiguration["kind"] | null;
  firecrestConfiguration: RemoteConfigurationDetailsFirecrest;
  runaiConfiguration: RemoteConfigurationDetailsRunai;
}

interface RemoteConfigurationDetailsFirecrest {
  providerId?: string;
  apiUrl: string;
  systemName: string;
  partition?: string;
}

interface RemoteConfigurationDetailsRunai {
  baseUrl: string;
  // This option should be also made available once it has been tested on the back end
  // providerId?: string;
}

export interface ResourceClassForm {
  name: string;
  cpu: number;
  memory: number;
  gpu: number;
  default_storage: number;
  max_storage: number;
  default: boolean;
  tolerations: ResourceClassFormToleration[];
  node_affinities: ResourceClassFormNodeAffinity[];
  remote: ResourceClassFormRemote;
  resource_flavor_id: string;
}

export interface ResourceFlavorForm {
  name: string;
  description: string;
  cpu: number;
  memory: number;
  gpu: number;
  default_storage: number;
  max_storage: number;
}

export interface StorageFlavorForm {
  k8s_storage_class_name: string;
  display_name: string;
  min_size: number;
  admin_documentation: string;
  documentation: string;
}

export interface StorageQuotaForm {
  resource_pool_id: number;
  storage_flavor_id: string;
  total_size: number;
  max_size: number;
}

export interface ResourceClassFormToleration {
  label: string;
}

export interface ResourceClassFormNodeAffinity {
  key: string;
  required_during_scheduling?: boolean;
}

export interface UpdateResourcePoolThresholdsForm {
  idleThresholdMinutes?: number;
  pauseWarningMinutes?: number;
  hibernationThresholdMinutes?: number;
}
