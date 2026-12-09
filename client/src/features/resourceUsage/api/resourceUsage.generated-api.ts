import { resourceUsageEmptyApi as api } from "./resourceUsage.empty-api";

const injectedRtkApi = api.injectEndpoints({
  endpoints: (build) => ({
    getResourcePoolsByResourcePoolIdUsage: build.query<
      GetResourcePoolsByResourcePoolIdUsageApiResponse,
      GetResourcePoolsByResourcePoolIdUsageApiArg
    >({
      query: (queryArg) => ({
        url: `/resource_pools/${queryArg.resourcePoolId}/usage`,
        params: {
          start_date: queryArg.startDate,
          end_date: queryArg.endDate,
          user_id: queryArg.userId,
        },
      }),
    }),
    getResourcePoolsByResourcePoolIdLimits: build.query<
      GetResourcePoolsByResourcePoolIdLimitsApiResponse,
      GetResourcePoolsByResourcePoolIdLimitsApiArg
    >({
      query: (queryArg) => ({
        url: `/resource_pools/${queryArg.resourcePoolId}/limits`,
        params: {
          user_id: queryArg.userId,
        },
      }),
    }),
    putResourcePoolsByResourcePoolIdLimits: build.mutation<
      PutResourcePoolsByResourcePoolIdLimitsApiResponse,
      PutResourcePoolsByResourcePoolIdLimitsApiArg
    >({
      query: (queryArg) => ({
        url: `/resource_pools/${queryArg.resourcePoolId}/limits`,
        method: "PUT",
        body: queryArg.resourcePoolLimitPut,
      }),
    }),
    deleteResourcePoolsByResourcePoolIdLimits: build.mutation<
      DeleteResourcePoolsByResourcePoolIdLimitsApiResponse,
      DeleteResourcePoolsByResourcePoolIdLimitsApiArg
    >({
      query: (queryArg) => ({
        url: `/resource_pools/${queryArg.resourcePoolId}/limits`,
        method: "DELETE",
      }),
    }),
  }),
  overrideExisting: false,
});
export { injectedRtkApi as resourceUsageGeneratedApi };
export type GetResourcePoolsByResourcePoolIdUsageApiResponse =
  /** status 200 Return the pool usage. */ ResourcePoolUsage;
export type GetResourcePoolsByResourcePoolIdUsageApiArg = {
  resourcePoolId: number;
  startDate?: string;
  endDate?: string;
  userId?: string;
};
export type GetResourcePoolsByResourcePoolIdLimitsApiResponse =
  /** status 200 Return the resource pool limits. */ ResourcePoolLimitsWithUsage;
export type GetResourcePoolsByResourcePoolIdLimitsApiArg = {
  resourcePoolId: number;
  userId?: string;
};
export type PutResourcePoolsByResourcePoolIdLimitsApiResponse =
  /** status 200 The input limits have been updated. */ ResourcePoolLimitPut;
export type PutResourcePoolsByResourcePoolIdLimitsApiArg = {
  resourcePoolId: number;
  resourcePoolLimitPut: ResourcePoolLimitPut;
};
export type DeleteResourcePoolsByResourcePoolIdLimitsApiResponse = unknown;
export type DeleteResourcePoolsByResourcePoolIdLimitsApiArg = {
  resourcePoolId: number;
};
export type ResourcePoolUsage = {
  /** The total compute usage of the resource pool in the specified period, in credits. */
  total_usage: number;
  /** The compute usage of a specific user within the resource pool in the specified period, in credits. */
  user_usage?: number;
  /** The start date of the usage period, in ISO 8601 format, if unset or None means from beginning of time. */
  start_date?: string;
  /** The end date of the usage period, in ISO 8601 format, if unset or None means now. */
  end_date?: string;
};
export type ErrorResponse = {
  error: {
    code: number;
    detail?: string;
    message: string;
    /** Sentry trace ID for linking to corresponding log entries */
    trace_id?: string;
  };
};
export type ResourceLimit = {
  /** The limit in credits for compute usage.
    A negative value means unlimited usage, zero means no allowance
    and a positive value indicates the number of available credits.
     */
  limit: number;
  /** The start date for the usage and limit period.
    If undefined it indicates the beginning of time.
     */
  start_date?: string;
  /** The date when the total limit expires and potentially resets.
    If undefined the limit does not reset.
     */
  end_date?: string;
};
export type ResourceLimitWithUsage = ResourceLimit & {
  /** The credits used for the corresponding period and quota.
    Not set if the usage is not known, e.g. for the per-user limit when no user is specified.
     */
  usage?: number;
};
export type ResourcePoolLimitsWithUsage = {
  pool_id: number;
  /** The total limit in credits for all users.
    A negative value means unlimited usage, zero means no allowance for this pool
    and a positive value indicates the number of available credits.
     */
  total_limit: ResourceLimitWithUsage;
  /** Credit limit per week, per user.
    A negative value means unlimited usage, zero means no allowance for this pool
    and a positive value indicates the number of available credits.
     */
  user_limit: ResourceLimitWithUsage;
};
export type ResourcePoolLimitPut = {
  /** Credit limit per week, per user.
    A negative value means unlimited usage, zero means no allowance for this pool
    and a positive value indicates the number of available credits.
     */
  user_limit: number;
};
export const {
  useGetResourcePoolsByResourcePoolIdUsageQuery,
  useGetResourcePoolsByResourcePoolIdLimitsQuery,
  usePutResourcePoolsByResourcePoolIdLimitsMutation,
  useDeleteResourcePoolsByResourcePoolIdLimitsMutation,
} = injectedRtkApi;
