# Voidspire

The Voidspire rules deployed at `void.eldspire.com/rules`.

```bash
bun install
bun run dev
bun run test
bun run build
```

The rules live in `src/content/voidspire-rules.html`.

## Deployment

Changes under `apps/void` on `master` are built and deployed to `void.eldspire.com` by Cloudflare Workers Builds.
