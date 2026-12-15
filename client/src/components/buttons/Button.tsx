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
/**
 *  renku-ui
 *
 *  Button.js
 *  Button code and presentation.
 */

import cx from "classnames";
import { ReactNode, useRef, type RefObject } from "react";
import { ArrowRight } from "react-bootstrap-icons";
import { Link } from "react-router";
import { UncontrolledTooltip } from "reactstrap";

/*
 * underline Link with icon
 */
export function UnderlineArrowLink({
  to,
  text,
  tooltip,
}: {
  text: string;
  to: string;
  tooltip: ReactNode;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  return (
    <>
      <span ref={ref}>
        <Link to={to}>
          {text}
          <ArrowRight className={cx("bi", "ms-1")} />
        </Link>
      </span>
      <UncontrolledTooltip target={ref as RefObject<HTMLElement>}>
        {tooltip}
      </UncontrolledTooltip>
    </>
  );
}
