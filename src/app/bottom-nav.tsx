import { Book, Gear, Magnifier, Star } from "@gravity-ui/icons";
import { Button, Surface } from "@heroui/react";

import { cn } from "../shared/lib/cn";

/**
 * The bottom navigation tab.
 */
export type TabId = "reader" | "search" | "highlights" | "settings";

interface BottomNavProps {
  activeTab: TabId;
  onTabChange: (tab: TabId) => void;
}

const TABS: Array<{ id: TabId; label: string; Icon: typeof Book }> = [
  { Icon: Book, id: "reader", label: "Reading" },
  { Icon: Magnifier, id: "search", label: "Search" },
  { Icon: Star, id: "highlights", label: "Highlights" },
  { Icon: Gear, id: "settings", label: "Settings" },
];

const BottomNav = ({ activeTab, onTabChange }: BottomNavProps) => (
  <Surface className="pb-nav-safe page-shell border-separator fixed inset-x-0 bottom-0 z-20 mx-auto border-t">
    <nav
      aria-label="Main navigation"
      className="flex items-center justify-around"
    >
      {TABS.map(({ id, label, Icon }) => {
        const isActive = id === activeTab;

        return (
          <Button
            key={id}
            variant={isActive ? "secondary" : "ghost"}
            size="lg"
            aria-current={isActive ? "page" : undefined}
            className="flex-col gap-1 px-3"
            onPress={() => onTabChange(id)}
          >
            <Icon
              aria-hidden="true"
              className={cn(!isActive && "text-muted")}
            />
            <span
              className={cn(
                "text-xs leading-none",
                isActive ? "font-semibold" : "text-muted"
              )}
            >
              {label}
            </span>
          </Button>
        );
      })}
    </nav>
  </Surface>
);

export default BottomNav;
