import ContainerWrap from "~/components/container/ContainerWrap";
import ConnectedServicesPage from "~/features/connectedServices/ConnectedServicesPage";
import GroupNew from "~/features/groupsV2/new/GroupNew";
import ProjectV2New from "~/features/projectsV2/new/ProjectV2New";

export default function IntegrationsPage() {
  return (
    <ContainerWrap>
      <ProjectV2New />
      <GroupNew />

      <ConnectedServicesPage />
    </ContainerWrap>
  );
}
