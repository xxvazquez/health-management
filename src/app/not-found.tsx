import { Alone } from "@/day/parts/Alone";
import { Press } from "@/day/parts/Button";

export default function NotFound() {
  return (
    <Alone title="Nothing tracked here" note="This page doesn’t exist or has moved.">
      <Press main href="/">Back to Lauva</Press>
    </Alone>
  );
}
