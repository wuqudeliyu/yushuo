import React, { createContext, useContext } from "react";
import {
  Pressable,
  Text,
  View,
  ScrollView,
  StyleSheet,
  type TextProps,
  type ViewProps,
} from "react-native";
import { palette } from "./theme";

export const Theme = createContext(palette("跟随系统"));
export const useColors = () => useContext(Theme);

export function Label({
  style,
  muted,
  ...props
}: TextProps & { muted?: boolean }) {
  const c = useColors();
  return (
    <Text
      {...props}
      style={[
        { color: muted ? c.dim : c.text, fontSize: 15, lineHeight: 23 },
        style,
      ]}
    />
  );
}
export function Card({ style, ...props }: ViewProps) {
  const c = useColors();
  return (
    <View
      {...props}
      style={[
        {
          padding: 16,
          gap: 10,
          borderRadius: 18,
          borderWidth: StyleSheet.hairlineWidth,
          backgroundColor: c.card,
          borderColor: c.line,
        },
        style,
      ]}
    />
  );
}
export const layout = StyleSheet.create({
  pad: { padding: 16, gap: 14, paddingBottom: 36 },
  heading: { fontWeight: "700", fontSize: 18, lineHeight: 26 },
  row: { flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" },
  grow: { flex: 1 },
  title: {
    fontSize: 28,
    lineHeight: 38,
    fontWeight: "800",
    letterSpacing: -0.6,
  },
});
export function Page({ children }: React.PropsWithChildren) {
  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={layout.pad}
    >
      {children}
    </ScrollView>
  );
}
export function Choices<T extends string>({
  items,
  value,
  onChange,
}: {
  items: readonly T[];
  value: T;
  onChange: (v: T) => void;
}) {
  const c = useColors();
  return (
    <View
      style={{
        flexDirection: "row",
        backgroundColor: c.line,
        padding: 3,
        borderRadius: 13,
      }}
    >
      {items.map((item) => (
        <Pressable
          key={item}
          accessibilityRole="button"
          accessibilityState={{ selected: item === value }}
          onPress={() => onChange(item)}
          style={{
            flex: 1,
            minHeight: 40,
            borderRadius: 10,
            paddingHorizontal: 3,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: value === item ? c.card : "transparent",
          }}
        >
          <Label
            style={{
              textAlign: "center",
              fontSize: 14,
              fontWeight: value === item ? "700" : "500",
              color: value === item ? c.green : c.dim,
            }}
          >
            {item}
          </Label>
        </Pressable>
      ))}
    </View>
  );
}
