import { Home, MapPin, Radio, Settings } from "lucide-react";
import type React from "react";

type Tab = "home" | "shows" | "venues" | "settings";

interface BottomTabNavProps {
  activeTab: Tab;
  onTabChange: (tab: Tab) => void;
}

const tabs: {
  id: Tab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: "home", label: "Home", icon: Home },
  { id: "shows", label: "Shows", icon: Radio },
  { id: "venues", label: "Venues", icon: MapPin },
  { id: "settings", label: "Settings", icon: Settings },
];

export default function BottomTabNav({
  activeTab,
  onTabChange,
}: BottomTabNavProps) {
  return (
    <nav
      className="fixed bottom-0 left-0 right-0 z-50 glass-card border-t border-border/50 pb-safe"
      aria-label="Main navigation"
    >
      <div className="flex items-stretch h-16">
        {tabs.map(({ id, label, icon: Icon }) => {
          const isActive = activeTab === id;
          return (
            <button
              type="button"
              key={id}
              onClick={() => onTabChange(id)}
              data-ocid={`nav.${id}.tab`}
              className={`
                flex-1 flex flex-col items-center justify-center gap-1 min-h-[44px]
                transition-all duration-200 btn-press
                focus:outline-none focus:ring-2 focus:ring-primary focus:ring-inset
                ${
                  isActive
                    ? "text-primary"
                    : "text-foreground hover:text-primary active:text-primary"
                }
              `}
              aria-label={label}
              aria-current={isActive ? "page" : undefined}
            >
              <Icon
                className={`w-5 h-5 flex-shrink-0 ${isActive ? "text-primary" : ""}`}
                aria-hidden="true"
              />
              <span
                className={`text-[10px] font-medium leading-none ${isActive ? "text-primary" : "text-foreground"}`}
              >
                {label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
