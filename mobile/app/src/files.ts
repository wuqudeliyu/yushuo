import * as Picker from "expo-document-picker";
import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import { Platform } from "react-native";
import { check } from "./core";

export async function pickFile(type: string | string[] = "*/*") {
  const picked = await Picker.getDocumentAsync({
    type,
    copyToCacheDirectory: true,
    base64: false,
  });
  if (picked.canceled) return;
  const asset = picked.assets[0];
  const file = Platform.OS === "web" ? asset.file : new File(asset.uri);
  check(
    file && file.size > 0 && file.size <= 12 * 1024 * 1024,
    "请选取 12 MB 以内的非空文件",
  );
  return { name: asset.name, file, uri: asset.uri };
}
export async function pickText() {
  const selection = await pickFile();
  return selection?.file.text();
}
export async function share(
  name: string,
  body: string,
  mime = "application/json",
) {
  if (Platform.OS === "web") {
    const url = URL.createObjectURL(new Blob([body], { type: mime }));
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    return;
  }
  check(await Sharing.isAvailableAsync(), "当前设备不支持系统分享");
  const file = new File(Paths.cache, name);
  file.create({ overwrite: true });
  file.write(body);
  try {
    await Sharing.shareAsync(file.uri, {
      mimeType: mime,
      dialogTitle: "保存到文件或分享",
    });
  } finally {
    if (file.exists) file.delete();
  }
}
