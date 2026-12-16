import { type MetaDescriptor } from "react-router";

import ContainerWrap from "~/components/container/ContainerWrap";
import GroupNew from "~/features/groupsV2/new/GroupNew";
import ProjectV2New from "~/features/projectsV2/new/ProjectV2New";
import LazySshKeysPage from "~/features/sshKeys/LazySshKeysPage";
import { makeMeta, makeMetaTitle } from "~/utils/meta/meta";

const title = makeMetaTitle(["SSH Keys", "Renku"]);
const meta_ = makeMeta({ title });

export function meta(): MetaDescriptor[] {
  return meta_;
}

export default function SshKeysPage() {
  return (
    <ContainerWrap>
      <ProjectV2New />
      <GroupNew />

      <LazySshKeysPage />
    </ContainerWrap>
  );
}
