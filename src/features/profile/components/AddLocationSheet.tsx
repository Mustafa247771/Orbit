import { Pressable, ScrollView, Text, View } from "react-native";

import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { FormMessage } from "@/components/ui/FormMessage";
import { Label } from "@/components/ui/Label";
import { OpenSettingsButton } from "@/components/ui/OpenSettingsButton";
import { Sheet } from "@/components/ui/Sheet";
import { TextField } from "@/components/ui/TextField";
import type { LocationsBusy } from "../viewmodels/useLocationsViewModel";

type PlaceChoice = {
  key: string;
  name: string;
  coordinates: string;
  selected: boolean;
};

type AddLocationSheetProps = {
  visible: boolean;
  busy: LocationsBusy;
  query: string;
  queryMax: number;
  queryError: string | null;
  results: readonly PlaceChoice[];
  searched: boolean;
  pickedPlace: { name: string; coordinates: string } | null;
  name: string;
  nameMax: number;
  nameHint: string;
  nameError: string | null;
  error: string | null;
  errorBlocked: boolean;
  onClose: () => void;
  onUseCurrentLocation: () => void;
  onChangeQuery: (value: string) => void;
  onSearch: () => void;
  onPickPlace: (key: string) => void;
  onChangeName: (value: string) => void;
  onSave: () => void;
};

export function AddLocationSheet({
  visible,
  busy,
  query,
  queryMax,
  queryError,
  results,
  searched,
  pickedPlace,
  name,
  nameMax,
  nameHint,
  nameError,
  error,
  errorBlocked,
  onClose,
  onUseCurrentLocation,
  onChangeQuery,
  onSearch,
  onPickPlace,
  onChangeName,
  onSave,
}: AddLocationSheetProps) {
  const inactive = busy !== null;

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      closeLabel="Close add location"
      eyebrow="Observatory"
      title="Save an observing location"
    >
      <ScrollView
        className="mt-4 shrink"
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      >
        <View className="gap-4 pb-4">
          <Button
            label="Use my current location"
            onPress={onUseCurrentLocation}
            loading={busy === "locating"}
            disabled={inactive}
            variant="outline"
            tone="cyan"
            size="lg"
          />
          <TextField
            label="Search for a city or address"
            placeholder="City or address"
            value={query}
            maxLength={queryMax}
            onChangeText={onChangeQuery}
            error={queryError ?? undefined}
            editable={!inactive}
            autoCapitalize="words"
            returnKeyType="search"
            onSubmitEditing={onSearch}
          />
          <Button
            label="Search"
            onPress={onSearch}
            loading={busy === "searching"}
            disabled={inactive}
            variant="outline"
          />
          {searched && results.length === 0 ? (
            <FormMessage tone="muted">
              No places found. Try a nearby city or a more complete address.
            </FormMessage>
          ) : null}
          {results.length > 0 ? (
            <View className="gap-2">
              <Label>Choose a place</Label>
              {results.map((place) => (
                <PlaceRow
                  key={place.key}
                  place={place}
                  disabled={inactive}
                  onPress={() => onPickPlace(place.key)}
                />
              ))}
            </View>
          ) : null}
          {pickedPlace ? (
            <Card className="gap-4 p-4">
              <View className="gap-1">
                <Label tone="cyan">Selected place</Label>
                <Text className="text-sm leading-6 text-pale">
                  {pickedPlace.name}
                </Text>
                <Label>{pickedPlace.coordinates}</Label>
              </View>
              <TextField
                label="Location name"
                value={name}
                maxLength={nameMax}
                onChangeText={onChangeName}
                error={nameError ?? undefined}
                editable={!inactive}
                autoCapitalize="words"
                returnKeyType="done"
                onSubmitEditing={onSave}
              />
              <FormMessage tone="muted" size="xs">
                {nameHint}
              </FormMessage>
            </Card>
          ) : null}
          <FormMessage>{error}</FormMessage>
          <OpenSettingsButton blocked={errorBlocked} />
          <Button
            label="Save location"
            onPress={onSave}
            loading={busy === "saving"}
            disabled={inactive || !pickedPlace}
            size="lg"
          />
        </View>
      </ScrollView>
    </Sheet>
  );
}

function PlaceRow({
  place,
  disabled,
  onPress,
}: {
  place: PlaceChoice;
  disabled: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={`Choose ${place.name}`}
      accessibilityState={{ disabled, selected: place.selected }}
      className={`min-h-14 gap-1 rounded-2xl border p-4 active:opacity-60 ${place.selected ? "border-cyan bg-cyan/10" : "border-line bg-space/80"}`}
    >
      <Text className="text-sm font-semibold text-ink">{place.name}</Text>
      <Label>{place.coordinates}</Label>
    </Pressable>
  );
}
