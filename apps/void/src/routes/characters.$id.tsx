import { Link, createFileRoute, useNavigate } from "@tanstack/solid-router";
import { For, Index, Show, createSignal, onCleanup, onMount, untrack, type JSX } from "solid-js";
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
import { ThrownDie, prefersReducedMotion, settleDelay } from "@/components/rolling-die";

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
  const still = prefersReducedMotion();
  const top = () => highest(props.roll.dice);

  // The panel shows the band only once the dice have landed, so a Luck roll
  // changes it in place when the Luck die lands rather than all at once.
  const [settled, setSettled] = createSignal(still);
  const [band, setBand] = createSignal(props.roll.band);
  const [luckLanded, setLuckLanded] = createSignal(true);
  const timers: number[] = [];
  const later = (ms: number, fn: () => void) => timers.push(window.setTimeout(fn, still ? 0 : ms + 120));

  onMount(() => later(settleDelay(props.roll.dice.length - 1), () => setSettled(true)));
  onCleanup(() => timers.forEach((t) => window.clearTimeout(t)));

  const payOpen = () => band() === "cost" && !props.roll.paid;
  const canPay = () => payOpen() && luckLanded();
  const luckUsed = () => !!props.roll.luck;
  const canLuck = () => !luckUsed() && !props.roll.paid && props.luck !== "lost";

  function luck() {
    setLuckLanded(false);
    props.onLuck();
    later(settleDelay(0), () => {
      setBand(props.roll.band);
      setLuckLanded(true);
    });
  }

  return (
    <div class="roll-overlay" onClick={(event) => event.target === event.currentTarget && props.onClose()}>
      <section class="roll-panel" role="dialog" aria-modal="true" aria-labelledby="roll-band" aria-live="polite">
        <ul class="rolled-dice">
          <For each={props.roll.dice}>
            {(d, i) => (
              <li>
                <ThrownDie die={d.die} face={d.face} index={i()} top={d.face === top()} settled={settled()} />
                <span class="rolled-name">{trim(d.name)}</span>
              </li>
            )}
          </For>
        </ul>

        <div class="roll-reveal" classList={{ shown: settled() }}>
          <div class="band-row">
            <For each={[band()]}>
              {(b) => (
                // Only a band that replaced another one slides in.
                <div class="band-words" classList={{ changed: untrack(luckUsed) }}>
                  <h2 id="roll-band" class="roll-band">{bandText[b].title}</h2>
                  <Show when={bandText[b].text}>{(text) => <p class="roll-text">{text()}</p>}</Show>
                </div>
              )}
            </For>
            <Show when={props.roll.luck}>
              {(l) => (
                <span class="luck-roll">
                  <ThrownDie die={l().die} face={l().face} index={0} top={l().face >= 4} settled={luckLanded()} />
                  <span class="rolled-name">Luck</span>
                </span>
              )}
            </Show>
          </div>

          <Show when={props.roll.luck && luckLanded() ? props.roll.luck : undefined}>
            {(l) => (
              <p class="roll-note band-note">
                Luck {l().face >= 4 ? "up" : "down"} a band. {l().after === "lost" ? "Out of luck." : `Luck is now ${l().after}.`}
              </p>
            )}
          </Show>
          <Show when={props.roll.paid}>{(p) => <p class="roll-note band-note">{p().note}</p>}</Show>

          <div class="collapsible" classList={{ closed: !payOpen() }}>
            <div>
              <p class="roll-label">Pay with</p>
              <div class="pay-options">
                <For each={props.roll.dice}>
                  {(d) => (
                    <button type="button" disabled={!canPay()} onClick={() => props.onPay(d)}>
                      {trim(d.name)} <strong>{d.die}</strong>
                    </button>
                  )}
                </For>
              </div>
            </div>
          </div>

          <div class="roll-panel-actions">
            <Show when={props.luck !== "lost" || luckUsed()}>
              <button type="button" disabled={!canLuck()} onClick={luck}>
                {luckUsed() ? "Luck used" : `Luck ${props.luck}`}
              </button>
            </Show>
            <button type="button" class="command-primary" disabled={!luckLanded()} onClick={props.onClose}>
              {payOpen() ? "Leave It" : "Done"}
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
