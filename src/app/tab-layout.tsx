import { Spinner } from "@heroui/react";
import { lazy, Suspense, useCallback, useState } from "react";
import type { ReactNode } from "react";

import { ReaderScreen } from "../features/reader";
import { useReaderStore } from "../features/reader/store/reader-store";
import InstallPrompt from "../features/update/install-prompt";
import UpdatePrompt from "../features/update/update-prompt";
import { cn } from "../shared/lib/cn";
import { URL_PARAM_VERSE } from "../shared/lib/reference";
import { useSearchParams } from "../shared/lib/search-params";
import BottomNav from "./bottom-nav";
import type { TabId } from "./bottom-nav";

const HighlightsPage = lazy(
  () => import("../features/highlights/highlights-page")
);

const SearchPage = lazy(() => import("../features/search/search-page"));
const SettingsPage = lazy(() => import("../features/settings/settings-page"));

const pageFallback = (
  <div className="flex min-h-dvh items-center justify-center">
    <Spinner size="lg" aria-label="Loading" />
  </div>
);

const LazyTab = ({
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

  return (
    <div className={cn(!active && "hidden")}>
      <Suspense fallback={pageFallback}>{children}</Suspense>
    </div>
  );
};

const TabLayout = () => {
  const [activeTab, setActiveTab] = useState<TabId>("reader");
  const [visitedTabs, setVisitedTabs] = useState<ReadonlySet<TabId>>(
    () => new Set<TabId>(["reader"])
  );
  const [searchParams, setSearchParams] = useSearchParams();

  const handleTabChange = useCallback(
    (tab: TabId) => {
      setActiveTab(tab);
      setVisitedTabs((current) =>
        current.has(tab) ? current : new Set(current).add(tab)
      );

      if (tab !== "reader") {
        useReaderStore.getState().setPermalinkVerse(null);

        const next = new URLSearchParams(searchParams);
        next.delete(URL_PARAM_VERSE);
        setSearchParams(next, { replace: true });
      }
    },
    [searchParams, setSearchParams]
  );

  return (
    <div className="page-shell mx-auto min-h-dvh">
      <div className={cn(activeTab !== "reader" && "hidden")}>
        <ReaderScreen />
      </div>
      <LazyTab
        active={activeTab === "search"}
        mounted={visitedTabs.has("search")}
      >
        <SearchPage onNavigateToReader={() => setActiveTab("reader")} />
      </LazyTab>
      <LazyTab
        active={activeTab === "highlights"}
        mounted={visitedTabs.has("highlights")}
      >
        <HighlightsPage onNavigateToReader={() => setActiveTab("reader")} />
      </LazyTab>
      <LazyTab
        active={activeTab === "settings"}
        mounted={visitedTabs.has("settings")}
      >
        <SettingsPage />
      </LazyTab>
      <BottomNav activeTab={activeTab} onTabChange={handleTabChange} />
      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-50 flex flex-col gap-2 p-4 pb-20">
        <div className="pointer-events-auto">
          <InstallPrompt />
        </div>
        <div className="pointer-events-auto">
          <UpdatePrompt />
        </div>
      </div>
    </div>
  );
};

export default TabLayout;
