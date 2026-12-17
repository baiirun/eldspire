import { Link, createFileRoute } from "@tanstack/solid-router";
import { For, Show, createSignal, onMount } from "solid-js";
import { savedCharacters, type CharacterSheet } from "@/lib/character-sheet";
import { sentence } from "@/lib/voidspire-generator";

export const Route = createFileRoute("/characters/")({
  head: () => ({ meta: [{ title: "Characters | Voidspire" }] }),
  component: CharacterList,
});

function CharacterList() {
  const [characters, setCharacters] = createSignal<CharacterSheet[]>();

  onMount(() => setCharacters(savedCharacters.list()));

  return (
    <div class="generator-page">
      <header class="page-intro">
        <h1>Characters</h1>
        <p class="dek">Everyone you've saved on this device.</p>
      </header>

      <div class="command-bar">
        <Link class="button-link command-primary" to="/generator">New Character</Link>
      </div>

      <Show when={characters()} fallback={<p>Loading…</p>}>
        {(list) => (
          <Show
            when={list().length > 0}
            fallback={<p>No saved characters yet. Make one in the <Link to="/generator">character generator</Link> and save it by name.</p>}
          >
            <ul class="character-list">
              <For each={list()}>
                {(c) => (
                  <li>
                    <Link to="/characters/$id" params={{ id: c.id }}>{c.name}</Link>
                    <span>{sentence(c.background)}</span>
                  </li>
                )}
              </For>
            </ul>
          </Show>
        )}
      </Show>
    </div>
  );
}
