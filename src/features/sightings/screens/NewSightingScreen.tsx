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

export default function NewSightingScreen() {
  const vm = useNewSightingViewModel();

  async function save() {
    const saved = await vm.save();
    if (!saved) return;
    Alert.alert(
      "Sighting saved",
      saved.visibility === "community"
        ? "Saved on this device. Open Community to share it with your account."
        : "Saved safely in your private observation journal.",
      saved.visibility === "community"
        ? [
            { text: "Stay here", style: "cancel" },
            {
              text: "View community",
              onPress: () => router.push("/community"),
            },
          ]
        : [{ text: "OK" }],
    );
  }

  return (
    <StarryScreen>
      <ScreenHeader
        eyebrow="Observation journal"
        title={"Keep the\nmoment."}
        subtitle="A streak of light, a precise time and your own view of the sky."
      >
        <Tag dot label={vm.saving ? "Saving" : "Draft"} tone="gold" />
      </ScreenHeader>

      <PhotoPicker
        photoUri={vm.photoUri}
        takingPhoto={vm.takingPhoto}
        choosingPhoto={vm.choosingPhoto}
        disabled={vm.busy}
        onTakePhoto={vm.takePhoto}
        onChoosePhoto={vm.choosePhoto}
      />
      <CaptionField
        value={vm.caption}
        onChange={vm.setCaption}
        error={vm.captionError}
      />
      <SightingDetails
        objectId={vm.object.value}
        observedLabel={vm.observedLabel}
        location={vm.location}
        locating={vm.locating}
        disabled={vm.busy}
        onUseLocation={vm.useCurrentLocation}
        onChooseObject={vm.setObject}
      />
      <VisibilityPicker value={vm.visibility} onChange={vm.setVisibility} />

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
        label={vm.saving ? "Saving…" : "Save sighting"}
        icon="check"
        size="lg"
        loading={vm.saving}
        disabled={vm.busy}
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
