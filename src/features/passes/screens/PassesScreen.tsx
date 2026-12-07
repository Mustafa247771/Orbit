import { View } from "react-native";
import { router } from "expo-router";

import { Button } from "@/components/ui/Button";
import { CategoryChips } from "@/components/ui/CategoryChips";
import { Footnote } from "@/components/ui/Footnote";
import { Label } from "@/components/ui/Label";
import { OpenSettingsButton } from "@/components/ui/OpenSettingsButton";
import { StateMessage } from "@/components/ui/StateMessage";
import { ScreenHeader } from "@/components/ui/ScreenHeader";
import { SectionLabel } from "@/components/ui/SectionLabel";
import { StarryScreen } from "@/components/ui/StarryScreen";
import { NextPassCard } from "../components/NextPassCard";
import { PassReminder } from "../components/PassReminder";
import { PassRow } from "../components/PassRow";
import { usePassesViewModel } from "../viewmodels/usePassesViewModel";
import { PassDetailsSheet } from "../components/PassDetailsSheet";

export default function PassesScreen() {
  const vm = usePassesViewModel();

  return (
    <StarryScreen
      refresh={{ refreshing: vm.loading, onRefresh: vm.refresh }}
      header={
        <ScreenHeader
          tone="cyan"
          eyebrow={`${vm.satelliteName} · NORAD ${vm.noradId}`}
          title={"Your sky,\ntonight."}
        >
          <Button
            label={vm.location?.label ?? "Find my location"}
            icon="location"
            variant="outline"
            tone="cyan"
            onPress={vm.nextLocation}
          />
        </ScreenHeader>
      }
    >
      {vm.satellites.length > 1 ? (
        <CategoryChips
          categories={vm.satellites}
          value={vm.selectedSatellite}
          onChange={vm.selectSatellite}
        />
      ) : (
        <Label className="mx-5 mt-3">
          Track satellites on the globe to see their passes here.
        </Label>
      )}

      {vm.locationMessage ? (
        <Label tone="gold" className="mx-5 mt-3">
          {vm.locationMessage}
        </Label>
      ) : null}
      <OpenSettingsButton blocked={vm.locationBlocked} className="mx-5 mt-3" />
      {vm.warning ? (
        <Label tone="gold" className="mx-5 mt-3">
          {vm.warning}
        </Label>
      ) : null}
      {!vm.location && !vm.locating ? (
        <StateMessage
          title="Choose a location"
          message="Allow GPS or add a location in Profile."
          onRetry={vm.retryLocation}
        />
      ) : null}
      {vm.error ? (
        <StateMessage
          title="Pass data"
          message={vm.error}
          onRetry={vm.refresh}
        />
      ) : null}
      {vm.stale ? (
        <Label tone="gold" className="mx-5 mt-3">
          Using saved orbital data
        </Label>
      ) : null}
      {vm.loading || (vm.locating && !vm.location) ? (
        <StateMessage
          loading
          message="Calculating passes over your location…"
        />
      ) : vm.nextPass && vm.next ? (
        <NextPassCard
          pass={vm.nextPass}
          name={vm.satelliteName}
          secondsLeft={vm.secondsLeft}
          onPress={() => vm.next && vm.openPass(vm.next)}
        />
      ) : vm.location && !vm.error ? (
        <StateMessage
          title="No upcoming passes"
          message="No passes meet your elevation settings over the next seven days."
        />
      ) : null}
      <PassReminder
        enabled={vm.reminder}
        leadTime={vm.leadTime}
        subject={vm.reminderSubject}
        onToggle={vm.setReminder}
        onLeadTimeChange={vm.setLeadTime}
      />
      {vm.reminderError ? (
        <Label tone="danger" className="mx-5 mt-3">
          {vm.reminderError}
        </Label>
      ) : null}
      <OpenSettingsButton blocked={vm.reminderBlocked} className="mx-5 mt-3" />
      <Footnote>
        {`Reminders are available for optically visible ${vm.reminderSubject} passes.`}
      </Footnote>

      <View className="mx-5 mt-8">
        <SectionLabel
          title="Next 7 days"
          action={{
            label: vm.visibleOnly ? "Show all" : "Visible only",
            onPress: () => vm.setVisibleOnly(!vm.visibleOnly),
          }}
        />
        {vm.upcoming.map((pass, index) => (
          <PassRow
            key={pass.id}
            pass={pass}
            last={index === vm.upcoming.length - 1}
            onPress={() => vm.openPass(pass.prediction)}
          />
        ))}
        {vm.location &&
        !vm.loading &&
        vm.upcoming.length === 0 &&
        vm.visibleOnly ? (
          <Label className="mt-4">
            No optically visible passes meet the current weather and darkness
            checks.
          </Label>
        ) : null}
      </View>

      <PassDetailsSheet
        details={vm.selectedDetails}
        onClose={vm.closePass}
        onSkyFinder={() => {
          vm.closePass();
          router.push(`/sky-finder/${vm.noradId}`);
        }}
      />
      <Footnote>
        Passes are optical predictions. Clear skies improve visibility but do
        not guarantee a sighting.
      </Footnote>
    </StarryScreen>
  );
}
