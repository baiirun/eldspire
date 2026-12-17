# Voidspire

The Voidspire character generator (`void.eldspire.com`) and rules (`void.eldspire.com/rules`).

```bash
bun install
bun run dev
bun run test
bun run build
```

The rules live in `src/content/voidspire-rules.html`. The character tables live in `src/content/voidspire-traits-and-training.md` (d200 Traits and Training) and `src/content/voidspire-bonds-and-background.md` (d100 tables). Starting die sizes in `src/lib/voidspire-generator.ts` are placeholders.

## Deployment

Changes under `apps/void` on `master` are built and deployed to `void.eldspire.com` by Cloudflare Workers Builds.
