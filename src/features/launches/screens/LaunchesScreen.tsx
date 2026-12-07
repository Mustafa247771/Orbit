import { router, useLocalSearchParams } from "expo-router";
import { useCallback } from "react";
import { View } from "react-native";

import { Footnote } from "@/components/ui/Footnote";
import { FormMessage } from "@/components/ui/FormMessage";
import { OpenSettingsButton } from "@/components/ui/OpenSettingsButton";
import { ScreenHeader } from "@/components/ui/ScreenHeader";
import { SectionLabel } from "@/components/ui/SectionLabel";
import { StarryScreen } from "@/components/ui/StarryScreen";
import { StateMessage } from "@/components/ui/StateMessage";
import { Tag } from "@/components/ui/Tag";
import { FeaturedLaunch } from "../components/FeaturedLaunch";
import { LaunchDetailsModal } from "../components/LaunchDetailsModal";
import { LaunchRow } from "../components/LaunchRow";
import { useLaunchesViewModel } from "../viewmodels/useLaunchesViewModel";

export default function LaunchesScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const clearLink = useCallback(() => router.setParams({ id: undefined }), []);
  const vm = useLaunchesViewModel(id, clearLink);

  return (
    <StarryScreen
      refresh={{ refreshing: vm.refreshing, onRefresh: vm.refresh }}
      header={
        <ScreenHeader
          tone="cyan"
          eyebrow="Mission control"
          title={"The next\nignition."}
          action={{
            icon: "refresh",
            label: "Refresh launches",
            onPress: vm.refresh,
          }}
        >
          {vm.sourceTag ? (
            <Tag dot label={vm.sourceTag.label} tone={vm.sourceTag.tone} />
          ) : null}
        </ScreenHeader>
      }
    >
      <FormMessage tone="gold" className="mx-5 mt-3 text-center">
        {vm.linkNotice}
      </FormMessage>

      {vm.loading ? (
        <StateMessage loading message="Contacting launch control…" />
      ) : vm.featured ? (
        <FeaturedLaunch
          launch={vm.featured}
          onPress={() => vm.select(vm.featured?.id ?? null)}
        />
      ) : vm.emptyState ? (
        <StateMessage
          title={vm.emptyState.title}
          message={vm.emptyState.message}
          onRetry={vm.refresh}
        />
      ) : null}

      <FormMessage tone="gold" className="mx-5 mt-3 text-center">
        {vm.notice}
      </FormMessage>
      <FormMessage tone="muted" className="mx-5 mt-3 text-center">
        {vm.reminderNotice}
      </FormMessage>
      <OpenSettingsButton blocked={vm.reminderBlocked} className="mx-5 mt-2" />

      {vm.upcoming.length > 0 && (
        <View className="mx-5 mt-8">
          <SectionLabel title={vm.upcomingTitle} />
          {vm.upcoming.map((launch, index) => (
            <LaunchRow
              key={launch.id}
              launch={launch}
              last={index === vm.upcoming.length - 1}
              onPress={() => vm.select(launch.id)}
            />
          ))}
        </View>
      )}

      <Footnote>
        Launch data from The Space Devs · times in your local timezone
      </Footnote>
      <LaunchDetailsModal
        launch={vm.selected}
        onClose={() => vm.select(null)}
        onCalendar={() => void vm.addToCalendar()}
        adding={vm.addingCalendar}
        error={vm.calendarError}
        errorBlocked={vm.calendarBlocked}
      />
    </StarryScreen>
  );
}
