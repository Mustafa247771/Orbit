import { Card } from "./Card";
import { SegmentedControl } from "./SegmentedControl";
import { SettingRow } from "./SettingRow";
import { Toggle } from "./Toggle";
import { useDeviceSettingsViewModel } from "@/viewmodels/useDeviceSettingsViewModel";
import { View } from "react-native";

/** Music, sound effects, units, haptics and motion. Shared by Profile and the globe settings sheet. */
export function DeviceSettingsCard() {
  const vm = useDeviceSettingsViewModel();
  return (
    <Card>
      <SettingRow label="Background music" hint="Loop the ambient soundtrack">
        <Toggle label="Background music" value={vm.music} onChange={vm.setMusic} />
      </SettingRow>
      <SettingRow label="Sound effects" hint="Menu and interface sounds">
        <Toggle label="Sound effects" value={vm.soundEffects} onChange={vm.setSoundEffects} />
      </SettingRow>
      <SettingRow label="Units">
        <View className="w-44">
          <SegmentedControl
            label="Units"
            options={vm.unitOptions}
            value={vm.units}
            onChange={vm.setUnits}
          />
        </View>
      </SettingRow>
      <SettingRow label="Haptics">
        <Toggle label="Haptics" value={vm.haptics} onChange={vm.setHaptics} />
      </SettingRow>
      <SettingRow label="Reduce motion" hint="Stops the orbit animations" last>
        <Toggle label="Reduce motion" value={vm.reduceMotion} onChange={vm.setReduceMotion} />
      </SettingRow>
    </Card>
  );
}
