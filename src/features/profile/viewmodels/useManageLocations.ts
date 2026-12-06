import { useEffect, useRef, useState } from "react";

import {
  PROFILE_NOT_READY,
  PROFILE_SAVE_FAILED,
  type SavedLocation,
} from "../model/Profile";
import { PLACE_NAME_MAX, validateLocationInput } from "../model/profileValidation";
import {
  removeLocation,
  renameLocation,
  setDefaultLocation,
} from "../model/savedLocations";
import { useAccountProfile } from "./ProfileProvider";
import { placeViews } from "./profileViews";

export function useManageLocations() {
  const account = useAccountProfile();
  const active = useRef(false);
  const request = useRef(0);
  const [visible, setVisible] = useState(false);
  const [saving, setSaving] = useState(false);
  const [renameNames, setRenameNames] = useState<Record<string, string>>({});
  const [renameErrors, setRenameErrors] = useState<Record<string, string | null>>(
    {},
  );
  const [error, setError] = useState<string | null>(null);
  const locations = account.profile?.locations ?? [];

  useEffect(
    () => () => {
      request.current += 1;
    },
    [],
  );

  function open() {
    if (active.current) return;
    request.current += 1;
    setRenameNames({});
    setRenameErrors({});
    setError(null);
    setVisible(true);
  }

  function close() {
    if (active.current) return;
    request.current += 1;
    setVisible(false);
  }

  async function persist(next: SavedLocation[]) {
    if (active.current) return false;
    if (!account.profile) {
      setError(PROFILE_NOT_READY);
      return false;
    }
    const token = ++request.current;
    active.current = true;
    setSaving(true);
    setError(null);
    const saved = await account.setLocations(next);
    if (request.current !== token) return false;
    active.current = false;
    setSaving(false);
    // The sheet covers the page, so the failure has to show inside it.
    if (!saved) setError(PROFILE_SAVE_FAILED);
    return saved;
  }

  function setRenameName(id: string, value: string) {
    setRenameNames((previous) => ({ ...previous, [id]: value }));
    setRenameErrors((previous) => ({ ...previous, [id]: null }));
    setError(null);
  }

  async function rename(id: string) {
    if (active.current) return;
    const place = locations.find((item) => item.id === id);
    if (!place) return;
    const name = renameNames[id] ?? place.name;
    const errors = validateLocationInput({ ...place, name }, locations, id);
    setRenameErrors((previous) => ({ ...previous, [id]: errors.name ?? null }));
    if (Object.keys(errors).length) return;
    if (await persist(renameLocation(locations, id, name))) {
      setRenameNames((previous) => ({ ...previous, [id]: name.trim() }));
    }
  }

  async function setDefault(id: string) {
    if (active.current || !locations.some((place) => place.id === id)) return false;
    return persist(setDefaultLocation(locations, id));
  }

  // What the screen asks before deleting. `confirm` does nothing once the sheet
  // has been closed or another change was started.
  function askDelete(id: string) {
    if (active.current) return null;
    const place = locations.find((item) => item.id === id);
    if (!place) return null;
    const token = ++request.current;
    return {
      title: "Delete observing location?",
      message: `Remove ${place.name}?${place.isDefault ? " Another saved location will become the default if one remains." : ""}`,
      confirm: async () => {
        if (request.current !== token) return;
        if (!(await persist(removeLocation(locations, id)))) return;
        setRenameNames((previous) => {
          const next = { ...previous };
          delete next[id];
          return next;
        });
        setRenameErrors((previous) => {
          const next = { ...previous };
          delete next[id];
          return next;
        });
      },
    };
  }

  return {
    open,
    askDelete,
    // Everything ManageLocationsSheet needs but its delete button, in its own prop names.
    sheet: {
      visible,
      places: placeViews(locations).map((place) => ({
        ...place,
        draftName: renameNames[place.id] ?? place.name,
        error: renameErrors[place.id] ?? null,
      })),
      nameMax: PLACE_NAME_MAX,
      saving,
      error,
      onClose: close,
      onChangeName: setRenameName,
      onRename: rename,
      onSetDefault: setDefault,
    },
  };
}
