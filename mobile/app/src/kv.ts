import Storage from "expo-sqlite/kv-store";

export function read(key: string) {
  return Storage.getItemSync(key);
}
export function save(key: string, value: string) {
  Storage.setItemSync(key, value);
}
