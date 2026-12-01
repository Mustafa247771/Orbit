import { View } from "react-native";

import { Card } from "@/components/ui/Card";
import { SectionLabel } from "@/components/ui/SectionLabel";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { SettingRow } from "@/components/ui/SettingRow";
import { Toggle } from "@/components/ui/Toggle";
import {
  updateDevicePreferences,
  useDevicePreferences,
} from "@/core/preferences";

const UNITS = [
  { value: "metric", label: "Metric" },
  { value: "imperial", label: "Imperial" },
] as const;

/** Music, sound effects, units, haptics and motion. */
export function AppSection() {
  const device = useDevicePreferences();
  return (
    <View className="mx-5 mt-8">
      <SectionLabel title="App" />
      <Card>
        <SettingRow label="Background music" hint="Loop the ambient soundtrack">
          <Toggle
            label="Background music"
            value={device.music}
            onChange={(music) => updateDevicePreferences({ music })}
          />
        </SettingRow>
        <SettingRow label="Sound effects" hint="Menu and interface sounds">
          <Toggle
            label="Sound effects"
            value={device.soundEffects}
            onChange={(soundEffects) => updateDevicePreferences({ soundEffects })}
          />
        </SettingRow>
        <SettingRow label="Units">
          <View className="w-44">
            <SegmentedControl
              label="Units"
              options={UNITS}
              value={device.units}
              onChange={(units) => updateDevicePreferences({ units })}
            />
          </View>
        </SettingRow>
        <SettingRow label="Haptics">
          <Toggle
            label="Haptics"
            value={device.haptics}
            onChange={(haptics) => updateDevicePreferences({ haptics })}
          />
        </SettingRow>
        <SettingRow
          label="Reduce motion"
          hint="Stops the orbit animations"
          last
        >
          <Toggle
            label="Reduce motion"
            value={device.reduceMotion}
            onChange={(reduceMotion) => updateDevicePreferences({ reduceMotion })}
          />
        </SettingRow>
      </Card>
    </View>
  );
}
