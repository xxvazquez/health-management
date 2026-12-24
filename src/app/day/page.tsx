import type { Viewport } from "next";
import { DayScreen } from "@/day/DayScreen";

export const viewport: Viewport = { themeColor: "#eef1f3" };

export default function DayPage() {
  return <DayScreen />;
}
