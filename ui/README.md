# Plectrify UI

The Plectrify interface: **Svelte 5 + TypeScript + TailwindCSS**. It runs inside the
native app's web view, or alone in a browser against a mock engine. Both talk to the
same `EngineBridge` interface.

```sh
pnpm install
pnpm dev      # http://localhost:5273
pnpm build    # static assets in dist/ (the ship path)
pnpm check    # svelte-check type check
pnpm format   # format Svelte, TypeScript, CSS, and Tailwind classes
pnpm format:check # verify formatting without changing files
```

Prettier runs automatically on save in VS Code when the recommended extension
is installed. Tailwind utility classes are sorted using the project's Tailwind
v4 stylesheet; long Tailwind strings are soft-wrapped at 100 columns in Svelte
files so they remain readable without changing their runtime value.

## Layout

- `src/lib/engine/`: `EngineBridge.ts` (the contract), `JuceEngine.ts` (the real engine),
  `MockEngine.ts` (the browser one) and the pure rules, each with its test.
- `src/features/`: one folder per part of the interface, such as `rack/`, `module/` and `status/`.
- `src/lib/components/`: shared controls.

The architecture is described in [AGENTS.md](../AGENTS.md#architecture).
