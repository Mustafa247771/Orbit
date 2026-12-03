import { View } from "react-native";

import { DeviceSettingsCard } from "@/components/ui/DeviceSettingsCard";
import { SectionLabel } from "@/components/ui/SectionLabel";

export function AppSection() {
  return (
    <View className="mx-5 mt-8">
      <SectionLabel title="App" />
      <DeviceSettingsCard />
    </View>
  );
}
