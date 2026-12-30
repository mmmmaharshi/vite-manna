import { useCallback, useState } from "react";
import type { ReactNode } from "react";

import HighlightsPage from "../features/highlights/highlights-page";
import { ReaderScreen } from "../features/reader";
import { useReaderStore } from "../features/reader/store/reader-store";
import SettingsPage from "../features/settings/settings-page";
import InstallPrompt from "../features/update/install-prompt";
import UpdatePrompt from "../features/update/update-prompt";
import { cn } from "../shared/lib/cn";
import { URL_PARAM_VERSE } from "../shared/lib/reference";
import { useSearchParams } from "../shared/lib/search-params";
import { useWakeLock } from "../shared/lib/use-wake-lock";
import BottomNav from "./bottom-nav";
import type { TabId } from "./bottom-nav";

const TabPanel = ({
  active,
  children,
  mounted,
}: {
  active: boolean;
  children: ReactNode;
  mounted: boolean;
}) => {
  if (!mounted) {
    return null;
  }

  return <div className={cn(!active && "hidden")}>{children}</div>;
};

interface TabLayoutProps {
  booting?: boolean;
}

const TAB_PARAM = "tab";

const isTabId = (value: string | null): value is TabId =>
  value === "reader" || value === "highlights" || value === "settings";

const getTabFromParams = (params: URLSearchParams) => {
  const value = params.get(TAB_PARAM);

  return isTabId(value) ? value : "reader";
};

const TabLayout = ({ booting = false }: TabLayoutProps) => {
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = getTabFromParams(searchParams);
  const [visitedTabs, setVisitedTabs] = useState<ReadonlySet<TabId>>(
    () => new Set<TabId>([activeTab])
  );

  const handleTabChange = useCallback(
    (tab: TabId) => {
      setVisitedTabs((current) =>
        current.has(tab) ? current : new Set(current).add(tab)
      );

      const next = new URLSearchParams(window.location.search);

      if (tab === "reader") {
        next.delete(TAB_PARAM);
      } else {
        useReaderStore.getState().setPermalinkVerse(null);
        next.set(TAB_PARAM, tab);
        next.delete(URL_PARAM_VERSE);
      }

      setSearchParams(next, { replace: true });
    },
    [setSearchParams]
  );

  const handleNavigateToReader = useCallback(() => {
    handleTabChange("reader");
  }, [handleTabChange]);

  useWakeLock(!booting && activeTab === "reader");

  return (
    <div className="page-shell mx-auto min-h-dvh">
      <div className={cn(activeTab !== "reader" && "hidden")}>
        <ReaderScreen booting={booting} />
      </div>
      <TabPanel
        active={activeTab === "highlights"}
        mounted={activeTab === "highlights" || visitedTabs.has("highlights")}
      >
        <HighlightsPage onNavigateToReader={handleNavigateToReader} />
      </TabPanel>
      <TabPanel
        active={activeTab === "settings"}
        mounted={activeTab === "settings" || visitedTabs.has("settings")}
      >
        <SettingsPage />
      </TabPanel>
      <BottomNav activeTab={activeTab} onTabChange={handleTabChange} />
      {!booting && (
        <div className="pointer-events-none fixed inset-x-0 bottom-0 z-50 flex flex-col gap-2 p-4 pb-24">
          <div className="pointer-events-auto">
            <InstallPrompt />
          </div>
          <div className="pointer-events-auto">
            <UpdatePrompt />
          </div>
        </div>
      )}
    </div>
  );
};

export default TabLayout;
