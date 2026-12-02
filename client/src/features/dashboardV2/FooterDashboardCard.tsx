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
 * limitations under the License
 */

import cx from "classnames";
import { ReactNode } from "react";
import { Card, CardBody } from "reactstrap";

import DashboardStyles from "./DashboardV2.module.scss";

interface FooterDashboardCardProps {
  className?: string;
  children: ReactNode;
  url: string;
}

export default function FooterDashboardCard({
  className,
  children,
  url,
}: FooterDashboardCardProps) {
  return (
    <Card className={cx(DashboardStyles.DashboardCard, "border-0", "h-100")}>
      <CardBody className={DashboardStyles.FooterCard}>
        <a
          target="_blank"
          className={cx(
            className,
            "text-primary",
            "d-flex",
            "flex-column",
            "gap-4",
            "align-items-center",
            "py-4",
            "link-primary",
            "stretched-link",
          )}
          rel="noreferrer noopener"
          href={url}
        >
          {children}
        </a>
      </CardBody>
    </Card>
  );
}
