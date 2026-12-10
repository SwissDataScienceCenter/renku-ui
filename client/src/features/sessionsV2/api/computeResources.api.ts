/*!
 * Copyright 2025 - Swiss Data Science Center (SDSC)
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

import {
  computeResourcesGeneratedApi,
  type GetResourceFlavorsApiArg,
  type GetResourceFlavorsApiResponse,
  type GetResourcePoolsApiArg,
  type GetResourcePoolsApiResponse,
} from "./computeResources.generated-api";

// Fixes some API endpoints
const withFixedEndpoints = computeResourcesGeneratedApi.injectEndpoints({
  overrideExisting: true,
  endpoints: (build) => ({
    getResourcePools: build.query<
      GetResourcePoolsApiResponse,
      GetResourcePoolsApiArg
    >({
      query: ({ resourcePoolsParams }) => ({
        url: "/resource_pools",
        params: resourcePoolsParams,
      }),
    }),
    getResourceFlavors: build.query<
      GetResourceFlavorsApiResponse,
      GetResourceFlavorsApiArg
    >({
      query: ({ resourceFlavorParams }) => ({
        url: "/resource_flavors",
        params: resourceFlavorParams,
      }),
    }),
  }),
});

// Adds tag handling for cache management
export const computeResourcesApi = withFixedEndpoints.enhanceEndpoints({
  addTagTypes: [
    "ResourceClass",
    "ResourceFlavor",
    "ResourcePool",
    "ResourcePoolMember",
    "StorageFlavor",
    "StorageQuota",
  ],
  endpoints: {
    getResourcePools: {
      providesTags: (result) =>
        result
          ? [
              ...result.map(({ id }) => ({
                id,
                type: "ResourcePool" as const,
              })),
            ]
          : ["ResourcePool"],
    },
    getResourcePoolsByResourcePoolId: {
      providesTags: (result) =>
        result
          ? [{ id: result.id, type: "ResourcePool" }, "ResourcePool"]
          : ["ResourcePool"],
    },
    postResourcePools: {
      invalidatesTags: ["ResourcePool", "ResourceClass"],
    },
    patchResourcePoolsByResourcePoolId: {
      invalidatesTags: (result, _error, { resourcePoolId }) =>
        result
          ? [{ id: resourcePoolId, type: "ResourcePool" }, "ResourceClass"]
          : ["ResourcePool", "ResourceClass"],
    },
    deleteResourcePoolsByResourcePoolId: {
      invalidatesTags: ["ResourcePool", "ResourceClass"],
    },
    getClassesByClassId: {
      providesTags: ["ResourceClass"],
    },
    postResourcePoolsByResourcePoolIdClasses: {
      invalidatesTags: (_result, _error, { resourcePoolId }) => [
        { id: resourcePoolId, type: "ResourcePool" },
        "ResourceClass",
        "ResourceFlavor",
      ],
    },
    patchResourcePoolsByResourcePoolIdClassesAndClassId: {
      invalidatesTags: (_result, _error, { resourcePoolId }) => [
        { id: resourcePoolId, type: "ResourcePool" },
        "ResourceClass",
        "ResourceFlavor",
      ],
    },
    deleteResourcePoolsByResourcePoolIdClassesAndClassId: {
      invalidatesTags: (_result, _error, { resourcePoolId }) => [
        { id: resourcePoolId, type: "ResourcePool" },
        "ResourceClass",
        "ResourceFlavor",
      ],
    },
    getResourceFlavors: {
      providesTags: (result) =>
        result
          ? [
              ...result.map(({ id }) => ({
                id,
                type: "ResourceFlavor" as const,
              })),
              "ResourceFlavor",
            ]
          : ["ResourceFlavor"],
    },
    getResourceFlavorsByResourceFlavorId: {
      providesTags: (result) =>
        result
          ? [{ id: result.id, type: "ResourceFlavor" as const }]
          : ["ResourceFlavor"],
    },
    getResourceFlavorsByResourceFlavorIdResourceClasses: {
      providesTags: (_result, _error, { resourceFlavorId }) => [
        { id: resourceFlavorId, type: "ResourceFlavor" as const },
        "ResourceClass",
      ],
    },
    postResourceFlavors: {
      invalidatesTags: ["ResourceFlavor"],
    },
    patchResourceFlavorsByResourceFlavorId: {
      invalidatesTags: ["ResourceFlavor", "ResourceClass", "ResourcePool"],
    },
    deleteResourceFlavorsByResourceFlavorId: {
      invalidatesTags: ["ResourceFlavor", "ResourceClass", "ResourcePool"],
    },
    getResourcePoolsByResourcePoolIdMembers: {
      providesTags: (result, _error, { resourcePoolId }) =>
        result
          ? [
              ...result.map((member) => ({
                id: `${member.member_type}-${member.id}`,
                type: "ResourcePoolMember" as const,
              })),
              { id: `LIST-${resourcePoolId}`, type: "ResourcePoolMember" },
            ]
          : [{ id: `LIST-${resourcePoolId}`, type: "ResourcePoolMember" }],
    },
    postResourcePoolsByResourcePoolIdMembers: {
      invalidatesTags: (_result, _error, { resourcePoolId }) => [
        { id: `LIST-${resourcePoolId}`, type: "ResourcePoolMember" },
      ],
    },
    deleteResourcePoolsByResourcePoolIdMembersAndMemberTypeMemberId: {
      invalidatesTags: (_result, _error, { resourcePoolId }) => [
        { id: `LIST-${resourcePoolId}`, type: "ResourcePoolMember" },
      ],
    },
    getStorageFlavors: {
      providesTags: (result) =>
        result
          ? [
              ...result.map(({ id }) => ({
                id,
                type: "StorageFlavor" as const,
              })),
              { id: "LIST", type: "StorageFlavor" },
            ]
          : ["StorageFlavor"],
    },
    postStorageFlavors: {
      invalidatesTags: [{ id: "LIST", type: "StorageFlavor" }],
    },
    patchStorageFlavorsByStorageFlavorId: {
      invalidatesTags: (_result, _error, { storageFlavorId }) => [
        { id: storageFlavorId, type: "StorageFlavor" },
      ],
    },
    deleteStorageFlavorsByStorageFlavorId: {
      invalidatesTags: (_result, _error, { storageFlavorId }) => [
        { id: storageFlavorId, type: "StorageFlavor" },
        { id: "LIST", type: "StorageFlavor" },
      ],
    },
    getStorageQuotas: {
      providesTags: (result) =>
        result
          ? [
              ...result.map(({ id }) => ({
                id,
                type: "StorageQuota" as const,
              })),
              ...result.map(({ storage_flavor_id }) => ({
                id: storage_flavor_id,
                type: "StorageFlavor" as const,
              })),
              { id: "LIST", type: "StorageQuota" },
            ]
          : [{ id: "LIST", type: "StorageQuota" }],
    },
    postStorageQuotas: {
      invalidatesTags: [{ id: "LIST", type: "StorageQuota" }],
    },
    getStorageQuotasByStorageQuotaId: {
      providesTags: (result) =>
        result ? [{ id: result.id, type: "StorageQuota" }] : ["StorageQuota"],
    },
    patchStorageQuotasByStorageQuotaId: {
      invalidatesTags: (_result, _error, { storageQuotaId }) => [
        { id: storageQuotaId, type: "StorageQuota" },
      ],
    },
    deleteStorageQuotasByStorageQuotaId: {
      invalidatesTags: (_result, _error, { storageQuotaId }) => [
        { id: storageQuotaId, type: "StorageQuota" },
        { id: "LIST", type: "StorageQuota" },
      ],
    },
    getStorageQuotasByStorageQuotaIdResources: {
      providesTags: (result) =>
        result ? [{ id: result.id, type: "StorageQuota" }] : ["StorageQuota"],
    },
  },
});

export const {
  // "resource pools" hooks
  useGetResourcePoolsQuery,
  useGetResourcePoolsByResourcePoolIdQuery,
  usePostResourcePoolsMutation,
  usePatchResourcePoolsByResourcePoolIdMutation,
  useDeleteResourcePoolsByResourcePoolIdMutation,

  // "resource classes" hooks
  useGetClassesByClassIdQuery,
  usePostResourcePoolsByResourcePoolIdClassesMutation,
  usePatchResourcePoolsByResourcePoolIdClassesAndClassIdMutation,
  useDeleteResourcePoolsByResourcePoolIdClassesAndClassIdMutation,

  // "resource flavors" hooks
  useGetResourceFlavorsQuery,
  useGetResourceFlavorsByResourceFlavorIdQuery,
  useGetResourceFlavorsByResourceFlavorIdResourceClassesQuery,
  usePostResourceFlavorsMutation,
  usePatchResourceFlavorsByResourceFlavorIdMutation,
  useDeleteResourceFlavorsByResourceFlavorIdMutation,

  // "members" hooks
  useGetResourcePoolsByResourcePoolIdMembersQuery,
  usePostResourcePoolsByResourcePoolIdMembersMutation,
  useDeleteResourcePoolsByResourcePoolIdMembersAndMemberTypeMemberIdMutation,

  // "storage flavors" hooks
  useGetStorageFlavorsQuery,
  usePostStorageFlavorsMutation,
  usePatchStorageFlavorsByStorageFlavorIdMutation,
  useDeleteStorageFlavorsByStorageFlavorIdMutation,

  // "storage quotas" hooks
  useGetStorageQuotasQuery,
  usePostStorageQuotasMutation,
  useGetStorageQuotasByStorageQuotaIdQuery,
  usePatchStorageQuotasByStorageQuotaIdMutation,
  useDeleteStorageQuotasByStorageQuotaIdMutation,
  useGetStorageQuotasByStorageQuotaIdResourcesQuery,
} = computeResourcesApi;

export type * from "./computeResources.generated-api";
