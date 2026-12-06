import { ScrollView } from "react-native";

import { Button } from "@/components/ui/Button";
import { DeviceSettingsCard } from "@/components/ui/DeviceSettingsCard";
import { Sheet } from "@/components/ui/Sheet";

type QuickSettingsSheetProps = {
  visible: boolean;
  /** Profile needs an account, so guests do not get the link. */
  showProfile: boolean;
  onClose: () => void;
  onOpenProfile: () => void;
};

export function QuickSettingsSheet({
  visible,
  showProfile,
  onClose,
  onOpenProfile,
}: QuickSettingsSheetProps) {
  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      closeLabel="Close settings"
      title="Settings"
    >
      <ScrollView className="mt-4 shrink">
        <DeviceSettingsCard />
        {showProfile ? (
          <Button
            label="Open profile"
            variant="ghost"
            tone="cyan"
            onPress={onOpenProfile}
            className="mt-3"
          />
        ) : null}
      </ScrollView>
    </Sheet>
  );
}
