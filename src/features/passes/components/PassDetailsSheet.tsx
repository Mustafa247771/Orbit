import { ScrollView } from "react-native";

import { Button } from "@/components/ui/Button";
import { Footnote } from "@/components/ui/Footnote";
import { SettingRow } from "@/components/ui/SettingRow";
import { Sheet } from "@/components/ui/Sheet";
import type { PredictedPass } from "../model/PassPredictionService";
import { passDetailRows } from "../model/passViews";

type Props = {
  pass: PredictedPass | null;
  onClose: () => void;
  onSkyFinder: () => void;
};

export function PassDetailsSheet({ pass, onClose, onSkyFinder }: Props) {
  return (
    <Sheet
      visible={pass !== null}
      onClose={onClose}
      closeLabel="Close pass details"
      title="Predicted pass"
    >
      {pass ? (
        <ScrollView>
          {passDetailRows(pass).map((row) => (
            <SettingRow key={row.label} label={row.value} hint={row.label} />
          ))}
          <Footnote>{pass.reason}</Footnote>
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
