import { Text, View } from "react-native";

import { Button } from "@/components/ui/Button";
import { FormMessage } from "@/components/ui/FormMessage";
import { Sheet } from "@/components/ui/Sheet";
import { TextField } from "@/components/ui/TextField";

type DeleteAccountSheetProps = {
  visible: boolean;
  method: "password" | "google" | null;
  confirmText: string;
  password: string;
  confirmWord: string;
  confirmTextError?: string;
  passwordError?: string;
  busy: boolean;
  error: string | null;
  onChangeConfirmText: (value: string) => void;
  onChangePassword: (value: string) => void;
  onSubmit: () => void;
  onClose: () => void;
};

/** Danger-zone sheet: confirm by typing the word, then prove it is you. */
export function DeleteAccountSheet({
  visible,
  method,
  confirmText,
  password,
  confirmWord,
  confirmTextError,
  passwordError,
  busy,
  error,
  onChangeConfirmText,
  onChangePassword,
  onSubmit,
  onClose,
}: DeleteAccountSheetProps) {
  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      closeLabel="Close delete account"
      eyebrow="Danger zone"
      title="Delete account"
    >
      <View className="mt-4 gap-4">
        <Text className="text-sm leading-6 text-pale">
          This permanently deletes your account and what is saved on it, on every
          device: settings, saved locations, profile photo, space picture
          favourites, tracked satellites, followed observers, saved articles,
          achievements, community posts and comments. The sighting journal on this
          phone is deleted too. Uploaded image files may remain on the photo host.
          It cannot be undone.
        </Text>
        <TextField
          label={`Type ${confirmWord} to confirm`}
          value={confirmText}
          onChangeText={onChangeConfirmText}
          placeholder={confirmWord}
          autoCapitalize="characters"
          editable={!busy}
          error={confirmTextError}
        />
        {method === "password" ? (
          <TextField
            label="Password"
            value={password}
            onChangeText={onChangePassword}
            placeholder="Your current password"
            secureTextEntry
            autoComplete="current-password"
            editable={!busy}
            error={passwordError}
            onSubmitEditing={onSubmit}
          />
        ) : null}
        {method === "google" ? (
          <FormMessage tone="muted">
            Google will ask you to confirm it is you.
          </FormMessage>
        ) : null}
        <FormMessage>{error}</FormMessage>
        <Button
          label="Delete account"
          tone="danger"
          size="lg"
          onPress={onSubmit}
          loading={busy}
        />
        <Button label="Cancel" variant="ghost" onPress={onClose} disabled={busy} />
      </View>
    </Sheet>
  );
}
