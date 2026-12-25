/** Photos behind picture cards: the index travels with every backup, the image data stays under its own key per photo. */
import { PICTURE_DATA, isStored, load, remove, save } from './kv';

export interface Picture {
  id: string;
  title: string;
  w: number;
  h: number;
  /** Covered parts, as shares of the width and height (0 to 1). */
  boxes: { x: number; y: number; w: number; h: number; name: string }[];
  topic?: string;
  at: number;
}

export const PICTURES_KEY = 'pictures';
/** Photos already in the cloud backup, on this device only. */
export const SENT_KEY = 'pictures-sent';

export const dataKey = (id: string) => PICTURE_DATA + id;
/** Base64 JPEG, or null when this phone does not have it. */
export const pictureData = (id: string) => load<string | null>(dataKey(id), null);
export const getPictures = () => load<Record<string, Picture>>(PICTURES_KEY, {});

/** Throws when the storage is full, so a photo never looks saved when it is not. */
export function savePictureData(id: string, data: string) {
  save(dataKey(id), data);
  if (isStored(dataKey(id))) return;
  remove(dataKey(id));
  throw new Error('There is no room left to store this picture. Remove one you no longer need and try again.');
}
