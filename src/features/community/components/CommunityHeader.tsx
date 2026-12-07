import { ScreenHeader, type HeaderPart } from "@/components/ui/ScreenHeader";
import { CommunityEmblem } from "./CommunityEmblem";

type CommunityHeaderProps = {
  part?: HeaderPart;
  subtitle: string;
  signedIn: boolean;
  unreadCount: number;
  onSearch: () => void;
  onOpenNotifications: () => void;
};

/** Title, observer search, and for an account the notifications bell with its unread count. */
export function CommunityHeader({
  part,
  subtitle,
  signedIn,
  unreadCount,
  onSearch,
  onOpenNotifications,
}: CommunityHeaderProps) {
  return (
    <ScreenHeader
      part={part}
      tone="violet"
      eyebrow="The shared sky"
      title="Community."
      subtitle={subtitle}
      trailing={<CommunityEmblem />}
      action={{ icon: "search", label: "Search observers", onPress: onSearch }}
      secondaryAction={
        signedIn
          ? {
              icon: "bell",
              label: unreadCount
                ? `Notifications, ${unreadCount} unread`
                : "Notifications",
              badge: unreadCount,
              onPress: onOpenNotifications,
            }
          : undefined
      }
    />
  );
}
