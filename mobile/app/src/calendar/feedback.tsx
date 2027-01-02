import React, { useEffect, useRef } from "react";
import { Animated, Platform, View } from "react-native";
import { useAudioPlayer } from "expo-audio";
import { File, Paths } from "expo-file-system";
import { check } from "../core";
import { dateOf, type Item } from "./data";

// 本地合成的 120 毫秒轻触反馈，无网络音源。
const click =
  "UklGRuQDAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YcADAACAgoaHgnhvb3qMmpyNdF5ZaoqosqB6VUVWgKu/sIdbRE5zn7m0kmdKS2qUs7WacVFLY4qstKB6WE1egqWypIFfT1t8nq+lh2RSWneZrKaLaVVadJSppo1tWVtykaalj3BbXHGOo6SPcl5dcY2hoo90YF9xjJ+gjnRhYXKMnp6NdGNjdIydnItzZGV2jZyaiXJkZ3mOm5iGcWVqe5CalYNwZm1+kZmSgG5ocIKSmI99bWlzhZOWi3lsa3eIlJOHdmxue4uUkIJzbHGAjpONfnFtdYSQkoh6cHB6iJGPhHZvc36LkYt/dHB3g46Ph3tycnuHj4yCd3F1gIuOiX50c3qFjYyEeXN1foiNiX92dHmDi4uEe3R2foeMiIB3dXqDioqEe3Z3foeLh394dnuDiYmDe3Z4f4eKhn54d3yEiYiCend6gYeIhH14eX6FiIaAenh8goeHgnx4eoCGh4R+eXp+hIeFgHp5fYKGhoF8eXyBhYaDfXp7f4SGhH97en6DhoSAfHp9goWFgXx7fYGFhYJ9e3yAhIWCfnt8f4OFg398fH+DhYN/fHx+goSDgH18foKEg4B9fH6BhIOBfXx+gYSDgX58foGDg4F+fH6Bg4OBfn1+gYODgX59foCDg4F+fX6Ag4OBfn1+gYODgX59foGCgoF+fX6BgoKAfn1/gYKCgH5+f4GCgoB+fn+BgoKAfn5/gYKBf35+gIGCgX9+foCCgoF/fn+AgoKAf35/gYKBgH9+f4GCgYB+foCBgoF/fn+AgYKAf35/gIGBgH9/f4GBgYB/f4CBgYF/f3+AgYGAf39/gYGBgH9/gIGBgYB/f4CBgYB/f3+AgYGAf3+AgYGAf39/gIGBgH9/gIGBgYB/f4CBgYB/f4CAgYGAf3+AgYGAgH+AgIGBgH9/gIGBgIB/gICBgYB/f4CBgYCAf4CAgYGAf3+AgIGAgH+AgIGAgH9/gICBgIB/gICBgIB/gICAgICAf4CAgYCAf4CAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgIA=";
function source() {
  if (Platform.OS === "web") return "data:audio/wav;base64," + click;
  const file = new File(Paths.cache, "yushuo-click.wav");
  if (!file.exists) {
    file.create();
    file.write(click, { encoding: "base64" });
  }
  return file.uri;
}
export function useClick() {
  const player = useAudioPlayer(React.useMemo(source, []));
  return async () => {
    await player.seekTo(0);
    player.play();
  };
}
export function Confetti() {
  const t = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const motion = Animated.timing(t, {
      toValue: 1,
      duration: 720,
      useNativeDriver: Platform.OS !== "web",
    });
    motion.start();
    return () => motion.stop();
  }, [t]);
  return (
    <View
      pointerEvents="none"
      style={{ position: "absolute", top: "30%", left: "50%" }}
    >
      {Array.from({ length: 16 }, (_, i) => (
        <Animated.View
          key={i}
          style={{
            position: "absolute",
            width: 6,
            height: 10,
            borderRadius: 2,
            backgroundColor: ["#0abb76", "#edb544", "#48aee5", "#f17a70"][
              i % 4
            ],
            opacity: t.interpolate({
              inputRange: [0, 0.62, 1],
              outputRange: [1, 1, 0],
            }),
            transform: [
              {
                translateX: t.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0, Math.cos(i * 1.8) * 155],
                }),
              },
              {
                translateY: t.interpolate({
                  inputRange: [0, 0.4, 1],
                  outputRange: [0, -65 + i * 7, 85 + i * 6],
                }),
              },
              {
                rotate: t.interpolate({
                  inputRange: [0, 1],
                  outputRange: ["0deg", i * 60 + "deg"],
                }),
              },
            ],
          }}
        />
      ))}
    </View>
  );
}

export async function scheduleReminder(task: Item) {
  check(Platform.OS !== "web", "本地通知仅在原生应用可用");
  const when = new Date(dateOf(task) + "T" + (task.time || "09:00") + ":00");
  check(
    when.getTime() > Date.now(),
    "提醒时间须晚于现在，无时间时默认当天 09:00",
  );
  const notifications = await import("expo-notifications");
  if (Platform.OS === "android")
    await notifications.setNotificationChannelAsync("agenda", {
      name: "日程提醒",
      importance: notifications.AndroidImportance.DEFAULT,
    });
  const permission = await notifications.requestPermissionsAsync();
  check(permission.granted, "通知权限未开启，可关闭提醒后保存");
  notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldPlaySound: false,
      shouldSetBadge: false,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
  return notifications.scheduleNotificationAsync({
    content: {
      title: "鱼说 · 日程提醒",
      body: "有一项安排即将到期，请打开鱼说查看。",
    },
    trigger: {
      type: notifications.SchedulableTriggerInputTypes.DATE,
      date: when,
      channelId: "agenda",
    },
  });
}
export async function cancelReminder(id?: string) {
  if (id)
    await (
      await import("expo-notifications")
    ).cancelScheduledNotificationAsync(id);
}
