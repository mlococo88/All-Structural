# Pending: Elastomeric / Bearing Assembly Design

Open items, decisions for the engineer and notes from other chats for `elastomeric_design_module.html`. Rules and format: [README.md](README.md).

## Tests failing on main (moved from PENDING.md §0)

- **Elastomeric / Bearing Assembly Design (`elastomeric_design_module.html`), since 2026-12-02 (commits e4f7764, 01de8bd):** `tests/smoke/edm-owner.mjs` fails at line 56, step "3. RIDOT, Method B": `assert.equal(r.w, 1)` gets 0. The warning text "RIDOT: Method A is required …" is still in the page (the owner-rule block near `if(S.method==="B"&&!isPlain())`), so either the smoke no longer drives the method input (`#inputPanel select[data-path="method"]`, moved with the Bearing Assembly layout?) or `isPlain()` / the owner state changed. Found by CI on PR #1818 (every smoke runs on a shared change); red on main too. Fix the page or the smoke in a bearing-tool PR and delete this line. (The companion registry-label failure, project-registry.test.mjs, was fixed in #1818.)

## Open

- **Elastomeric:** with the MassDOT 0.03 rad tolerance the default pad needs restraint per 14.7.5.4 (accepted as is); n not increased for cover layers (conservative).
  (2026-12-03: n now gets + ½ per qualifying cover layer, #1797/#1798; the 0.03 rad tolerance follows the owner selector.)

## Notes from other chats

<!-- Add new notes at the end of this list, one bullet each (format in README.md). -->
