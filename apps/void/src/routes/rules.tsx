import { createFileRoute } from "@tanstack/solid-router";
import rulesHtml from "../content/voidspire-rules.html?raw";

export const Route = createFileRoute("/rules")({
  head: () => ({ meta: [{ title: "Rules | Voidspire" }] }),
  component: RulesPage,
});

function RulesPage() {
  return <div innerHTML={rulesHtml} />;
}
