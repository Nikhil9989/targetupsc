/** Photograph or pick answer pages, shrunk to ~1400 px JPEG so a review stays small enough to send. */
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

export interface Page {
  uri: string;
  data: string; // base64 JPEG
}

async function shrink(uri: string): Promise<Page> {
  const ref = await ImageManipulator.manipulate(uri).resize({ width: 1400 }).renderAsync();
  const out = await ref.saveAsync({ format: SaveFormat.JPEG, compress: 0.6, base64: true });
  return { uri: out.uri, data: out.base64 ?? '' };
}

export async function addPages(from: 'camera' | 'library'): Promise<Page[]> {
  if (from === 'camera') {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) throw new Error('Camera permission is off. Turn it on in Android settings, or pick photos instead.');
  }
  const res =
    from === 'camera'
      ? await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.8 })
      : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8, allowsMultipleSelection: true, selectionLimit: 6 });
  if (res.canceled) return [];
  return Promise.all(res.assets.map((a) => shrink(a.uri)));
}
