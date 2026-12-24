# Changelog

## 1.0.4 — 2026-12-25

DSH 0.3 compatibility for the settings page. The host tools are unchanged.

- The settings page now reads the model catalogue from `remote.models.catalog()` on DSH 0.3, where
  `remote.session.modelCatalog()` no longer exists, and falls back to the old `session.modelCatalog()`
  on 0.2.x. The namespace is resolved with `ctx.get('remote.models')` rather than added to
  `inject`, so the bundle still starts on 0.2.x where that service is absent. On 0.3 the page used to
  stop at the error state with only a retry button.
- `engines.dsh` opened to `>=0.2.1-rc.1` (no upper bound), so the plugin installs on
  0.3.0-rc.5 and later without a profile exemption.

## 1.0.3 — 2026-12-09

- **New tool `switch_subagent_model`.** A subagent that is already running can be moved onto another
  provider or model without restarting it and without losing the work it has done. It answers to a
  name, a path or a session id. The change is written as a `model/selection` session event, so it
  lands on the subagent's next step rather than the next conversation — measured on a real child,
  whose second step already went out on the new provider with the reasoning level unchanged.
- **New optional argument `remap_to` on `subagent_route`.** `"provider/model"` to move the child onto
  right after it starts. Measured on a two-step task: step 1 still ran on the route named by
  `provider`/`model`, step 2 on the new one.
- A target that is not loaded is refused with `is not loaded right now, so its model cannot be
  switched`. A parked subagent is restored from its own `agentOptions` snapshot and a session event
  cannot change that snapshot, so the tool says so instead of reporting a move that did not happen.
- The allow-list now governs both tools, not only `subagent_route`.
- Wording corrected against what the host actually does. The description promised a `model changed`
  line in the conversation; that line is installed by the host but was not observed in a subagent,
  so the promise is gone. "Next turn" became "next step", which is what was measured.
- 37 unit tests and 13 client tests, all green.

## 1.0.2 — 2026-11-24

- The preflight description now matches what it actually rejects. Both the tool description and the
  comments say it catches a provider nothing is registered for and a reasoning level the model does
  not offer; they no longer claim that an unknown model id is caught. Catalogues are advisory, and
  an adapter such as the DeepSeek one accepts an id it never advertised and degrades instead of
  refusing — that was measured, not assumed. `list_routes` remains the way to check a model id
  before sending work to it.
- Adds `assets/icon-256.png` for storefronts that only accept a GitHub-hosted raster image. The
  `icon.svg` shipped in `package.json` is unchanged, so the in-app icon looks the same.
- 35 unit tests, all green.

## 1.0.1 — 2026-11-24

- `list_routes` no longer calls a model missing when only its catalogue is. Asking about one named
  model now goes to the provider itself: if the provider accepts the route, the model is shown with
  its reasoning levels and a note that the catalogue omitted it; if the provider refuses, the note
  carries the provider's own reason. A model list is a catalogue, not a permission list — adapters
  are free to accept ids they never advertise, and a hidden or not-yet-synced catalogue used to look
  like a dead route.
- The reasoning-level copy shared by both paths moved into one helper; behaviour is unchanged.
- 35 unit tests, all green.

## 1.0.0 — 2026-11-24

First release.

- `subagent_route` starts a subagent on a provider and model named in the call, in any
  conversation, including ones that already existed. The route is checked with a single
  `llm.resolveCallConfig()` before the child is created, so an unknown provider or an unsupported
  reasoning level fails immediately. A model id the catalog does not list is not refused on that
  basis: catalogs are advisory, and the DeepSeek adapter accepts such ids and degrades them.
- `list_routes` lists the providers and models this machine can reach, and reads one model's
  reasoning levels on request. A provider whose catalog cannot be read still appears, with a note
  instead of a model list.
- A settings page whose allow-list is ticked out of the live model catalogue, provider by
  provider, rather than typed in by hand. Empty means every configured route is allowed. A stored
  route the provider no longer offers stays listed so it can still be unticked, and a catalogue that
  cannot be read says why and offers a retry. There is no on/off switch: disable the plugin instead.
- When the route changes, the parent's reasoning level is not carried over — the new model may not
  have it. An explicit `reasoning_effort` always wins.
- The official `subagent` tool is untouched; no official file is patched and no event is written
  into user sessions.