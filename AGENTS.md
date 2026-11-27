<!-- LOVABLE:BEGIN -->

> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.

<!-- LOVABLE:END -->

## Project rules

- `src/lib/vision/calc.ts` maps personally chosen text sizes to platform settings. It must not infer visual acuity, blur or readability from a lens prescription. Why: a prescription alone cannot support those claims.
- Per-platform setting scales (text steps, scale percentages, base sizes) live only in `src/lib/vision/device-scales.ts`. Why: a wrong device value is corrected in one place.
- Saved prescriptions and device settings go through authenticated server functions in `src/lib/vision.functions.ts`, which validate every write and scope it to the caller. Why: database rules alone do not enforce form validation.
- Signed-in pages sit under `src/routes/_authenticated/`, whose layout sets `ssr: false` and checks the session in `beforeLoad`. Why: the server cannot see the browser-held session.
- Design tokens (paper/ink/teal, Atkinson Hyperlegible body, Instrument Serif headings) are defined in `src/styles.css`; base text is 17px and controls are at least 40px tall. Why: the audience has imperfect vision.

- Account state is shared through one root AuthProvider; invalidate routes only for identity transitions. Why: competing subscribers and token-refresh invalidation cause stale account controls and repeated protected requests.
- Google sign-in uses the generated Lovable OAuth helper with a public same-origin return URL; existing auth state handles post-session navigation. Why: managed OAuth supports both preview popups and published redirects without premature protected-route access.
- Private account names and avatars live in `public.profiles`, with owner-only read/update policies and an auth signup trigger plus an existing-user backfill. Why: all sign-in methods get a profile without exposing personal data to other users.
