import { Book, Gear, Star } from "@gravity-ui/icons";
import { Surface } from "@heroui/react";
import type { MouseEvent } from "react";

import { URL_PARAM_VERSE } from "../shared/lib/reference";

/**
 * The bottom navigation tab.
 */
export type TabId = "reader" | "highlights" | "settings";

interface BottomNavProps {
  activeTab: TabId;
  onTabChange: (tab: TabId) => void;
}

const TABS: Array<{ id: TabId; label: string; Icon: typeof Book }> = [
  { Icon: Book, id: "reader", label: "Reading" },
  { Icon: Star, id: "highlights", label: "Highlights" },
  { Icon: Gear, id: "settings", label: "Settings" },
];

const buildTabHref = (id: TabId) => {
  if (typeof window === "undefined") {
    return "";
  }

  const params = new URLSearchParams(window.location.search);

  if (id === "reader") {
    params.delete("tab");
  } else {
    params.set("tab", id);
    params.delete(URL_PARAM_VERSE);
  }

  const query = params.toString();

  return `${window.location.pathname}${query === "" ? "" : `?${query}`}${window.location.hash}`;
};

const BottomNav = ({ activeTab, onTabChange }: BottomNavProps) => (
  <Surface className="glass-nav bottom-nav-float fixed inset-x-3 z-20 mx-auto max-w-md rounded-full">
    <nav
      aria-label="Main navigation"
      className="flex w-full items-center gap-1 p-1"
    >
      {TABS.map(({ id, label, Icon }) => {
        const isActive = id === activeTab;

        return (
          <a
            key={id}
            href={buildTabHref(id)}
            aria-current={isActive ? "page" : undefined}
            className={`flex h-auto min-h-11 flex-1 flex-col items-center justify-center gap-1 rounded-full px-2 pt-2 pb-1.5 text-xs font-medium transition-[scale,background-color,color] duration-150 ease-out active:scale-[0.96] motion-reduce:transition-none ${
              isActive
                ? "bg-accent-soft text-accent-soft-foreground"
                : "text-muted hover:bg-default hover:text-foreground active:bg-default active:text-foreground"
            }`}
            onClick={(event: MouseEvent<HTMLAnchorElement>) => {
              if (
                event.button !== 0 ||
                event.metaKey ||
                event.ctrlKey ||
                event.shiftKey ||
                event.altKey
              ) {
                return;
              }

              event.preventDefault();
              onTabChange(id);
            }}
          >
            <Icon aria-hidden="true" className="size-5" />
            <span className="leading-none">{label}</span>
          </a>
        );
      })}
    </nav>
  </Surface>
);

export default BottomNav;
