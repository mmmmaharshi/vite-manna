import TabLayout from "./tab-layout";
import { useAppShell } from "./use-app-shell";

const AppShell = () => {
  const boot = useAppShell();

  return <TabLayout boot={boot} />;
};

export default AppShell;
