/** On the phone, app data lives in a local SQLite database (expo-sqlite's key-value store). */
import { Storage } from 'expo-sqlite/kv-store';

import type { Backend } from './types';

export const backend: Backend = {
  get: (k) => Storage.getItemSync(k),
  set: (k, v) => Storage.setItemSync(k, v),
  remove: (k) => {
    Storage.removeItemSync(k);
  },
  keys: () => Storage.getAllKeysSync(),
};
