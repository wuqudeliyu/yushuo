export function read(key: string) {
  return localStorage.getItem(key);
}
export function save(key: string, value: string) {
  localStorage.setItem(key, value);
}
