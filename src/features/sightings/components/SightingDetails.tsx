import { ActivityIndicator, Pressable, View } from "react-native";

import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { CategoryChips } from "@/components/ui/CategoryChips";
import { Icon } from "@/components/ui/Icon";
import { Label } from "@/components/ui/Label";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { SectionLabel } from "@/components/ui/SectionLabel";
import { SettingRow } from "@/components/ui/SettingRow";
import { TextField } from "@/components/ui/TextField";
import colors from "@/theme/colors";
import type { useNewSightingViewModel } from "../viewmodels/useNewSightingViewModel";

type SightingDetailsProps = { vm: ReturnType<typeof useNewSightingViewModel> };

/** What was seen, when, and from where. */
export function SightingDetails({ vm }: SightingDetailsProps) {
  return (
    <View className="mx-5 mt-8">
      <SectionLabel title="Details" />
      <Card>
        <View className="gap-3 border-b border-line p-4">
          <SegmentedControl
            label="Observed object"
            options={vm.objectOptions}
            value={vm.kind}
            onChange={vm.setKind}
            tone="cyan"
          />
          {vm.satelliteChips.length > 0 ? (
            <CategoryChips
              categories={vm.satelliteChips}
              value={vm.satelliteId}
              onChange={vm.chooseSatellite}
            />
          ) : null}
          {vm.nameLabel ? (
            <TextField
              label={vm.nameLabel}
              value={vm.customName}
              onChangeText={vm.setCustomName}
              maxLength={vm.nameLimit}
              autoCapitalize="words"
              error={vm.nameError}
            />
          ) : null}
        </View>
        {vm.observedEditable ? (
          <View className="border-b border-line p-4">
            <TextField
              label="Observed (YYYY-MM-DD HH:MM)"
              value={vm.observedValue}
              onChangeText={vm.setObservedValue}
              keyboardType="numbers-and-punctuation"
              error={vm.observedError}
            />
          </View>
        ) : (
          <SettingRow label={vm.observedLabel} hint="Observed" monoHint />
        )}
        <Pressable
          onPress={() => void vm.attachCurrentLocation()}
          disabled={vm.locating || vm.saving}
          accessibilityRole="button"
          accessibilityLabel="Attach current location"
          className="active:opacity-60"
        >
          <SettingRow
            label={vm.locationRow.label}
            hint={vm.locationRow.hint}
            last
          >
            {vm.locating ? (
              <ActivityIndicator color={colors.cyan} />
            ) : (
              <Icon name="location" color={colors.cyan} />
            )}
          </SettingRow>
        </Pressable>
        {vm.savedPlaces.length > 0 ? (
          <View className="border-t border-line pb-3">
            <Label className="px-4 pt-3">Or use a saved place</Label>
            <CategoryChips
              categories={vm.savedPlaces}
              value={vm.savedPlaceId}
              onChange={(id) => void vm.attachSavedPlace(id)}
            />
          </View>
        ) : null}
        {vm.hasLocation || vm.locating ? (
          <View className="border-t border-line p-2">
            <Button
              label="Remove place"
              variant="ghost"
              tone="cyan"
              disabled={vm.saving}
              onPress={vm.clearLocation}
            />
          </View>
        ) : null}
      </Card>
    </View>
  );
}
