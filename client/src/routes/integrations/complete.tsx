import type { MetaDescriptor } from "react-router";

import ContainerWrap from "~/components/container/ContainerWrap";
import OAuthCompletePage from "~/features/connectedServices/OAuthCompletePage";
import GroupNew from "~/features/groupsV2/new/GroupNew";
import ProjectV2New from "~/features/projectsV2/new/ProjectV2New";
import { makeMeta, makeMetaTitle } from "~/utils/meta/meta";

const title = makeMetaTitle(["Connection Completed", "Integrations", "Renku"]);
const meta_ = makeMeta({ title });

export function meta(): MetaDescriptor[] {
  return meta_;
}
export default function IntegrationsPage() {
  return (
    <ContainerWrap>
      <ProjectV2New />
      <GroupNew />

      <OAuthCompletePage />
    </ContainerWrap>
  );
}
