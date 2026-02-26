# Global Rules
Purpose: maximize determinism, kill flake, preserve velocity.

## Build/Code
1. TypeScript ESM only; prefer small pure funcs + thin side-effect edges.
2. Validate all external input early; bound numerics; fail loud with actionable message.
3. Keep SQL parameterized (`$1...`); never string-interpolate user input.
4. Preserve idempotency of write paths; use `upsert`/`on conflict` for dedupe-able effects.
5. Avoid hidden global state; if singleton needed (pools/server), centralize lifecycle (`start/stop`).

## Change Discipline
1. Fix root cause, not symptom.
2. No behavioral change without verification update (test or invariant text).
3. Prefer smallest ring that can prove invariant; escalate only when dependency requires it.

## Anti-Patterns (reject)
1. New orchestration entrypoints outside `mise`.
2. Retry loops around already-durable workflow steps.
3. Port/env literals scattered across files (define once, consume many).
