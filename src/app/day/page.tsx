import type { Viewport } from "next";
import { DayScreen } from "@/day/DayScreen";

export const viewport: Viewport = { themeColor: "#ececec" };

export default function DayPage() {
  return <DayScreen />;
}
