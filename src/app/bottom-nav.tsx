import { Book, Gear, Star } from "@gravity-ui/icons";
import { Surface, Tabs } from "@heroui/react";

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

const BottomNav = ({ activeTab, onTabChange }: BottomNavProps) => (
  <Surface className="bg-surface/70 border-border shadow-overlay bottom-nav-float fixed inset-x-3 z-20 mx-auto max-w-md rounded-full border backdrop-blur-xl backdrop-saturate-150">
    <Tabs
      className="w-full"
      selectedKey={activeTab}
      onSelectionChange={(key) => {
        if (key === "reader" || key === "highlights" || key === "settings") {
          onTabChange(key);
        }
      }}
    >
      <Tabs.ListContainer className="rounded-full bg-transparent">
        <Tabs.List aria-label="Main navigation" className="w-full">
          {TABS.map(({ id, label, Icon }) => (
            <Tabs.Tab
              key={id}
              id={id}
              className="data-[selected=true]:text-accent-soft-foreground h-auto flex-1 flex-col gap-1 px-2 pt-2 pb-1.5"
            >
              <Icon aria-hidden="true" className="size-5" />
              <span className="text-xs leading-none">{label}</span>
              <Tabs.Indicator className="bg-accent-soft shadow-none" />
            </Tabs.Tab>
          ))}
        </Tabs.List>
      </Tabs.ListContainer>
    </Tabs>
  </Surface>
);

export default BottomNav;
