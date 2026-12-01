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
import { useCallback, useEffect, useMemo } from "react";
import { ChevronDown } from "react-bootstrap-icons";
import {
  Controller,
  FieldValues,
  UseControllerProps,
  useWatch,
} from "react-hook-form";
import Select, {
  components,
  type ClassNamesConfig,
  type GroupBase,
  type GroupHeadingProps,
  type MenuListProps,
  type OptionProps,
  type SelectComponentsConfig,
  type SingleValue,
} from "react-select";
import { Label } from "reactstrap";

import type { StorageQuota } from "~/features/sessionsV2/api/computeResources.api";
import StorageQuotaDocumentation from "./StorageQuotaDocumentation";
import type { ResourcePoolWithStorageQuotas } from "./useGetStorageQuotasWithResourcePools.hook";

import styles from "./StorageQuotaSelector.module.scss";

interface StorageQuotaSelectorProps<
  T extends FieldValues,
> extends UseControllerProps<T> {
  resourcePoolsWithStorageQuotas: ResourcePoolWithStorageQuotas[];
}

export default function StorageQuotaSelector<T extends FieldValues>({
  resourcePoolsWithStorageQuotas,
  ...controllerProps
}: StorageQuotaSelectorProps<T>) {
  const defaultValue = useMemo(
    () =>
      resourcePoolsWithStorageQuotas
        .find(({ storageQuotas }) => storageQuotas.length > 0)
        ?.storageQuotas.at(0)?.id,
    [resourcePoolsWithStorageQuotas],
  );

  const selectedStorageQuotaId = useWatch({
    control: controllerProps.control,
    name: controllerProps.name,
  }) as string;

  const selectedStorageQuota = useMemo(
    () =>
      resourcePoolsWithStorageQuotas
        .flatMap(({ storageQuotas }) => storageQuotas)
        .find(({ id }) => id === selectedStorageQuotaId),
    [resourcePoolsWithStorageQuotas, selectedStorageQuotaId],
  );

  return (
    <>
      <Label for="project-storage-quota-select-input">Storage Quota</Label>
      <Controller
        {...controllerProps}
        render={({
          field: { onBlur, onChange, value, disabled },
          fieldState: { error },
        }) => (
          <>
            <div data-cy="project-storage-quota-select">
              <StorageQuotaSelect
                defaultValue={defaultValue}
                disabled={disabled}
                name={controllerProps.name}
                onBlur={onBlur}
                onChange={onChange}
                resourcePoolsWithStorageQuotas={resourcePoolsWithStorageQuotas}
                value={value ?? ""}
              />
            </div>
            <div className="invalid-feedback">
              {error?.message ? (
                <>{error.message}</>
              ) : (
                <>Please select a valid storage quota.</>
              )}
            </div>
          </>
        )}
        rules={
          controllerProps.rules ?? {
            required: "Please select a storage quota.",
          }
        }
      />
      {selectedStorageQuota?.storage_flavor_documentation && (
        <StorageQuotaDocumentation storageQuota={selectedStorageQuota} />
      )}
    </>
  );
}

interface StorageQuotaSelectProps {
  defaultValue?: string;
  disabled?: boolean;
  name: string;
  onBlur?: () => void;
  onChange?: (newValue?: string) => void;
  resourcePoolsWithStorageQuotas: ResourcePoolWithStorageQuotas[];
  value: string;
}

function StorageQuotaSelect({
  defaultValue: defaultValue_,
  disabled,
  name,
  onBlur,
  onChange: onChange_,
  resourcePoolsWithStorageQuotas,
  value: value_,
}: StorageQuotaSelectProps) {
  const options = useMemo(
    () => makeGroupedOptions(resourcePoolsWithStorageQuotas),
    [resourcePoolsWithStorageQuotas],
  );
  const defaultValue = useMemo(
    () =>
      options
        .flatMap(({ options }) => options)
        .find(({ id }) => id === defaultValue_),
    [defaultValue_, options],
  );
  const value = useMemo(
    () =>
      options.flatMap(({ options }) => options).find(({ id }) => id === value_),
    [options, value_],
  );

  const onChange = useCallback(
    (newValue: SingleValue<StorageQuota>) => {
      onChange_?.(newValue?.id);
    },
    [onChange_],
  );

  // We need to set the default value by hand here
  useEffect(() => {
    if (onChange_ != null && defaultValue_ && !value_) {
      onChange_(defaultValue_);
    }
  }, [defaultValue_, onChange_, value_]);

  return (
    <Select
      id="project-storage-quota-select"
      inputId="project-storage-quota-select-input"
      classNames={selectClassNames}
      components={selectComponents}
      defaultValue={defaultValue}
      getOptionLabel={(option) => option.storage_flavor_display_name}
      getOptionValue={(option) => option.id}
      isClearable={false}
      isDisabled={disabled}
      isSearchable={false}
      name={name}
      onBlur={onBlur}
      onChange={onChange}
      options={options}
      unstyled
      value={value}
    />
  );
}

interface OptionGroup extends GroupBase<StorageQuota> {
  label: string;
  resourcePool: ResourcePoolWithStorageQuotas;
}

function makeGroupedOptions(
  resourcePools: ResourcePoolWithStorageQuotas[],
): OptionGroup[] {
  return resourcePools.map((resourcePool) => ({
    label: resourcePool.name,
    options: resourcePool.storageQuotas,
    resourcePool,
  }));
}

const selectComponents: SelectComponentsConfig<
  StorageQuota,
  false,
  OptionGroup
> = {
  DropdownIndicator: (props) => {
    return (
      <components.DropdownIndicator {...props}>
        <ChevronDown className="bi" />
      </components.DropdownIndicator>
    );
  },
  // Option: (
  //   props: OptionProps<StorageQuota, false, OptionGroup>,
  // ) => {
  //   const { data: sessionClass } = props;
  //   return (
  //     <components.Option {...props}>
  //       <OptionOrSingleValueContent sessionClass={sessionClass} />
  //     </components.Option>
  //   );
  // },
  // SingleValue: (
  //   props: SingleValueProps<ResourceClassWithIdFiltered, false, OptionGroup>,
  // ) => {
  //   const { data: sessionClass } = props;
  //   return (
  //     <components.SingleValue {...props}>
  //       <OptionOrSingleValueContent sessionClass={sessionClass} />
  //     </components.SingleValue>
  //   );
  // },
  GroupHeading: (
    props: GroupHeadingProps<StorageQuota, false, OptionGroup>,
  ) => {
    return (
      <components.GroupHeading {...props}>
        <span className={cx("text-uppercase", "me-1")}>{props.data.label}</span>
        {/* {props.data.maxIdle && (
          <span> (paused after {props.data.maxIdle} of inactivity)</span>
        )} */}
      </components.GroupHeading>
    );
  },
  MenuList: (props: MenuListProps<StorageQuota, false, OptionGroup>) => {
    return (
      <components.MenuList
        {...props}
        innerProps={{
          ...props.innerProps,
          onClick: (e) => {
            e.stopPropagation();
          },
        }}
      />
    );
  },
};

const selectClassNames: ClassNamesConfig<StorageQuota, false, OptionGroup> = {
  control: ({ menuIsOpen }) =>
    cx(
      menuIsOpen ? "rounded-top" : "rounded",
      "bg-white",
      "border",
      "cursor-pointer",
      // styles.control2,
    ),
  dropdownIndicator: () => cx("pe-2"),
  groupHeading: () => cx("px-2", styles.groupHeading),
  menu: () => cx("bg-white", "rounded-bottom", "border", "border-top-0"),
  menuList: () => cx("d-grid", "gap-2"),
  option: ({ isFocused, isSelected }) =>
    cx(
      "d-grid",
      "gap-1",
      "p-2",
      // styles.option,
      // isFocused && styles.optionIsFocused,
      // !isFocused && isSelected && styles.optionIsSelected,
    ),
  placeholder: () => cx("px-2"),
  singleValue: () => cx("d-grid", "gap-1", "px-2" /*, styles.singleValue*/),
};

interface OptionOrSingleValueContentProps {
  storageQuota: StorageQuota;
}

const OptionOrSingleValueContent = ({
  storageQuota,
}: OptionOrSingleValueContentProps) => {
  // const canBeUsed =
  //   sessionClass.matching &&
  //   (sessionClass.usage_hours_remaining == null ||
  //     sessionClass.usage_hours_remaining > 0);
  // const labelClassName = cx(
  //   "text-wrap",
  //   "text-break",
  //   styles.label,
  //   canBeUsed && styles.labelMatches,
  // );
  // const detailValueClassName = cx(styles.detail, styles.detailValue);
  // const detailLabelClassName = cx(styles.detail, styles.detailLabel);
  // const icon = canBeUsed ? faCheckCircle : faExclamationTriangle;
  // return (
  //   <>
  //     <span className={labelClassName}>
  //       <FontAwesomeIcon icon={icon} /> {sessionClass.name}{" "}
  //       <span className="text-muted">
  //         {usageAvailableString(sessionClass.usage_hours_remaining, true)}
  //       </span>
  //     </span>{" "}
  //     <span className={detailValueClassName}>{sessionClass.cpu}</span>{" "}
  //     <span className={detailLabelClassName}>CPUs</span>{" "}
  //     <span className={detailValueClassName}>{sessionClass.memory}</span>
  //     <span className={detailLabelClassName}>
  //       <span className={styles.detailUnit}>GB</span> RAM
  //     </span>{" "}
  //     <span className={detailValueClassName}>
  //       {sessionClass.default_storage}
  //     </span>
  //     <span className={detailLabelClassName}>
  //       <span className={styles.detailUnit}>GB</span> Disk
  //     </span>{" "}
  //     <span className={detailValueClassName}>{sessionClass.gpu}</span>{" "}
  //     <span className={detailLabelClassName}>GPUs</span>{" "}
  //   </>
  // );
};
