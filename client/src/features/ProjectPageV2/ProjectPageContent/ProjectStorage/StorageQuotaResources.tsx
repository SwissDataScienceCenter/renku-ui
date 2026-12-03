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

import cx from "classnames";

import RtkOrDataServicesError from "~/components/errors/RtkOrDataServicesError";
import { Loader } from "~/components/Loader";
import {
  useGetStorageQuotasByStorageQuotaIdResourcesQuery,
  type StorageQuota,
} from "~/features/sessionsV2/api/computeResources.api";

interface StorageQuotaResourcesProps {
  className?: string;
  detailed?: boolean;
  storageQuota: StorageQuota;

  /** Size being requested (either as new storage or as extension). */
  incrementSize?: number;
}

export default function StorageQuotaResources({
  className,
  detailed,
  storageQuota,
  incrementSize,
}: StorageQuotaResourcesProps) {
  const {
    data: resources,
    isLoading,
    error,
  } = useGetStorageQuotasByStorageQuotaIdResourcesQuery({
    storageQuotaId: storageQuota.id,
  });

  if (isLoading) {
    return (
      <div className={className}>
        <Loader className="me-1" inline size={16} />
        Loading storage quota...
      </div>
    );
  }

  if (error || resources == null) {
    return (
      <div className={className}>
        <p className="mb-0">Error: could not load quota usage</p>
        <RtkOrDataServicesError dismissible={false} error={error} />
      </div>
    );
  }

  if (detailed) {
    const total = Math.max(
      storageQuota.total_size,
      resources.allocated_size + resources.requested_size,
    );
    const percentAllocated = (resources.allocated_size / total) * 100;
    const percentRequested = (resources.requested_size / total) * 100;

    const percentIncrement = incrementSize && (incrementSize / total) * 100;
    const incrementColor =
      incrementSize && incrementSize > resources.free_size
        ? "bg-danger"
        : "bg-info";

    return (
      <div className={className}>
        <div>
          Free space: {resources.free_size}&nbsp;GB, allocated space:{" "}
          {resources.allocated_size}&nbsp;GB, requested space:{" "}
          {resources.requested_size}&nbsp;GB
        </div>
        <div className="progress-stacked">
          <div
            className="progress"
            role="progressbar"
            aria-label="Allocated storage"
            aria-valuenow={percentAllocated}
            aria-valuemin={0}
            aria-valuemax={100}
            style={{ width: `${percentAllocated}%` }}
          >
            <div className="progress-bar"></div>
          </div>
          <div
            className="progress"
            role="progressbar"
            aria-label="Requested storage"
            aria-valuenow={percentRequested}
            aria-valuemin={0}
            aria-valuemax={100}
            style={{ width: `${percentRequested}%` }}
          >
            <div
              className={cx("progress-bar", "progress-bar-striped", "bg-info")}
            ></div>
          </div>
          {percentIncrement && (
            <div
              className="progress"
              role="progressbar"
              aria-label="Requested storage"
              aria-valuenow={percentIncrement}
              aria-valuemin={0}
              aria-valuemax={100}
              style={{ width: `${percentIncrement}%` }}
            >
              <div className={cx("progress-bar", incrementColor)}></div>
            </div>
          )}
        </div>
      </div>
    );
  }

  const total = Math.max(
    storageQuota.total_size,
    resources.allocated_size + resources.requested_size,
  );

  const used = resources.allocated_size + resources.requested_size;
  const percent = (used / total) * 100;

  const percentIncrement = incrementSize && (incrementSize / total) * 100;
  const incrementColor =
    incrementSize && incrementSize > resources.free_size
      ? "bg-danger"
      : "bg-info";

  return (
    <div className={className}>
      <div>
        Free space: {resources.free_size}&nbsp;GB, used space: {used}&nbsp;GB
      </div>
      {percentIncrement ? (
        <div className="progress-stacked">
          <div
            className="progress"
            role="progressbar"
            aria-label="Allocated storage"
            aria-valuenow={percent}
            aria-valuemin={0}
            aria-valuemax={100}
            style={{ width: `${percent}%` }}
          >
            <div className="progress-bar"></div>
          </div>
          <div
            className="progress"
            role="progressbar"
            aria-label="Requested storage"
            aria-valuenow={percentIncrement}
            aria-valuemin={0}
            aria-valuemax={100}
            style={{ width: `${percentIncrement}%` }}
          >
            <div className={cx("progress-bar", incrementColor)}></div>
          </div>
        </div>
      ) : (
        <div
          className="progress"
          role="progressbar"
          aria-label="Storage quota usage"
          aria-valuenow={percent}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div className="progress-bar" style={{ width: `${percent}%` }}></div>
        </div>
      )}
    </div>
  );
}
