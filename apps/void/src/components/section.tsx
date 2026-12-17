import type { JSX } from "solid-js";

export function Section(props: { title: string; controls?: JSX.Element; children: JSX.Element }) {
  return (
    <section class="generator-section">
      <header>
        <h2>{props.title}</h2>
        {props.controls}
      </header>
      {props.children}
    </section>
  );
}
