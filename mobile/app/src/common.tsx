import React, { useState } from "react";
import {
  Alert,
  Platform,
  Pressable,
  TextInput,
  View,
  type TextInputProps,
  Switch,
  Modal,
  FlatList,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { ChevronDown } from "lucide-react-native";
import { randomUUID } from "expo-crypto";
import { Label, layout, useColors } from "./ui";
import { read, save } from "./kv";
import { persist } from "./storage";
export const uid = () => randomUUID();
export const localDay = (d = new Date()) =>
  [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
export function notify(title: string, message = "") {
  if (Platform.OS === "web") window.alert(title + " " + message);
  else Alert.alert(title, message);
}
export function confirmAction(title: string, detail: string, run: () => void) {
  if (Platform.OS === "web") {
    if (window.confirm(title + "\n" + detail)) attempt(run);
    return;
  }
  Alert.alert(title, detail, [
    { text: "取消", style: "cancel" },
    { text: "确认", onPress: () => attempt(run) },
  ]);
}
export async function attempt(fn: () => unknown) {
  try {
    await fn();
  } catch (e) {
    notify(
      "操作未完成",
      e instanceof SyntaxError
        ? "格式有误，请检查文件。"
        : e instanceof Error
          ? e.message
          : "请重试。",
    );
  }
}
export function useStore<T>(
  key: string,
  initial: () => T,
  valid: (x: unknown) => x is T,
  migrate: (x: unknown) => unknown = (x) => x,
) {
  const [{ value, error }, set] = useState<{ value: T; error: boolean }>(() => {
    try {
      const raw = read(key);
      const value: unknown =
        raw === null ? initial() : migrate(JSON.parse(raw));
      if (valid(value)) return { value, error: false };
    } catch {}
    return { value: initial(), error: true };
  });
  function update(next: T) {
    if (error) throw new Error("原有数据无法读取，已停止写入");
    persist(
      next,
      valid,
      (s) => save(key, s),
      (v) => set({ value: v, error: false }),
    );
  }
  return [value, update, error] as const;
}
export function Button({
  label,
  onPress,
  kind = "soft",
  disabled = false,
}: {
  label: string;
  onPress: () => unknown;
  kind?: "main" | "soft" | "danger" | "link";
  disabled?: boolean;
}) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      accessibilityState={{ disabled }}
      onPress={() => attempt(onPress)}
      style={({ pressed }) => ({
        minHeight: 42,
        borderRadius: 12,
        paddingHorizontal: kind === "link" ? 4 : 14,
        paddingVertical: 8,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor:
          kind === "main" ? c.button : kind === "soft" ? c.tint : "transparent",
        opacity: disabled ? 0.5 : pressed ? 0.68 : 1,
      })}
    >
      <Label
        style={{
          fontSize: 14,
          fontWeight: "600",
          color:
            kind === "main" ? "#fff" : kind === "danger" ? c.danger : c.green,
        }}
      >
        {label}
      </Label>
    </Pressable>
  );
}
export function Field({
  label,
  ...props
}: TextInputProps & { label?: string }) {
  const c = useColors();
  return (
    <View style={{ gap: 5 }}>
      {label && (
        <Label muted style={{ fontSize: 13 }}>
          {label}
        </Label>
      )}
      <TextInput
        accessibilityLabel={label ?? props.placeholder}
        placeholderTextColor={c.dim}
        autoCorrect={false}
        {...props}
        style={{
          color: c.text,
          borderColor: c.line,
          borderWidth: 1,
          paddingHorizontal: 12,
          paddingVertical: 10,
          minHeight: props.multiline ? 85 : 45,
          borderRadius: 12,
          backgroundColor: c.card,
          fontSize: 16,
          textAlignVertical: props.multiline ? "top" : "center",
        }}
      />
    </View>
  );
}
export function Toggle({
  label,
  value,
  set,
}: {
  label: string;
  value: boolean;
  set: (v: boolean) => void;
}) {
  const c = useColors();
  return (
    <View style={[layout.row, { minHeight: 44 }]}>
      <Label style={layout.grow}>{label}</Label>
      <Switch
        accessibilityLabel={label}
        value={value}
        trackColor={{ true: c.button }}
        onValueChange={set}
      />
    </View>
  );
}
export function Select({
  label,
  value,
  options,
  set,
}: {
  label: string;
  value: string;
  options: Record<string, string>;
  set: (v: string) => void;
}) {
  const [open, show] = useState(false);
  const c = useColors();
  const close = () => show(false);
  return (
    <View style={{ minWidth: 88, flexGrow: 1, flexShrink: 1 }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label + " " + (options[value] || "请选择")}
        onPress={() => show(true)}
        style={[
          layout.row,
          {
            minHeight: 44,
            paddingHorizontal: 10,
            backgroundColor: c.card,
            borderWidth: 1,
            borderColor: c.line,
            borderRadius: 12,
            justifyContent: "space-between",
          },
        ]}
      >
        <Label style={{ fontSize: 14, flexShrink: 1 }}>
          {options[value] || label}
        </Label>
        <ChevronDown size={15} color={c.dim} />
      </Pressable>
      <Modal
        transparent
        visible={open}
        onRequestClose={close}
        animationType="fade"
      >
        <View
          style={{
            flex: 1,
            justifyContent: "flex-end",
            backgroundColor: "#0007",
          }}
        >
          <Pressable style={layout.grow} onPress={close} />
          <SafeAreaView
            edges={["bottom"]}
            style={{
              maxHeight: "78%",
              backgroundColor: c.card,
              borderTopLeftRadius: 22,
              borderTopRightRadius: 22,
              padding: 16,
            }}
          >
            <View style={layout.row}>
              <Label style={[layout.heading, layout.grow]}>{label}</Label>
              <Button label="取消" kind="link" onPress={close} />
            </View>
            <FlatList
              data={Object.entries(options)}
              keyExtractor={([k]) => k}
              renderItem={({ item: [k, v] }) => (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    set(k);
                    close();
                  }}
                  style={{
                    padding: 14,
                    backgroundColor: k === value ? c.tint : c.card,
                    borderRadius: 12,
                  }}
                >
                  <Label>{v}</Label>
                </Pressable>
              )}
            />
          </SafeAreaView>
        </View>
      </Modal>
    </View>
  );
}
export function Back({ label, go }: { label: string; go: () => void }) {
  return (
    <View style={layout.row}>
      <Button kind="link" label="‹ 返回" onPress={go} />
      <Label style={layout.heading}>{label}</Label>
    </View>
  );
}
