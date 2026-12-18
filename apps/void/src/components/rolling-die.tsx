import { createSignal, onCleanup, onMount } from "solid-js";
import { sides } from "@/lib/rolling";
import type { Die } from "@/lib/voidspire-generator";

/** Outline of each die size, in a 100 by 100 box. */
const shapes: Record<Die, string> = {
  d4: "50,7 95,90 5,90",
  d6: "12,12 88,12 88,88 12,88",
  d8: "50,4 95,50 50,96 5,50",
  d10: "50,4 95,42 50,96 5,42",
  d12: "50,5 95,38 78,94 22,94 5,38",
};

/** How long a die takes to land; each one lands a little after the one before. */
export const settleDelay = (index: number) => 650 + index * 170;

export function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function randomFace(die: Die) {
  return 1 + Math.floor(Math.random() * sides(die));
}

/** A die thrown up from the bottom of the screen that spins, bounces and lands on its face. */
export function ThrownDie(props: { die: Die; face: number; index: number; top: boolean; settled: boolean }) {
  const still = prefersReducedMotion();
  const delay = settleDelay(props.index);
  const [shown, setShown] = createSignal(still ? props.face : randomFace(props.die));
  const [landed, setLanded] = createSignal(still);

  // Each die comes in from its own angle.
  const dx = `${Math.round((Math.random() - 0.5) * 160)}px`;
  const rot = `${Math.round((Math.random() > 0.5 ? 1 : -1) * (360 + Math.random() * 360))}deg`;

  onMount(() => {
    if (still) return;
    const ticker = window.setInterval(() => setShown(randomFace(props.die)), 55);
    const done = window.setTimeout(() => {
      window.clearInterval(ticker);
      setShown(props.face);
      setLanded(true);
    }, delay);
    onCleanup(() => {
      window.clearInterval(ticker);
      window.clearTimeout(done);
    });
  });

  return (
    <span
      class="rolling-die"
      classList={{ landed: landed(), top: props.settled && props.top, dim: props.settled && !props.top, still }}
      style={{ "--dur": `${delay}ms`, "--dx": dx, "--rot": rot }}
    >
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <polygon points={shapes[props.die]} />
      </svg>
      <span class="die-number" classList={{ low: props.die === "d4" }} aria-hidden="true">{shown()}</span>
      <span class="sr-only">{props.face}</span>
    </span>
  );
}
