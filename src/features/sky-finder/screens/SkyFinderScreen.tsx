import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { CategoryChips } from "@/components/ui/CategoryChips";
import { Footnote } from "@/components/ui/Footnote";
import { OpenSettingsButton } from "@/components/ui/OpenSettingsButton";
import { ScreenHeader } from "@/components/ui/ScreenHeader";
import { SettingRow } from "@/components/ui/SettingRow";
import { StarryScreen } from "@/components/ui/StarryScreen";
import { StatRow } from "@/components/ui/StatRow";
import { Toggle } from "@/components/ui/Toggle";
import { CameraFinder } from "../components/CameraFinder";
import { SkyCompass } from "../components/SkyCompass";
import { TargetBearings } from "../components/TargetBearings";
import { useSkyFinderViewModel } from "../viewmodels/useSkyFinderViewModel";

export default function SkyFinderScreen() {
  const vm = useSkyFinderViewModel();

  return (
    <StarryScreen
      header={
        <ScreenHeader
          tone="cyan"
          eyebrow={vm.eyebrow}
          title={"Find your\nmoving star."}
          subtitle="Point the BACK of your phone at the sky and follow the guide to your satellite."
        />
      }
    >
      <CategoryChips
        categories={vm.satellites}
        value={vm.selectedSatellite}
        onChange={vm.selectSatellite}
      />

      <SkyCompass
        targetName={vm.targetName}
        pointerAngle={vm.pointerAngle}
        aligned={vm.aligned}
        guidance={vm.guidance}
        targetElevation={vm.target.elevation}
      />

      <Button
        label="Open camera"
        icon="camera"
        tone="cyan"
        onPress={vm.camera.openCamera}
        className="mx-5 mt-5"
      />

      <Card className="mx-5 mt-6 px-2">
        <StatRow
          stats={[
            { label: "Your heading", value: vm.heading },
            { label: "Phone elevation", value: vm.elevation },
          ]}
        />
      </Card>

      <TargetBearings
        target={vm.target}
        statusLabel={vm.statusLabel}
        sensorsLive={vm.sensorsLive}
      />

      <Card className="mx-5 mt-4">
        <SettingRow
          label="Alignment vibration"
          hint="Progressive pulses as you approach the target"
          last
        >
          <Toggle
            label="Alignment vibration"
            value={vm.vibration}
            onChange={vm.setVibration}
          />
        </SettingRow>
      </Card>

      <Footnote>
        {vm.dataState}
        {"\n"}
        Keep awareness of your surroundings. Guidance is approximate and
        refreshes as your phone moves.
      </Footnote>
      <OpenSettingsButton blocked={vm.locationBlocked} className="mx-5 mt-2" />

      <CameraFinder
        camera={vm.camera}
        targetName={vm.targetName}
        guidance={vm.guidance}
      />
    </StarryScreen>
  );
}
