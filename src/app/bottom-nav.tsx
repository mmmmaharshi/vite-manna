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
  <Surface className="pb-nav-safe border-separator fixed inset-x-0 bottom-0 z-20 border-t">
    <nav
      aria-label="Main navigation"
      className="page-shell mx-auto flex items-stretch"
    >
      {TABS.map(({ id, label, Icon }) => {
        const isActive = id === activeTab;

        return (
          <Button
            key={id}
            variant="ghost"
            aria-current={isActive ? "page" : undefined}
            className={cn(
              "h-auto flex-1 flex-col gap-1 rounded-none px-2 pt-2 pb-1.5",
              isActive ? "text-accent" : "text-muted"
            )}
            onPress={() => onTabChange(id)}
          >
            <Icon aria-hidden="true" />
            <span
              className={cn(
                "text-xs leading-none",
                isActive && "font-semibold"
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
