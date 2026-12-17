# Fix log: Suspension Bridge Deflection Theory

`Suspension Bridge Deflection Theory.html`. Entry format: [README.md](README.md).

## 2026-12-17 — PR #2096: https://github.com/mlococo88/All-Structural/pull/2096 (claude/suspension-deflection-theory, new tool)

New tool. One main cable and the stiffening truss it carries (2D), three spans (side spans suspended or not), backstays.

- **Engine** (inline script between `/* SUS-ENGINE-BEGIN */` and `/* SUS-ENGINE-END */`, no DOM):
  - `susGeom`: H_w = wL²/8f; side-span sag f₁ = f(L₁/L)² (same w and H); chord-area truss I = A_t·A_b/(A_t + A_b)·(12d)²; L_s = Σ∫sec³φ dx and L_t = Σ∫sec²φ dx (Simpson) over all spans and backstays.
  - `susSolve` (deflection theory): per span M″ − c²M = −(p − h·k), c² = H/EI, M = 0 at the span ends; closed-form Green's function in exponential form (`susG`, no overflow up to cL ≈ 700); v = (M₀ − h·y − M)/H; h from the cable-length condition h·L_s/(E_c·A_c) + ω·Δt·L_t = Σ k∫v dx, iterated with H = H_w + h.
  - `susElastic`: first-order (elastic) theory, M = M₀ − h·y, deflections from EI, same cable-length condition, for comparison.
  - `susILctx` / `susIL` / `susEnvAt` / `susEnvelope`: linearized influence lines (H fixed: H_w, or H_w + h with the lane on every suspended span), lane on the positive / negative areas, truck scanned both ways (HL-93 rear spacing 14 ft and the maximum), HS20-44 lane with 18 / 26 kip; every governing moment placement re-solved by the full theory. Temperature ±Δt added with the sign that increases each effect.
  - `susHangerIL` / `susHanger`: hanger reaction influence line of the truss as a continuous beam on rigid hangers (three-moment equation, 12 spans), truck + lane, dead load w_d·s.
  - `susCable`: T = H·sec φ at the towers, midspan, side bents, backstays; DL and DL + max h (+ temperature).
- **Basis:** classical deflection theory (Melan; Steinman, A Practical Treatise on Suspension Bridges, 1929; Timoshenko 1930 for the cable-length condition). Live load AASHTO LRFD 10th Ed. (2024) 3.6.1.2 (HL-93), 3.6.1.3.1 (lane on like-sign areas), 3.6.2.1 (IM on the truck); or AASHTO Standard Spec. 3.7.6 HS20-44 lane loading.
- **Check cases** (tests/engine/sus-deflection.test.mjs): H_w = 9.6 × 2000²/(8 × 200) = 24,000 kip; f₁ = 28.125 ft; I = 4.5×10⁶ in⁴; Green's function against a finite-difference solve and sinh(7)sinh(3)/(0.01 sinh 10); full-span uniform load on an inextensible cable gives h = pL²/8f = 1,600 kip and M ≈ 0; elastic theory, midspan point load: h = 25PL/128f = 195.3 kip, M = PL/4 − h·f = 10,937.5 kip-ft; deflection theory → elastic theory for a very stiff truss; influence lines equal the H-fixed solution; hanger reaction line = 1.0 at the hanger, area = s.
- **How verified:** `node tests/engine/run.mjs sus-deflection` (10 passed); every output tab opened headless (HL-93, HS20, side spans not suspended, temperature) with no page errors; screenshots checked.
- **Saved data:** new keys `susbridge.v1.model`, `susbridge.v1.ui`.
- **Open items:** see `pending/Suspension Bridge Deflection Theory.md`.
