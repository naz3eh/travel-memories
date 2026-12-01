export type TimeTheme = "day" | "night";
export const THEME_KEY = "tm_theme_mode_v1";

export function resolveTimeTheme(saved: string | null, hour: number, profileTheme?: TimeTheme): TimeTheme {
  return saved === "day" || saved === "night" ? saved : profileTheme ?? (hour >= 7 && hour < 19 ? "day" : "night");
}

// Runs before first paint; hydration uses the same resolver even if storage is blocked.
export const THEME_BOOTSTRAP = `(()=>{let s=null;try{s=localStorage.getItem('${THEME_KEY}')}catch{}document.documentElement.dataset.theme=(${resolveTimeTheme.toString()})(s,new Date().getHours())})()`;
