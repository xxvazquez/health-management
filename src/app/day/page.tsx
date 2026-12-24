import type { Viewport } from "next";
import { DayScreen } from "@/day/DayScreen";

export const viewport: Viewport = { themeColor: "#e6ecf4" };

export default function DayPage() {
  return <DayScreen />;
}
