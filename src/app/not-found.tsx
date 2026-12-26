import { Alone } from "@/day/parts/Alone";
import { Word } from "@/day/parts/Button";

export default function NotFound() {
  return (
    <Alone title="Nothing tracked here" note="This page doesn’t exist or has moved.">
      <Word href="/">Back to Lauva</Word>
    </Alone>
  );
}
