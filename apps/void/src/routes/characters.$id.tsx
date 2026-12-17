import { Link, createFileRoute, useNavigate } from "@tanstack/solid-router";
import { For, Index, Show, createSignal, onMount } from "solid-js";
import { Section } from "@/components/section";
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

type RollState = {
  dice: RolledDie[];
  band: Band;
  luck?: { die: Die; face: number; after: SheetDie };
  paid?: string;
};

export const Route = createFileRoute("/characters/$id")({
  head: () => ({ meta: [{ title: "Character | Voidspire" }] }),
  component: CharacterPage,
});

function CharacterPage() {
  const params = Route.useParams();
  const navigate = useNavigate();
  const [sheet, setSheet] = createSignal<CharacterSheet | null>();
  const [confirmingDelete, setConfirmingDelete] = createSignal(false);
  const [selected, setSelected] = createSignal<DieRef[]>([]);
  const [roll, setRoll] = createSignal<RollState>();

  onMount(() => setSheet(savedCharacters.get(params().id) ?? null));

  function update(change: (current: CharacterSheet) => CharacterSheet) {
    const current = sheet();
    if (current) setSheet(savedCharacters.save(change(current)));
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
    setSelected((current) =>
      isSelected(ref) ? current.filter((r) => refKey(r) !== refKey(ref)) : [...current, ref],
    );
  }

  function rollSelected() {
    const current = sheet();
    if (!current) return;
    const dice = rollDice(current, selected());
    if (dice.length === 0) return;
    setRoll({ dice, band: bandFor(highest(dice)) });
    setSelected([]);
  }

  function rollLuck() {
    const current = sheet();
    const state = roll();
    if (!current || !state || state.luck || current.luck === "lost") return;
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
    setRoll({ ...state, paid: result.note });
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

  const ratedSection = (title: string, key: RatedKey) => (
    <Section title={title}>
      <Index each={sheet()![key]}>
        {(entry, i) => (
          <DieLine
            name={entry().name}
            die={entry().die}
            range={ranges[key]}
            onStep={(direction) => stepEntry(key, i, direction)}
            selected={isSelected({ group: key, index: i })}
            onToggle={() => toggle({ group: key, index: i })}
          />
        )}
      </Index>
    </Section>
  );

  return (
    <div class="generator-page">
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
            <article class="generated-character">
              <header class="page-intro sheet-intro">
                <p class="eyebrow"><Link to="/characters">Characters</Link></p>
                <label class="sr-only" for="sheet-name">Name</label>
                <input
                  id="sheet-name"
                  class="sheet-name"
                  type="text"
                  autocomplete="off"
                  value={c().name}
                  onChange={(event) => rename(event.currentTarget.value)}
                />
              </header>

              <p class="character-summary">
                <For each={summaryParts(c())}>{(part) => (part.strong ? <strong>{part.text}</strong> : part.text)}</For>
              </p>

              <p class="sheet-hint">Tap the dice that fit to pick them, then roll.</p>

              <Section title="Character">
                <TextureLine label="Background" value={c().background} />
              </Section>

              <p class="group-title">What you have</p>
              {ratedSection("Actions", "actions")}
              {ratedSection("Traits", "traits")}
              {ratedSection("Training", "training")}
              {ratedSection("Bond", "bonds")}

              <Section title="Luck">
                <DieLine
                  name="Luck"
                  die={c().luck}
                  lostLabel="out of luck"
                  range={ranges.luck}
                  onStep={(direction) =>
                    update((s) => ({ ...s, luck: direction === "up" ? stepUp(s.luck, ranges.luck) : stepDown(s.luck, ranges.luck) }))
                  }
                />
              </Section>

              <p class="group-title">What has you</p>

              <Section title="Stress">
                <DieLine
                  name="Stress"
                  die={c().stress}
                  range={ranges.stress}
                  selected={isSelected({ group: "stress", index: 0 })}
                  onToggle={() => toggle({ group: "stress", index: 0 })}
                  onStep={(direction) =>
                    update((s) => ({
                      ...s,
                      stress: (direction === "up" ? stepUp(s.stress, ranges.stress) : stepDown(s.stress, ranges.stress)) as CharacterSheet["stress"],
                    }))
                  }
                />
              </Section>

              {ratedSection("Debt", "debts")}

              <Section title="Wounds">
                <div class="rated-line">
                  <span>Wounds</span>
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
              </Section>

              <Section title="Texture">
                <TextureLine label="Appearance" value={c().appearance} />
                <TextureLine label="Vice" value={c().vice} />
                <TextureLine label="Haven" value={c().haven} />
                <TextureLine label="Keepsake" value={c().keepsake} />
                <TextureLine label="Pocket Item" value={c().pocketItem} />
              </Section>

              <Show when={selected().length > 0 || roll()}>
                <RollTray
                  count={selected().length}
                  roll={roll()}
                  luck={c().luck}
                  onRoll={rollSelected}
                  onClear={() => setSelected([])}
                  onLuck={rollLuck}
                  onPay={pay}
                  onDone={() => setRoll(undefined)}
                />
              </Show>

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
            </article>
          )}
        </Show>
      </Show>
    </div>
  );
}

function RollTray(props: {
  count: number;
  roll?: RollState;
  luck: SheetDie;
  onRoll: () => void;
  onClear: () => void;
  onLuck: () => void;
  onPay: (ref: DieRef) => void;
  onDone: () => void;
}) {
  return (
    <aside class="roll-tray" aria-live="polite">
      <Show
        when={props.roll}
        fallback={
          <div class="roll-actions">
            <button type="button" class="command-primary" onClick={props.onRoll}>
              Roll {props.count} {props.count === 1 ? "die" : "dice"}
            </button>
            <button type="button" onClick={props.onClear}>Clear</button>
          </div>
        }
      >
        {(r) => {
          const top = () => highest(r().dice);
          const canPay = () => r().band === "cost" && !r().paid;
          return (
            <>
              <ul class="rolled-dice">
                <For each={r().dice}>
                  {(d) => (
                    <li classList={{ top: d.face === top() }}>
                      <span>{d.name.replace(/\.$/, "")}</span>
                      <span class="rolled-face">{d.face}</span>
                      <span class="rolled-die">{d.die}</span>
                    </li>
                  )}
                </For>
              </ul>
              <p class="roll-band">
                <strong>{bandText[r().band].title}.</strong> {bandText[r().band].text}
              </p>
              <Show when={r().luck}>
                {(l) => (
                  <p class="roll-note">
                    Luck {l().die} rolled {l().face}: {l().face >= 4 ? "up" : "down"} one band.{" "}
                    {l().after === "lost" ? "You're out of luck." : `Luck steps down to ${l().after}.`}
                  </p>
                )}
              </Show>
              <Show when={r().paid}>{(note) => <p class="roll-note">{note()}</p>}</Show>
              <Show when={canPay()}>
                <div class="roll-actions">
                  <span class="roll-label">Pay with</span>
                  <For each={r().dice}>
                    {(d) => (
                      <button type="button" onClick={() => props.onPay(d)}>
                        {d.name.replace(/\.$/, "")} {d.die}
                      </button>
                    )}
                  </For>
                </div>
              </Show>
              <div class="roll-actions">
                <Show when={!r().luck && !r().paid && props.luck !== "lost"}>
                  <button type="button" onClick={props.onLuck}>Roll Luck {props.luck}</button>
                </Show>
                <button type="button" class="command-primary" onClick={props.onDone}>
                  {canPay() ? "Leave It" : "Done"}
                </button>
              </div>
            </>
          );
        }}
      </Show>
    </aside>
  );
}

function DieLine(props: {
  name: string;
  die: SheetDie;
  range: DieRange;
  lostLabel?: string;
  onStep: (direction: "up" | "down") => void;
  selected?: boolean;
  onToggle?: () => void;
}) {
  const lost = () => props.die === "lost";
  return (
    <div class="rated-line die-line" classList={{ lost: lost(), selected: props.selected }}>
      <Show when={props.onToggle} fallback={<span class="die-name">{props.name}</span>}>
        <button
          type="button"
          class="die-name die-select"
          aria-pressed={!!props.selected}
          disabled={lost()}
          onClick={() => props.onToggle?.()}
        >
          {props.name}
        </button>
      </Show>
      <span class="die-controls">
        <button type="button" disabled={!canStepDown(props.die, props.range)} onClick={() => props.onStep("down")}>
          −<span class="sr-only"> Step {props.name} down</span>
        </button>
        <strong>{lost() ? (props.lostLabel ?? "lost") : props.die}</strong>
        <button type="button" disabled={!canStepUp(props.die)} onClick={() => props.onStep("up")}>
          +<span class="sr-only"> Step {props.name} up</span>
        </button>
      </span>
    </div>
  );
}

function TextureLine(props: { label: string; value: string }) {
  return (
    <div class="texture-line">
      <div>
        <span class="texture-label">{props.label}</span>
        <span>{props.value}</span>
      </div>
    </div>
  );
}
