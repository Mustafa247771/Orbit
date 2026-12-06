import { Pressable, ScrollView, Text, View } from "react-native";

import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { FormMessage } from "@/components/ui/FormMessage";
import { IconButton } from "@/components/ui/IconButton";
import { Label } from "@/components/ui/Label";
import { Sheet } from "@/components/ui/Sheet";
import { StateMessage } from "@/components/ui/StateMessage";
import type { NotificationView } from "../viewmodels/communityViews";

type NotificationsSheetProps = {
  visible: boolean;
  items: NotificationView[];
  loading: boolean;
  error: string | null;
  onClose: () => void;
  /** Shows the post an alert is about. */
  onOpen: (postId: string) => void;
  onMarkAllRead: () => void;
  onClear: (id: string) => void;
  onClearAll: () => void;
};

export function NotificationsSheet({
  visible,
  items,
  loading,
  error,
  onClose,
  onOpen,
  onMarkAllRead,
  onClear,
  onClearAll,
}: NotificationsSheetProps) {
  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      closeLabel="Close notifications"
      title="Notifications"
      eyebrow="Your community"
    >
      <FormMessage tone="gold" className="mt-3">
        {error}
      </FormMessage>
      {items.length ? (
        <View className="mt-3 flex-row items-center gap-2">
          <Button
            label="Mark all read"
            variant="outline"
            tone="cyan"
            disabled={items.every((item) => item.read)}
            onPress={onMarkAllRead}
          />
          <Button
            label="Clear all"
            variant="ghost"
            tone="danger"
            onPress={onClearAll}
          />
        </View>
      ) : null}
      <ScrollView
        className="mt-3 shrink"
        contentContainerClassName="gap-4 pb-3"
      >
        {loading ? <StateMessage loading message="Loading notifications…" /> : null}
        {!loading && !error && !items.length ? (
          <StateMessage
            title="No notifications yet"
            message="Stars, comments and new followers show up here."
          />
        ) : null}
        {items.map((item) => (
          <View key={item.id} className="flex-row items-center gap-3">
            <Avatar initials={item.actor.initials} size={36} />
            <Pressable
              className="flex-1 gap-1"
              disabled={!item.postId}
              accessibilityRole={item.postId ? "button" : undefined}
              accessibilityHint={item.postId ? "Opens the post" : undefined}
              onPress={() => {
                if (item.postId) onOpen(item.postId);
              }}
            >
              <Text
                className={`text-sm leading-5 ${item.read ? "text-muted" : "text-ink"}`}
              >
                {item.text}
              </Text>
              <Label>{item.ago}</Label>
            </Pressable>
            {item.read ? null : (
              <View
                accessibilityLabel="Unread"
                className="h-2.5 w-2.5 rounded-full bg-gold"
              />
            )}
            <IconButton
              bare
              icon="close"
              label={`Remove: ${item.text}`}
              onPress={() => onClear(item.id)}
            />
          </View>
        ))}
      </ScrollView>
    </Sheet>
  );
}
