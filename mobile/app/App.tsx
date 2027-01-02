import React, { useState } from "react";
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  useColorScheme,
  View,
} from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import {
  AudioLines,
  CalendarDays,
  FolderOpen,
  Settings2,
} from "lucide-react-native";
import { modes, palette, tabs, type Mode } from "./src/theme";
import { Theme, Label, layout } from "./src/ui";
import { WatchScreen } from "./src/watch/Watch";
import { Settings } from "./src/Settings";
import { Cases } from "./src/cases/Cases";
import { Calendar } from "./src/calendar/Calendar";
import { read, save } from "./src/kv";

const icons = [AudioLines, CalendarDays, FolderOpen, Settings2];
function loadMode() {
  try {
    const saved = read("theme");
    return modes.find((v) => v === saved) ?? modes[0];
  } catch {
    return modes[0];
  }
}
export default function App() {
  const [mode, setMode] = useState<Mode>(loadMode);
  const [tab, setTab] = useState(0);
  const c = palette(mode, useColorScheme());
  function change(v: Mode) {
    setMode(v);
    try {
      save("theme", v);
    } catch {
      Alert.alert("主题仅本次生效", "本机存储不可用");
    }
  }

  return (
    <SafeAreaProvider>
      <Theme.Provider value={c}>
        <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>
          <StatusBar style={c.dark ? "light" : "dark"} />
          <KeyboardAvoidingView
            style={{
              flex: 1,
              width: "100%",
              maxWidth: 760,
              alignSelf: "center",
            }}
            behavior={Platform.OS === "ios" ? "padding" : undefined}
          >
            <View
              style={[
                layout.row,
                { paddingHorizontal: 18, paddingTop: 14, paddingBottom: 6 },
              ]}
            >
              <Label
                accessibilityRole="header"
                style={[layout.title, layout.grow]}
              >
                {tabs[tab]}
              </Label>
              <AudioLines color={c.green} size={21} />
              <Label style={{ color: c.green, fontWeight: "700" }}>鱼说</Label>
            </View>
            {tab === 1 ? (
              <Calendar />
            ) : tab === 2 ? (
              <Cases />
            ) : tab === 3 ? (
              <Settings mode={mode} change={change} />
            ) : (
              <WatchScreen />
            )}
            <View
              style={{
                flexDirection: "row",
                backgroundColor: c.card,
                borderTopColor: c.line,
                borderTopWidth: 1,
              }}
            >
              {tabs.map((title, i) => {
                const NavIcon = icons[i],
                  color = tab === i ? c.green : c.dim;
                return (
                  <Pressable
                    key={title}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: tab === i }}
                    style={{
                      flex: 1,
                      alignItems: "center",
                      paddingVertical: 9,
                      gap: 3,
                    }}
                    onPress={() => setTab(i)}
                  >
                    <NavIcon
                      size={23}
                      color={color}
                      strokeWidth={i === tab ? 2.6 : 1.8}
                    />
                    <Label
                      style={{
                        fontWeight: i === tab ? "700" : "500",
                        fontSize: 12,
                        lineHeight: 18,
                        color,
                      }}
                    >
                      {title}
                    </Label>
                  </Pressable>
                );
              })}
            </View>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </Theme.Provider>
    </SafeAreaProvider>
  );
}
