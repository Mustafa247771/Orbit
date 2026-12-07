import { useRef } from "react";
import type Animated from "react-native-reanimated";

import { Footnote } from "@/components/ui/Footnote";
import { FormMessage } from "@/components/ui/FormMessage";
import { ScreenHeader } from "@/components/ui/ScreenHeader";
import { StarryScreen } from "@/components/ui/StarryScreen";
import { StateMessage } from "@/components/ui/StateMessage";
import { ApodDatePickerSheet } from "../components/ApodDatePickerSheet";
import { ApodDetails } from "../components/ApodDetails";
import { ApodSavedSheet } from "../components/ApodSavedSheet";
import { ApodViewer } from "../components/ApodViewer";
import { ObservatoryHero } from "../components/ObservatoryHero";
import { WeekStrip } from "../components/WeekStrip";
import { useApodViewModel } from "../viewmodels/useApodViewModel";

export default function ApodScreen() {
  const vm = useApodViewModel();
  const scrollRef = useRef<Animated.ScrollView>(null);
  const { story } = vm.details;

  const showDay = (date: string) => {
    vm.details.onSelectDay(date);
    scrollRef.current?.scrollTo({ y: 0, animated: true });
  };

  return (
    <>
      <StarryScreen
        scrollRef={scrollRef}
        refresh={vm.refresh}
        header={
          <ScreenHeader
            tone="cyan"
            eyebrow="Astronomy picture of the day"
            title="APOD"
            action={{ icon: "bookmark", label: "Saved pictures", onPress: vm.openSaved }}
          />
        }
      >
        <WeekStrip {...vm.strip} />
        <FormMessage className="mx-5 mt-3">{vm.notices.date}</FormMessage>

        {vm.hero.picture || vm.status.loading ? (
          <>
            <FormMessage tone="gold" className="mx-5 mt-3">
              {vm.notices.fallback}
            </FormMessage>
            <FormMessage tone="gold" className="mx-5 mt-3">
              {vm.notices.cached}
            </FormMessage>
            <ObservatoryHero {...vm.hero} />
            <FormMessage className="mx-5 mt-3">{vm.notices.action}</FormMessage>
            <FormMessage className="mx-5 mt-3">{vm.notices.favorites}</FormMessage>
            <FormMessage tone="gold" className="mx-5 mt-3">
              {vm.notices.favoritesSoft}
            </FormMessage>
            {story ? (
              <ApodDetails {...vm.details} story={story} onSelectDay={showDay} />
            ) : null}
          </>
        ) : (
          <StateMessage
            title="Couldn't load the picture"
            message={vm.status.error}
            onRetry={vm.status.retry}
          />
        )}

        <Footnote>{vm.footnote}</Footnote>
      </StarryScreen>

      <ApodViewer {...vm.viewer} />
      <ApodDatePickerSheet {...vm.picker} />
      <ApodSavedSheet {...vm.saved} />
    </>
  );
}
