import { type MetaDescriptor } from "react-router";

import ContainerWrap from "~/components/container/ContainerWrap";
import GroupNew from "~/features/groupsV2/new/GroupNew";
import ProjectV2New from "~/features/projectsV2/new/ProjectV2New";
import SecretsV2 from "~/features/secretsV2/SecretsV2";
import { makeMeta, makeMetaTitle } from "~/utils/meta/meta";

const title = makeMetaTitle(["User Secrets", "Renku"]);
const meta_ = makeMeta({ title });

export function meta(): MetaDescriptor[] {
  return meta_;
}

export default function UserSecretsPage() {
  return (
    <ContainerWrap>
      <ProjectV2New />
      <GroupNew />

      <SecretsV2 />
    </ContainerWrap>
  );
}
