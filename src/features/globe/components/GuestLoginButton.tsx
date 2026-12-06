import { SafeAreaView } from "react-native-safe-area-context";

import { Button } from "@/components/ui/Button";

/** What a guest gets at the bottom of the globe in place of the menu button. */
export function GuestLoginButton({ onPress }: { onPress: () => void }) {
  return (
    <SafeAreaView
      edges={["bottom"]}
      pointerEvents="box-none"
      className="absolute inset-x-0 bottom-0 items-center"
    >
      <Button
        label="Log in"
        icon="lock"
        variant="outline"
        tone="cyan"
        onPress={onPress}
        className="mb-4"
      />
    </SafeAreaView>
  );
}
