import { router } from "expo-router";
import { Alert } from "react-native";

import { Button } from "@/components/ui/Button";
import { Footnote } from "@/components/ui/Footnote";
import { Label } from "@/components/ui/Label";
import { OpenSettingsButton } from "@/components/ui/OpenSettingsButton";
import { ScreenHeader } from "@/components/ui/ScreenHeader";
import { StarryScreen } from "@/components/ui/StarryScreen";
import { Tag } from "@/components/ui/Tag";
import { CaptionField } from "../components/CaptionField";
import { PhotoPicker } from "../components/PhotoPicker";
import { SightingDetails } from "../components/SightingDetails";
import { VisibilityPicker } from "../components/VisibilityPicker";
import { useNewSightingViewModel } from "../viewmodels/useNewSightingViewModel";

const openJournal = () => router.push("/sightings");

export default function NewSightingScreen() {
  const vm = useNewSightingViewModel();

  async function save() {
    const alert = await vm.save();
    if (!alert) return;
    Alert.alert(
      alert.title,
      alert.message,
      alert.buttons.map(({ label, target }) =>
        target === "stay"
          ? { text: label, style: "cancel" as const }
          : {
              text: label,
              onPress: () =>
                target === "community" ? router.push("/community") : openJournal(),
            },
      ),
    );
  }

  return (
    <StarryScreen
      header={
        <ScreenHeader
          eyebrow="Observation journal"
          title={"Keep the\nmoment."}
          subtitle="A streak of light, a precise time and your own view of the sky."
        >
          <Tag dot label={vm.statusLabel} tone="gold" />
        </ScreenHeader>
      }
    >
      <Button
        label="Open my journal"
        variant="ghost"
        tone="cyan"
        onPress={openJournal}
        className="mx-5 mt-3"
      />

      <PhotoPicker
        photoUri={vm.photoUri}
        takingPhoto={vm.takingPhoto}
        choosingPhoto={vm.choosingPhoto}
        disabled={vm.busy}
        onTakePhoto={vm.takePhoto}
        onChoosePhoto={vm.choosePhoto}
      />
      {vm.photoNotice ? (
        <Label tone="gold" className="mx-5 mt-3 text-center">
          {vm.photoNotice}
        </Label>
      ) : null}
      <CaptionField
        value={vm.caption}
        counter={vm.captionCounter}
        maxLength={vm.captionLimit}
        onChange={vm.setCaption}
        error={vm.captionError}
      />
      <SightingDetails vm={vm} />
      <VisibilityPicker
        value={vm.visibility}
        options={vm.visibilityOptions}
        hint={vm.visibilityHint}
        onChange={vm.setVisibility}
      />

      {vm.error ? (
        <Label
          tone="danger"
          accessibilityRole="alert"
          className="mx-5 mt-5 text-center"
        >
          {vm.error}
        </Label>
      ) : null}
      <OpenSettingsButton blocked={vm.errorBlocked} className="mx-5 mt-3" />

      <Button
        label={vm.saveLabel}
        icon="check"
        size="lg"
        loading={vm.saving}
        disabled={vm.saveDisabled}
        onPress={save}
        className="mx-5 mt-6"
      />

      <Footnote>
        Photos and sightings are saved offline on this device. Community posts
        are shared when you open Community while signed in to the account that
        saved them.
      </Footnote>
    </StarryScreen>
  );
}
