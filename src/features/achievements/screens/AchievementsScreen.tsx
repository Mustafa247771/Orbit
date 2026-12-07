import { Label } from "@/components/ui/Label";
import { ScreenHeader } from "@/components/ui/ScreenHeader";
import { StarryScreen } from "@/components/ui/StarryScreen";
import { StateMessage } from "@/components/ui/StateMessage";
import { BadgeSheet } from "../components/BadgeSheet";
import { ConstellationMap } from "../components/ConstellationMap";
import { ProgressList } from "../components/ProgressList";
import { RankCard } from "../components/RankCard";
import { useAchievementsViewModel } from "../viewmodels/useAchievementsViewModel";

export default function AchievementsScreen() {
  const vm = useAchievementsViewModel();

  return (
    <StarryScreen
      header={
        <ScreenHeader
          tone="gold"
          eyebrow="Your constellation"
          title={"Light up\nyour sky"}
          action={{
            icon: "share",
            label: "Share progress",
            onPress: vm.shareProgress,
          }}
        />
      }
    >
      {vm.loading ? (
        <StateMessage loading message="Counting your stars…" />
      ) : vm.error ? (
        <StateMessage
          title="Achievements unavailable"
          message={vm.error}
          onRetry={vm.retry}
        />
      ) : (
        <>
          {vm.warning ? (
            <Label tone="gold" className="mx-5 mt-3">
              {vm.warning}
            </Label>
          ) : null}
          <RankCard rank={vm.rank} progress={vm.rankProgress} stats={vm.stats} />
          <ConstellationMap
            badges={vm.badges}
            earnedCount={vm.earnedCount}
            onSelect={vm.openBadge}
          />
          <ProgressList badges={vm.almostThere} onSelect={vm.openBadge} />
        </>
      )}

      <BadgeSheet
        badge={vm.selected}
        onClose={vm.closeBadge}
        onShare={vm.shareBadge}
      />
    </StarryScreen>
  );
}
