import { Link, createFileRoute, useNavigate } from "@tanstack/solid-router";
import { For, Index, Show, createSignal, onCleanup, onMount, type JSX } from "solid-js";
import {
  canStepDown,
  canStepUp,
  ranges,
  savedCharacters,
  stepDown,
  stepUp,
  woundBoxes,
  type CharacterSheet,
  type DieRange,
  type RatedKey,
  type SheetDie,
} from "@/lib/character-sheet";
import {
  bandFor,
  bandText,
  highest,
  luckShift,
  payWith,
  refKey,
  rollDice,
  rollFace,
  shiftBand,
  type Band,
  type DieRef,
  type RolledDie,
} from "@/lib/rolling";
import { summaryParts, type Die } from "@/lib/voidspire-generator";
import {
  RollingDie,
  animations,
  prefersReducedMotion,
  settleDelay,
  type DiceAnimation,
} from "@/components/rolling-die";

const animationKey = "voidspire:dice-animation";

function savedAnimation(): DiceAnimation {
  const saved = typeof window === "undefined" ? null : window.localStorage.getItem(animationKey);
  return (animations as readonly string[]).includes(saved ?? "") ? (saved as DiceAnimation) : "tumble";
}

type RollState = {
  dice: RolledDie[];
  band: Band;
  luck?: { die: Die; face: number; after: SheetDie };
  paid?: { key: string; note: string };
};

export const Route = createFileRoute("/characters/$id")({
  head: () => ({ meta: [{ title: "Character | Voidspire" }] }),
  component: CharacterPage,
});

const trim = (name: string) => name.replace(/\.$/, "");

function CharacterPage() {
  const params = Route.useParams();
  const navigate = useNavigate();
  const [sheet, setSheet] = createSignal<CharacterSheet | null>();
  const [editing, setEditing] = createSignal(false);
  const [confirmingDelete, setConfirmingDelete] = createSignal(false);
  const [selected, setSelected] = createSignal<DieRef[]>([]);
  const [roll, setRoll] = createSignal<RollState>();
  const [flashed, setFlashed] = createSignal<string>();

  onMount(() => setSheet(savedCharacters.get(params().id) ?? null));

  function update(change: (current: CharacterSheet) => CharacterSheet) {
    const current = sheet();
    if (current) setSheet(savedCharacters.save(change(current)));
  }

  function flash(key: string) {
    setFlashed(undefined);
    requestAnimationFrame(() => setFlashed(key));
    window.setTimeout(() => setFlashed((k) => (k === key ? undefined : k)), 1600);
  }

  function stepEntry(key: RatedKey, index: number, direction: "up" | "down") {
    update((c) => ({
      ...c,
      [key]: c[key].map((entry, i) =>
        i === index
          ? { ...entry, die: direction === "up" ? stepUp(entry.die, ranges[key]) : stepDown(entry.die, ranges[key]) }
          : entry,
      ),
    }));
  }

  const isSelected = (ref: DieRef) => selected().some((r) => refKey(r) === refKey(ref));

  function toggle(ref: DieRef) {
    setSelected((current) => {
      if (isSelected(ref)) return current.filter((r) => refKey(r) !== refKey(ref));
      // A roll takes one Action: picking another Action swaps it in.
      const rest = ref.group === "actions" ? current.filter((r) => r.group !== "actions") : current;
      return [...rest, ref];
    });
  }

  function rollSelected() {
    const current = sheet();
    if (!current) return;
    const dice = rollDice(current, selected());
    if (dice.length === 0) return;
    setRoll({ dice, band: bandFor(highest(dice)) });
  }

  function rollLuck() {
    const current = sheet();
    const state = roll();
    if (!current || !state || state.luck || state.paid || current.luck === "lost") return;
    const die = current.luck;
    const face = rollFace(die);
    const after = stepDown(die, ranges.luck);
    update((s) => ({ ...s, luck: after }));
    setRoll({ ...state, band: shiftBand(state.band, luckShift(face)), luck: { die, face, after } });
  }

  function pay(ref: DieRef) {
    const current = sheet();
    const state = roll();
    if (!current || !state || state.paid) return;
    const result = payWith(current, ref);
    update(() => result.sheet);
    setRoll({ ...state, paid: { key: refKey(ref), note: result.note } });
  }

  function closeRoll() {
    const state = roll();
    setRoll(undefined);
    setSelected([]);
    if (state?.paid) flash(state.paid.key);
    else if (state?.luck) flash("luck");
  }

  function rename(value: string) {
    const name = value.trim();
    if (name) update((c) => ({ ...c, name }));
  }

  function remove() {
    const current = sheet();
    if (!current) return;
    savedCharacters.remove(current.id);
    void navigate({ to: "/characters" });
  }

  const chips = (key: RatedKey, wide = false) => (
    <div class="chip-grid" classList={{ wide, actions: key === "actions" }}>
      <Index each={sheet()![key]}>
        {(entry, i) => {
          const ref = { group: key, index: i };
          return (
            <DieChip
              name={entry().name}
              die={entry().die}
              range={ranges[key]}
              editing={editing()}
              selected={isSelected(ref)}
              flashing={flashed() === refKey(ref)}
              onToggle={() => toggle(ref)}
              onStep={(direction) => stepEntry(key, i, direction)}
            />
          );
        }}
      </Index>
    </div>
  );

  return (
    <div class="play-page" classList={{ editing: editing() }}>
      <Show when={sheet() !== undefined} fallback={<p>Loading…</p>}>
        <Show
          when={sheet()}
          fallback={
            <header class="page-intro">
              <h1>Character not found</h1>
              <p>It isn't saved on this device. <Link to="/characters">See your characters</Link>.</p>
            </header>
          }
        >
          {(c) => (
            <>
              <header class="play-header">
                <div>
                  <Link class="play-back" to="/characters">Characters</Link>
                  <Show when={editing()} fallback={<h1 class="play-name">{c().name}</h1>}>
                    <label class="sr-only" for="sheet-name">Name</label>
                    <input
                      id="sheet-name"
                      class="play-name"
                      type="text"
                      autocomplete="off"
                      value={c().name}
                      onChange={(event) => rename(event.currentTarget.value)}
                    />
                  </Show>
                </div>
                <button
                  type="button"
                  class="edit-toggle"
                  aria-pressed={editing()}
                  onClick={() => {
                    setEditing(!editing());
                    setSelected([]);
                    setConfirmingDelete(false);
                  }}
                >
                  {editing() ? "Done" : "Edit"}
                </button>
              </header>

              <div class="status-row">
                <DieChip
                  name="Stress"
                  die={c().stress}
                  range={ranges.stress}
                  editing={editing()}
                  selected={isSelected({ group: "stress", index: 0 })}
                  flashing={flashed() === "stress:0"}
                  onToggle={() => toggle({ group: "stress", index: 0 })}
                  onStep={(direction) =>
                    update((s) => ({
                      ...s,
                      stress: (direction === "up" ? stepUp(s.stress, ranges.stress) : stepDown(s.stress, ranges.stress)) as Die,
                    }))
                  }
                />
                <DieChip
                  name="Luck"
                  die={c().luck}
                  range={ranges.luck}
                  lostLabel="out"
                  editing={editing()}
                  flashing={flashed() === "luck"}
                  onStep={(direction) =>
                    update((s) => ({ ...s, luck: direction === "up" ? stepUp(s.luck, ranges.luck) : stepDown(s.luck, ranges.luck) }))
                  }
                />
                <div class="wounds-chip">
                  <span class="chip-name">Wounds</span>
                  <span class="wound-boxes">
                    <For each={Array.from({ length: woundBoxes }, (_, i) => i)}>
                      {(i) => (
                        <button
                          type="button"
                          class="wound-box"
                          classList={{ marked: i < c().wounds }}
                          aria-pressed={i < c().wounds}
                          onClick={() => update((s) => ({ ...s, wounds: i < s.wounds ? i : i + 1 }))}
                        >
                          <span class="sr-only">Wound {i + 1}</span>
                        </button>
                      )}
                    </For>
                  </span>
                </div>
              </div>

              <Group title="Actions">{chips("actions")}</Group>
              <Group title="Traits">{chips("traits")}</Group>
              <Group title="Training">{chips("training")}</Group>
              <Group title="Bond">{chips("bonds", true)}</Group>
              <Group title="Debt">{chips("debts", true)}</Group>

              <details class="about">
                <summary>About {c().name}</summary>
                <p>
                  <For each={summaryParts(c())}>{(part) => (part.strong ? <strong>{part.text}</strong> : part.text)}</For>
                </p>
                <dl>
                  <dt>Appearance</dt><dd>{c().appearance}</dd>
                  <dt>Vice</dt><dd>{c().vice}</dd>
                  <dt>Haven</dt><dd>{c().haven}</dd>
                  <dt>Keepsake</dt><dd>{c().keepsake}</dd>
                  <dt>Pocket Item</dt><dd>{c().pocketItem}</dd>
                </dl>
              </details>

              <Show when={editing()}>
                <div class="sheet-footer">
                  <Show
                    when={confirmingDelete()}
                    fallback={<button type="button" onClick={() => setConfirmingDelete(true)}>Delete Character</button>}
                  >
                    <span>Delete {c().name} from this device?</span>
                    <button type="button" class="command-primary" onClick={remove}>Delete</button>
                    <button type="button" onClick={() => setConfirmingDelete(false)}>Keep</button>
                  </Show>
                </div>
              </Show>

              <Show when={!editing()}>
                <div class="roll-bar">
                  <Show
                    when={selected().length > 0}
                    fallback={<p class="roll-bar-hint">Tap the dice that fit, then roll.</p>}
                  >
                    <div class="roll-pool">
                      <For each={selected()}>
                        {(ref) => {
                          const entry = () => (ref.group === "stress" ? { name: "Stress", die: c().stress } : c()[ref.group][ref.index]);
                          return <span>{trim(entry().name)} <strong>{entry().die}</strong></span>;
                        }}
                      </For>
                    </div>
                    <div class="roll-bar-actions">
                      <button type="button" onClick={() => setSelected([])}>Clear</button>
                      <button type="button" class="roll-button" onClick={rollSelected}>
                        Roll {selected().length}
                      </button>
                    </div>
                  </Show>
                </div>
              </Show>

              <Show when={roll()}>
                {(r) => (
                  <RollPanel
                    roll={r()}
                    luck={c().luck}
                    onLuck={rollLuck}
                    onPay={pay}
                    onClose={closeRoll}
                  />
                )}
              </Show>
            </>
          )}
        </Show>
      </Show>
    </div>
  );
}

function Group(props: { title: string; children: JSX.Element }) {
  return (
    <section class="chip-group">
      <h2>{props.title}</h2>
      {props.children}
    </section>
  );
}

function DieChip(props: {
  name: string;
  die: SheetDie;
  range: DieRange;
  editing: boolean;
  selected?: boolean;
  flashing?: boolean;
  lostLabel?: string;
  onToggle?: () => void;
  onStep: (direction: "up" | "down") => void;
}) {
  const lost = () => props.die === "lost";
  const dieLabel = () => (lost() ? (props.lostLabel ?? "lost") : props.die);
  return (
    <Show
      when={props.editing}
      fallback={
        <button
          type="button"
          class="chip"
          classList={{ selected: props.selected, lost: lost(), flash: props.flashing, fixed: !props.onToggle }}
          aria-pressed={props.onToggle ? !!props.selected : undefined}
          disabled={!props.onToggle || lost()}
          onClick={() => props.onToggle?.()}
        >
          <span class="chip-name">{trim(props.name)}</span>
          <span class="chip-die">{dieLabel()}</span>
        </button>
      }
    >
      <div class="chip editing" classList={{ lost: lost() }}>
        <span class="chip-name">{trim(props.name)}</span>
        <span class="chip-stepper">
          <button type="button" disabled={!canStepDown(props.die, props.range)} onClick={() => props.onStep("down")}>
            −<span class="sr-only"> Step {props.name} down</span>
          </button>
          <span class="chip-die">{dieLabel()}</span>
          <button type="button" disabled={!canStepUp(props.die)} onClick={() => props.onStep("up")}>
            +<span class="sr-only"> Step {props.name} up</span>
          </button>
        </span>
      </div>
    </Show>
  );
}

function RollPanel(props: {
  roll: RollState;
  luck: SheetDie;
  onLuck: () => void;
  onPay: (ref: DieRef) => void;
  onClose: () => void;
}) {
  const top = () => highest(props.roll.dice);
  const canPay = () => props.roll.band === "cost" && !props.roll.paid;
  const canLuck = () => !props.roll.luck && !props.roll.paid && props.luck !== "lost";

  // Prototype: three roll animations to compare, remembered on this device.
  const [animation, setAnimation] = createSignal<DiceAnimation>(savedAnimation());
  const [take, setTake] = createSignal(0);
  const [settled, setSettled] = createSignal(false);
  let timer: number | undefined;

  function settleAfter(ms: number) {
    setSettled(false);
    window.clearTimeout(timer);
    timer = window.setTimeout(() => setSettled(true), prefersReducedMotion() ? 0 : ms + 120);
  }

  onMount(() => settleAfter(settleDelay(props.roll.dice.length - 1)));
  onCleanup(() => window.clearTimeout(timer));

  function replay(next = animation()) {
    setAnimation(next);
    window.localStorage.setItem(animationKey, next);
    setTake(take() + 1);
    settleAfter(settleDelay(props.roll.dice.length - 1));
  }

  function luck() {
    props.onLuck();
    settleAfter(settleDelay(0));
  }

  return (
    <div class="roll-overlay" onClick={(event) => event.target === event.currentTarget && props.onClose()}>
      <section class="roll-panel" role="dialog" aria-modal="true" aria-labelledby="roll-band" aria-live="polite">
        <For each={[take()]}>
          {() => (
            <ul class="rolled-dice">
              <For each={props.roll.dice}>
                {(d, i) => (
                  <li>
                    <RollingDie die={d.die} face={d.face} index={i()} animation={animation()} top={d.face === top()} settled={settled()} />
                    <span class="rolled-name">{trim(d.name)}</span>
                  </li>
                )}
              </For>
            </ul>
          )}
        </For>

        <Show when={props.roll.luck}>
          {(l) => (
            <div class="luck-roll">
              <RollingDie die={l().die} face={l().face} index={0} animation={animation()} top={l().face >= 4} settled={settled()} />
              <span class="rolled-name">Luck</span>
            </div>
          )}
        </Show>

        <div class="roll-reveal" classList={{ shown: settled() }}>
        <h2 id="roll-band" class="roll-band">{bandText[props.roll.band].title}</h2>
        <p class="roll-text">{bandText[props.roll.band].text}</p>

        <Show when={props.roll.luck}>
          {(l) => (
            <p class="roll-note">
              Luck {l().die} rolled {l().face}: {l().face >= 4 ? "up" : "down"} one band.{" "}
              {l().after === "lost" ? "You're out of luck." : `Luck steps down to ${l().after}.`}
            </p>
          )}
        </Show>
        <Show when={props.roll.paid}>{(p) => <p class="roll-note">{p().note}</p>}</Show>

        <Show when={canPay()}>
          <p class="roll-label">Pay with</p>
          <div class="pay-options">
            <For each={props.roll.dice}>
              {(d) => (
                <button type="button" onClick={() => props.onPay(d)}>
                  {trim(d.name)} <strong>{d.die}</strong>
                </button>
              )}
            </For>
          </div>
        </Show>

        <div class="roll-panel-actions">
          <Show when={canLuck()}>
            <button type="button" onClick={luck}>Luck {props.luck}</button>
          </Show>
          <button type="button" class="command-primary" onClick={props.onClose}>
            {canPay() ? "Leave It" : "Done"}
          </button>
        </div>
        </div>

        <div class="anim-picker">
          <span>Animation</span>
          <For each={animations}>
            {(name) => (
              <button type="button" aria-pressed={animation() === name} onClick={() => replay(name)}>{name}</button>
            )}
          </For>
          <button type="button" onClick={() => replay()}>Replay</button>
        </div>
      </section>
    </div>
  );
}
