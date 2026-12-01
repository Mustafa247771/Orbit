import { Linking } from "react-native";

import { Button } from "./Button";

type OpenSettingsButtonProps = {
  /** Renders nothing unless the system will no longer ask for the permission. */
  blocked: boolean;
  /** Spacing only, e.g. "mt-3". */
  className?: string;
};

/** Sends the user to the app's system settings after a permission was blocked. */
export function OpenSettingsButton({ blocked, className = "" }: OpenSettingsButtonProps) {
  if (!blocked) return null;

  return (
    <Button
      label="Open settings"
      variant="outline"
      onPress={() => void Linking.openSettings()}
      className={className}
    />
  );
}
