export const tabs = ["记录对象", "日历日程", "案件中心", "设置"] as const;
export const modes = ["跟随系统", "浅色", "深色"] as const;
export type Mode = (typeof modes)[number];

export function palette(mode: Mode, system?: string | null) {
  const dark = mode === "深色" || (mode === "跟随系统" && system === "dark");
  return dark
    ? {
        dark,
        bg: "#141715",
        card: "#202522",
        text: "#F2F3EF",
        dim: "#ACB7B0",
        line: "#364039",
        green: "#55DA93",
        tint: "#193D2E",
        danger: "#FF9387",
        button: "#057D49",
        amber: "#F0B66A",
      }
    : {
        dark,
        bg: "#F5F5F1",
        card: "#FFFFFF",
        text: "#1C2C24",
        dim: "#626F67",
        line: "#DFE5DF",
        green: "#007545",
        tint: "#E0F4E8",
        danger: "#B5342C",
        button: "#00834B",
        amber: "#9F5207",
      };
}
