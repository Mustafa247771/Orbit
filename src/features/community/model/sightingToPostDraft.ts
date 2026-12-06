import type { Sighting } from "../../sightings/model/Sighting";
import type { PostDraft } from "./communityTypes";
import { CAPTION_MIN } from "./postValidation";

// A sighting may be saved with no caption or a very short one; a post needs a few words.
function postCaption({ caption, objectName }: Sighting): string {
  const typed = caption.trim();
  if (typed.length >= CAPTION_MIN) return typed;
  return typed ? `${objectName}: ${typed}` : `Spotted ${objectName}.`;
}

export function sightingToPostDraft(sighting: Sighting): PostDraft {
  const draft: PostDraft = {
    caption: postCaption(sighting),
    objectName: sighting.objectName,
    sightingId: sighting.id,
    photoUri: sighting.photoUri,
  };

  if (sighting.location) {
    draft.city = sighting.location.cityLabel;
    draft.latitude = sighting.location.latitude;
    draft.longitude = sighting.location.longitude;
  }

  const observedAt = Date.parse(sighting.observedAt);
  if (Number.isFinite(observedAt)) draft.observedAt = observedAt;

  return draft;
}
