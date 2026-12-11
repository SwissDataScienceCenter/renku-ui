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

import cx from "classnames";
import { useRef, type RefObject } from "react";
import { InfoCircle } from "react-bootstrap-icons";
import { PopoverBody, UncontrolledPopover } from "reactstrap";

import LazyMarkdown from "~/components/markdown/LazyMarkdown";

export function CredentialMoreInfo({ help }: { help: string }) {
  const ref = useRef<HTMLSpanElement>(null);

  return (
    <>
      <span ref={ref}>
        <InfoCircle className={cx("bi", "ms-1")} tabIndex={0} />
      </span>
      <UncontrolledPopover
        target={ref as RefObject<HTMLElement>}
        placement="right"
        trigger="hover focus"
      >
        <PopoverBody>
          <LazyMarkdown>{help}</LazyMarkdown>
        </PopoverBody>
      </UncontrolledPopover>
    </>
  );
}
