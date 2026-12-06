import { ScrollView } from "react-native";

import { Button } from "@/components/ui/Button";
import { Footnote } from "@/components/ui/Footnote";
import { SettingRow } from "@/components/ui/SettingRow";
import { Sheet } from "@/components/ui/Sheet";
import type { PassDetails } from "../model/Pass";

type Props = {
  details: PassDetails | null;
  onClose: () => void;
  onSkyFinder: () => void;
};

export function PassDetailsSheet({ details, onClose, onSkyFinder }: Props) {
  return (
    <Sheet
      visible={details !== null}
      onClose={onClose}
      closeLabel="Close pass details"
      title={details?.title ?? ""}
    >
      {details ? (
        <ScrollView>
          {details.rows.map((row) => (
            <SettingRow key={row.label} label={row.value} hint={row.label} />
          ))}
          <Footnote>{details.reason}</Footnote>
          <Button
            label="Open Sky Finder"
            icon="location"
            onPress={onSkyFinder}
            className="mt-4"
          />
        </ScrollView>
      ) : null}
    </Sheet>
  );
}
