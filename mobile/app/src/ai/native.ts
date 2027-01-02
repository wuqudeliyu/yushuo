import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";
import * as Camera from "expo-image-picker";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import { File } from "expo-file-system";
import { fetch } from "expo/fetch";
import { pickFile } from "../files";
import { check } from "../core";
import {
  resize,
  endpoint,
  type Config,
  type Material,
  type Transport,
} from "./data";

const name = "yushuo.ai.v1";
export async function configuration(): Promise<Config | null> {
  if (!(await SecureStore.isAvailableAsync())) return null;
  const raw = await SecureStore.getItemAsync(name);
  return raw ? JSON.parse(raw) : null;
}
export async function configure(value: Config | null) {
  check(await SecureStore.isAvailableAsync(), "需要使用原生应用的安全存储");
  if (!value) {
    await SecureStore.deleteItemAsync(name);
    return;
  }
  endpoint(value.base);
  check(
    value.model.trim() &&
      value.key.trim() &&
      !/[\r\n]/.test(value.key) &&
      !value.base.includes(value.key),
    "请检查模型与密钥",
  );
  await SecureStore.setItemAsync(name, JSON.stringify(value), {
    keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
  });
}
export const send: Transport = async (url, init) => {
  const response = await fetch(url, { ...init, credentials: "omit" });
  check(
    response.ok && Number(response.headers.get("content-length") ?? 0) < 2e6,
    "识别失败",
  );
  const data = await response.json();
  return data.choices[0].message.content;
};
function removeCache(uri: string) {
  if (Platform.OS !== "web" && uri.startsWith("file:")) {
    const file = new File(uri);
    if (file.exists) file.delete();
  }
}
export async function photo(): Promise<Material | undefined> {
  check(Platform.OS !== "web", "请在手机端拍照");
  check(
    (await Camera.requestCameraPermissionsAsync()).granted,
    "相机权限未开启，可改选文档或手动录入",
  );
  const capture = await Camera.launchCameraAsync({
    mediaTypes: ["images"],
    quality: 1,
    exif: false,
  });
  if (capture.canceled) return;
  const asset = capture.assets[0];
  try {
    const image = ImageManipulator.manipulate(asset.uri);
    const size = resize(asset.width, asset.height);
    if (size) image.resize(size);
    const ref = await image.renderAsync();
    const jpeg = await ref.saveAsync({
      format: SaveFormat.JPEG,
      compress: 0.8,
      base64: true,
    });
    removeCache(jpeg.uri);
    check(jpeg.base64, "照片压缩失败");
    return { kind: "image", data: jpeg.base64 };
  } finally {
    removeCache(asset.uri);
  }
}
export async function document(): Promise<Material | undefined> {
  const selection = await pickFile();
  if (!selection) return;
  const { file, name, uri } = selection;
  try {
    if (/\.pdf$/i.test(name)) {
      check(file instanceof File, "请在原生应用中选择 PDF");
      const data = await file.base64();
      check(data.startsWith("JVBER"), "PDF 头部无效");
      return { kind: "pdf", data };
    }
    check(
      /\.(txt|md|csv|json)$/i.test(name) && file.size <= 500000,
      "支持 500 KB 内的 TXT、MD、CSV、JSON，或 12 MB 内的 PDF",
    );
    return { kind: "text", data: await file.text() };
  } finally {
    removeCache(uri);
  }
}
