/* apps/pile-designer/ui/drawings.js — pile section and pile elevation drawings. */
/* ============================================================
   SVG GRAPHICS
============================================================ */
function PileSection({
  r
}) {
  // Cross-section as concentric circles via parametric scatter, equal-axis.
  // Cased-zone cross-section: drawn at the NOMINAL casing OD (= ID + 2t). The
  // bond-zone hole d_h (which may differ, below the tip) is not this section.
  const odNom = r.axial.ID + 2 * r.axial.tc;
  const odR = odNom / 2;
  const idR = r.axial.ID / 2;
  const odrR = r.axial.OD_r / 2;
  const barR = Math.sqrt(r.axial.Ab / PI);
  const circle = rad => {
    const t = Array.from({
      length: 80
    }, (_, i) => i / 79 * 2 * PI);
    return {
      x: t.map(a => rad * Math.cos(a)),
      y: t.map(a => rad * Math.sin(a))
    };
  };
  const dh = circle(odR),
    id = circle(idR),
    bar = circle(barR);
  const data = [{
    ...dh,
    mode: "lines",
    fill: "toself",
    fillcolor: "rgba(155,176,192,0.35)",
    line: {
      color: C.blueprint,
      width: 1
    },
    hoverinfo: "text",
    text: `cased zone \u2014 casing OD ${fmt(odNom, 3)} in` + (Math.abs(r.geo.dh - odNom) > 1e-6 ? ` (bond-zone hole below tip d\u2095 = ${fmt(r.geo.dh, 3)} in)` : ``),
    name: "grout"
  }, {
    ...circle(odrR),
    mode: "lines",
    line: {
      color: C.blueprint2,
      width: 6
    },
    hoverinfo: "text",
    text: `casing OD ${fmt(odNom, 3)} in, t ${fmt(r.axial.tc, 3)} in`,
    name: "casing"
  }, {
    ...id,
    mode: "lines",
    fill: "toself",
    fillcolor: "#dfe7ec",
    line: {
      color: C.blueprint,
      width: 0.8
    },
    hoverinfo: "text",
    text: `grout core ⌀ ${fmt(r.axial.ID, 2)} in`,
    name: "core"
  }, {
    ...bar,
    mode: "lines",
    fill: "toself",
    fillcolor: C.accent,
    line: {
      color: "#7a3a18",
      width: 1
    },
    hoverinfo: "text",
    text: `central bar Ab ${fmt(r.axial.Ab, 2)} in²`,
    name: "bar"
  }];
  const layout = baseLayout({
    height: 240,
    margin: {
      l: 10,
      r: 10,
      t: 10,
      b: 10
    },
    xaxis: {
      visible: false,
      scaleanchor: "y",
      scaleratio: 1,
      range: [-odR * 1.15, odR * 1.15]
    },
    yaxis: {
      visible: false,
      range: [-odR * 1.15, odR * 1.15]
    }
  });
  return /*#__PURE__*/React.createElement(Plot, {
    data: data,
    layout: layout,
    height: 240
  });
}
function PileElevation({
  r,
  I
}) {
  // ---- INTEGRAL ABUTMENT elevation: single vertical H-pile, abutment cap, crushed-stone trench ----
  if (I.pileType === "iab") {
    const b = r.iab;
    const Lf = b ? b.Lf : 20;
    const pileLen = b ? (b.Ldes > 0 ? b.Ldes : b.reqLength) : 30;   // PDA-IAB3: designed length when entered
    const scour = (I.iabTier2 && I.iabScourDepth > 0) ? I.iabScourDepth : 0;
    const capH = 3, trench = 3, embed = 2;
    const totalDepth = pileLen + Math.max(3, pileLen * 0.08);
    const xHalf = 10;
    const shapes = [], annot = [];
    const soilCol = b && /Clay/.test(b.soil.name) ? "rgba(150,175,180,0.4)" : "rgba(214,196,140,0.4)";
    shapes.push({ type: "rect", x0: -xHalf, x1: xHalf, y0: -totalDepth, y1: 0, fillcolor: soilCol, line: { width: 0 }, layer: "below" });
    shapes.push({ type: "rect", x0: -2.2, x1: 2.2, y0: -trench, y1: 0, fillcolor: "rgba(120,120,120,0.28)", line: { color: "#888", width: 0.6, dash: "dot" } });
    shapes.push({ type: "line", x0: -xHalf, x1: xHalf, y0: 0, y1: 0, line: { color: C.blueprint, width: 2 } });
    if (scour > 0) {
      shapes.push({ type: "rect", x0: -xHalf, x1: xHalf, y0: -scour, y1: 0, fillcolor: "rgba(42,130,201,0.14)", line: { color: C.water, width: 0.8, dash: "dash" } });
      annot.push({ x: xHalf - 0.3, y: -scour / 2, text: "scour " + fmt(scour, 1) + "'", showarrow: false, font: { color: C.water, size: 8, family: PLOT_FONT }, xanchor: "right" });
    }
    shapes.push({ type: "rect", x0: -3.6, x1: 3.6, y0: 0, y1: capH, fillcolor: C.blueprint, line: { width: 0 } });
    shapes.push({ type: "rect", x0: -0.7, x1: 0.7, y0: -pileLen, y1: embed, fillcolor: C.blueprint2, line: { color: C.blueprint, width: 1 } });
    if (Lf < pileLen) {
      shapes.push({ type: "line", x0: -4, x1: 4, y0: -Lf, y1: -Lf, line: { color: C.accent, width: 1, dash: "dash" } });
      annot.push({ x: 4.2, y: -Lf, text: "L_f = " + fmt(Lf, 0) + "'", showarrow: false, font: { color: C.accent, size: 8, family: PLOT_FONT }, xanchor: "left", yanchor: "middle" });
    }
    annot.push({ x: 0, y: capH / 2, text: "ABUTMENT", showarrow: false, font: { color: "#fff", size: 8, family: PLOT_FONT }, yanchor: "middle" });
    annot.push({ x: 9.5, y: 0, text: "grade", showarrow: false, font: { color: C.blueprint, size: 7.5, family: PLOT_FONT }, xanchor: "right", yanchor: "bottom" });
    annot.push({ x: 2.4, y: -trench / 2, text: "crushed stone", showarrow: false, font: { color: "#666", size: 7, family: PLOT_FONT }, xanchor: "left" });
    annot.push({ x: 0, y: -pileLen * 0.55, text: b ? b.sect.label : "HP", showarrow: false, font: { color: "#fff", size: 7.5, family: PLOT_FONT }, textangle: 90, yanchor: "middle" });
    annot.push({ x: -0.9, y: -pileLen, text: "tip " + fmt(pileLen, 0) + "'", showarrow: false, font: { color: C.blueprint, size: 7.5, family: PLOT_FONT }, xanchor: "right", yanchor: "top" });
    if (b) annot.push({ x: -xHalf + 0.3, y: -totalDepth * 0.5, text: b.soil.name, showarrow: false, font: { color: "#5a6b52", size: 7.5, family: PLOT_FONT }, xanchor: "left" });
    annot.push({ x: 0, y: capH + 0.5, text: "webs \u2225 abutment \u2192 weak-axis bending", showarrow: false, font: { color: C.blueprint2, size: 7, family: PLOT_FONT }, yanchor: "bottom" });
    const data = [{ x: [0], y: [-pileLen], mode: "markers", marker: { size: 0.1, color: "rgba(0,0,0,0)" }, hoverinfo: "skip" }];
    const layout = baseLayout({
      height: 360, width: 300, autosize: false,
      margin: { l: 10, r: 40, t: 16, b: 24 },
      shapes, annotations: annot,
      xaxis: { visible: false, range: [-11, 11], fixedrange: true },
      yaxis: { title: { text: "depth (ft)", font: { size: 10 } }, range: [-totalDepth, capH + 1.5], gridcolor: C.grid, zeroline: false, fixedrange: true }
    });
    return /*#__PURE__*/React.createElement(Plot, { data: data, layout: layout, height: 360 });
  }
  // ---- H-PILE elevation: steel section driven to embedment, soil layers, bearing toe ----
  if (I.pileType === "hpile") {
    const hs = r.hpileStruct, g = r.hpileGeo;
    const stick = Math.max(I.solverFree || 0, 0);          // stickup above grade (ft)
    const embedLen = Math.max((I.solverLembed || 30), 1);  // embedded length below grade (ft)
    const toe = embedLen;                                   // depth (ft) grade→toe
    const totalDepth = toe + Math.max(4, toe * 0.10);
    const capH = 1.5, capBot = stick, capTop = capBot + capH;
    const wSect = 1.6;                                       // half plan-width of drawn section
    const xHalf = 12;
    const shapes = [], annot = [];
    // --- soil layers (colored by static type), full width ---
    const soilCols = { sand: "rgba(214,196,140,0.45)", silt: "rgba(180,190,150,0.45)", clay: "rgba(150,175,180,0.45)" };
    const layers = (Array.isArray(I.soilLayers) ? I.soilLayers : []).slice().sort((a, b) => a.topDepth - b.topDepth);
    if (layers.length) {
      for (let i = 0; i < layers.length; i++) {
        const ly = layers[i];
        const top = Math.max(ly.topDepth, 0);
        const bot = (i + 1 < layers.length) ? Math.max(layers[i + 1].topDepth, 0) : totalDepth;
        const st = ly.staticType || ((ly.type === "clay" || ly.type === "stiffclay") ? "clay" : "sand");
        shapes.push({ type: "rect", x0: -xHalf, x1: xHalf, y0: -bot, y1: -top, fillcolor: soilCols[st] || soilCols.sand, line: { width: 0 }, layer: "below" });
        if (bot - top > totalDepth * 0.06) annot.push({ x: -xHalf + 0.3, y: -(top + bot) / 2, text: st + (ly.N60 != null && st !== "clay" ? " N=" + fmt(ly.N60, 0) : "") + (ly.Su != null && st === "clay" ? " Su=" + fmt(ly.Su, 1) : ""), showarrow: false, font: { color: "#5a6b52", size: 7.5, family: PLOT_FONT }, xanchor: "left", yanchor: "middle" });
      }
    } else {
      shapes.push({ type: "rect", x0: -xHalf, x1: xHalf, y0: -totalDepth, y1: 0, fillcolor: C.soil, line: { width: 0 }, layer: "below" });
    }
    // grade line
    shapes.push({ type: "line", x0: -xHalf, x1: xHalf, y0: 0, y1: 0, line: { color: C.blueprint, width: 2 } });
    // bearing (toe) stratum highlight: 2×D band around the toe
    const Dft = Math.max(I.hpD, I.hpBf) / 12;
    shapes.push({ type: "rect", x0: -xHalf, x1: xHalf, y0: -toe, y1: -Math.max(toe - 2 * Dft, 0), fillcolor: "rgba(47,125,79,0.12)", line: { color: "rgba(47,125,79,0.5)", width: 0.8, dash: "dot" } });
    // --- H-section drawn as an I-beam profile (two flanges + web), from cap to toe ---
    // web
    shapes.push({ type: "rect", x0: -0.28, x1: 0.28, y0: -toe, y1: capBot, fillcolor: C.blueprint2, line: { width: 0 } });
    // flanges (left/right verticals to hint the H/I profile)
    shapes.push({ type: "rect", x0: -wSect, x1: -wSect + 0.42, y0: -toe, y1: capBot, fillcolor: C.blueprint2, line: { width: 0 } });
    shapes.push({ type: "rect", x0: wSect - 0.42, x1: wSect, y0: -toe, y1: capBot, fillcolor: C.blueprint2, line: { width: 0 } });
    // top & bottom flange cross-bars (visual I-cap at head and toe)
    shapes.push({ type: "rect", x0: -wSect, x1: wSect, y0: capBot - 0.15, y1: capBot, fillcolor: C.blueprint2, line: { width: 0 } });
    shapes.push({ type: "rect", x0: -wSect, x1: wSect, y0: -toe, y1: -toe + 0.15, fillcolor: C.blueprint2, line: { width: 0 } });
    // cap
    shapes.push({ type: "rect", x0: -3.6, x1: 3.6, y0: capBot, y1: capTop, fillcolor: C.blueprint, line: { width: 0 } });
    // cap embedment stub (section extends up into cap)
    const capEmbed_ft = (I.hpCapEmbed || 0) / 12;
    if (capEmbed_ft > 0) {
      shapes.push({ type: "rect", x0: -wSect, x1: wSect, y0: capBot, y1: Math.min(capBot + capEmbed_ft, capTop), fillcolor: "rgba(201,98,46,0.35)", line: { color: C.accent, width: 1 } });
    }
    // dimension lines (right side): stickup, embedment
    const xDim = 5.0;
    if (stick > 0) shapes.push({ type: "line", x0: xDim, x1: xDim, y0: 0, y1: capBot, line: { color: C.accent, width: 0.8 } });
    shapes.push({ type: "line", x0: xDim, x1: xDim, y0: 0, y1: -toe, line: { color: C.blueprint2, width: 0.8 } });
    // annotations
    annot.push({ x: 0, y: (capTop + capBot) / 2, text: "CAP", showarrow: false, font: { color: "#fff", size: 9, family: PLOT_FONT }, yanchor: "middle" });
    annot.push({ x: 11.5, y: 0, text: "grade", showarrow: false, font: { color: C.blueprint, size: 7.5, family: PLOT_FONT }, xanchor: "right", yanchor: "bottom" });
    annot.push({ x: xDim + 0.12, y: -toe / 2, text: `L<sub>embed</sub> = ${fmt(embedLen, 0)} ft`, showarrow: false, font: { color: C.blueprint2, size: 9, family: PLOT_FONT }, xanchor: "left", textangle: 90 });
    if (stick > 0) annot.push({ x: xDim + 0.12, y: capBot / 2, text: `stickup ${fmt(stick, 1)}'`, showarrow: false, font: { color: C.accent, size: 8, family: PLOT_FONT }, xanchor: "left" });
    annot.push({ x: -wSect - 0.2, y: -toe, text: `toe ${fmt(toe, 1)}'`, showarrow: false, font: { color: C.blueprint, size: 7.5, family: PLOT_FONT }, xanchor: "right", yanchor: "top" });
    annot.push({ x: xHalf - 0.3, y: -(toe - Dft), text: "bearing stratum", showarrow: false, font: { color: "#2f7d4f", size: 7.5, family: PLOT_FONT }, xanchor: "right", yanchor: "middle" });
    if ((I.hpCapEmbed || 0) > 0) annot.push({ x: wSect + 0.15, y: capBot + Math.min(capEmbed_ft, capTop - capBot) / 2, text: `embed ${fmt(I.hpCapEmbed || 0, 0)}"`, showarrow: false, font: { color: C.accent, size: 7.5, family: PLOT_FONT }, xanchor: "left" });
    // section label
    annot.push({ x: 0, y: -toe * 0.5, text: `HP ${fmt(I.hpD, 1)}\u00d7${fmt(I.hpBf, 1)}`, showarrow: false, font: { color: "#fff", size: 7.5, family: PLOT_FONT }, textangle: 90, yanchor: "middle" });
    const data = [{ x: [0], y: [-toe], mode: "markers", marker: { color: C.accent, size: 1 }, hoverinfo: "skip" }];
    const layout = baseLayout({
      height: 360, width: 272, autosize: false,
      margin: { l: 10, r: 12, t: 10, b: 24 },
      shapes, annotations: annot,
      xaxis: { visible: false, range: [-12, 12], fixedrange: true },
      yaxis: { title: { text: "depth (ft)", font: { size: 10 } }, range: [-totalDepth, capTop + 0.5], gridcolor: C.grid, zeroline: false, fixedrange: true }
    });
    return /*#__PURE__*/React.createElement(Plot, { data: data, layout: layout, height: 360 });
  }

  // Proper longitudinal stack (depth positive downward, plotted negative):
  //   cap -> cased length (head to casing tip) ; casing tip plunges L_plunge
  //   into the top of the bond zone ; bond length = grout-to-ground transfer.
  const g = r.geo;
  const Lc = g.L_cased,
    Lp = g.L_plunge,
    Lb = g.L_bond;
  const topBond = g.topOfBond; // depth to top of bond zone
  const tip = g.casingTip; // depth to casing tip
  const toe = g.bondBottom; // depth to pile toe
  const totalDepth = toe + Math.max(4, toe * 0.08);
  const wCase = 1.4; // half-width casing
  const wHole = 2.1; // half-width drill hole / bond
  // Stickup (ft): head/cap sits this far ABOVE grade. Default 0 = cap bottom at grade.
  const stick = Math.max(I.solverFree || 0, 0);
  const capH = 1.5;               // cap thickness drawn (ft)
  const capBot = stick;           // cap bottom = grade + stickup (0 => at grade)
  const capTop = capBot + capH;   // cap top

  const shapes = [];
  const xHalf = 12; // x-axis half-range; pile stays narrow & centered, soil fills width
  // soil
  shapes.push({
    type: "rect",
    x0: -xHalf,
    x1: xHalf,
    y0: -totalDepth,
    y1: 0,
    fillcolor: C.soil,
    line: {
      width: 0
    },
    layer: "below"
  });
  shapes.push({
    type: "line",
    x0: -xHalf,
    x1: xHalf,
    y0: 0,
    y1: 0,
    line: {
      color: C.blueprint,
      width: 2
    }
  });
  // bond zone (grout-to-ground) drill hole column: from top of bond to toe
  shapes.push({
    type: "rect",
    x0: -wHole,
    x1: wHole,
    y0: -toe,
    y1: -topBond,
    fillcolor: "rgba(155,176,192,0.45)",
    line: {
      color: C.blueprint,
      width: 0.8
    }
  });
  // casing: from cap down to casing tip (includes plunge overlap into bond zone)
  shapes.push({
    type: "rect",
    x0: -wCase,
    x1: wCase,
    y0: -tip,
    y1: capBot,
    fillcolor: C.blueprint2,
    line: {
      width: 0
    }
  });
  // plunge overlap highlight (casing within bond zone)
  if (Lp > 0) {
    shapes.push({
      type: "rect",
      x0: -wHole,
      x1: wHole,
      y0: -tip,
      y1: -topBond,
      fillcolor: "rgba(201,98,46,0.16)",
      line: {
        color: C.accent,
        width: 1,
        dash: "dot"
      }
    });
  }
  // central bar (full length, accent line)
  shapes.push({
    type: "line",
    x0: 0,
    x1: 0,
    y0: capBot,
    y1: -toe,
    line: {
      color: C.accent,
      width: 2
    }
  });
  // cap
  shapes.push({
    type: "rect",
    x0: -3.6,
    x1: 3.6,
    y0: capBot,
    y1: capTop,
    fillcolor: C.blueprint,
    line: {
      width: 0
    }
  });
  // cap embedment: the casing extends UP into the cap by capEmbed (inches -> ft).
  // Drawn as a highlighted casing stub inside the cap footprint.
  const capEmbed_ft = (I.capEmbed || 0) / 12;
  if (capEmbed_ft > 0) {
    shapes.push({
      type: "rect",
      x0: -wCase,
      x1: wCase,
      y0: capBot,
      y1: Math.min(capBot + capEmbed_ft, capTop),
      fillcolor: "rgba(201,98,46,0.35)",
      line: { color: C.accent, width: 1 }
    });
  }

  // dimension brackets on the right
  const xCase = 4.6,
    xBond = 6.4;
  function dimLine(x, y0d, y1d, color) {
    return {
      type: "line",
      x0: x,
      x1: x,
      y0: -y0d,
      y1: -y1d,
      line: {
        color,
        width: 0.8
      }
    };
  }
  shapes.push(dimLine(xCase, 0, tip, C.blueprint2)); // cased length (from grade to tip, visual)
  shapes.push(dimLine(xBond, tip, toe, C.accent)); // EFFECTIVE bond length: below casing tip to toe

  const annot = [{
    x: 0,
    y: (capTop + capBot) / 2,
    text: "CAP",
    showarrow: false,
    font: {
      color: "#fff",
      size: 9,
      family: PLOT_FONT
    },
    yanchor: "middle"
  }, {
    x: xCase + 0.12,
    y: -tip / 2,
    text: `L<sub>cased</sub> = ${fmt(Lc, 0)} ft`,
    showarrow: false,
    font: {
      color: C.blueprint2,
      size: 9,
      family: PLOT_FONT
    },
    xanchor: "left",
    textangle: 90
  }, {
    x: xBond + 0.12,
    y: -(tip + toe) / 2,
    text: `L<sub>b,eff</sub> = ${fmt(Math.max(Lb - Lp, 0), 0)} ft`,
    showarrow: false,
    font: {
      color: C.accent,
      size: 9,
      family: PLOT_FONT
    },
    xanchor: "left",
    textangle: 90
  }, {
    x: -wHole - 0.15,
    y: -(topBond + tip) / 2,
    text: `plunge ${fmt(Lp, 0)}'`,
    showarrow: false,
    font: {
      color: C.accent,
      size: 8,
      family: PLOT_FONT
    },
    xanchor: "right"
  }, {
    x: -wHole - 0.2,
    y: -topBond,
    text: "top of bond",
    showarrow: false,
    font: {
      color: C.blueprint,
      size: 7.5,
      family: PLOT_FONT
    },
    xanchor: "right",
    yanchor: "bottom"
  }, {
    x: -wHole - 0.2,
    y: -tip,
    text: "casing tip",
    showarrow: false,
    font: {
      color: C.blueprint2,
      size: 7.5,
      family: PLOT_FONT
    },
    xanchor: "right",
    yanchor: "top"
  }, {
    x: wCase + 0.15,
    y: capBot + Math.min((I.capEmbed || 0) / 12, capTop - capBot) / 2,
    text: (I.capEmbed || 0) > 0 ? `embed ${fmt(I.capEmbed || 0, 0)}"` : "",
    showarrow: false,
    font: { color: C.accent, size: 7.5, family: PLOT_FONT },
    xanchor: "left"
  }, {
    x: 11.5,
    y: 0,
    text: "grade",
    showarrow: false,
    font: { color: C.blueprint, size: 7.5, family: PLOT_FONT },
    xanchor: "right",
    yanchor: "bottom"
  }, {
    x: -wHole - 0.2,
    y: -toe,
    text: `toe ${fmt(toe, 1)}'`,
    showarrow: false,
    font: { color: C.blueprint, size: 7.5, family: PLOT_FONT },
    xanchor: "right",
    yanchor: "top"
  }];
  if (!g.geomValid) {
    annot.push({
      xref: "paper",
      x: 0.5,
      yref: "paper",
      y: 0.5,
      text: "⚠ geometry inconsistent<br>(plunge > bond, or cased < plunge)",
      showarrow: false,
      font: {
        color: C.no,
        size: 10,
        family: PLOT_FONT
      },
      align: "center",
      bgcolor: "rgba(255,255,255,0.85)"
    });
  }
  const data = [{
    x: [0],
    y: [-toe],
    mode: "markers",
    marker: {
      color: C.accent,
      size: 1
    },
    hoverinfo: "skip"
  }];
  const layout = baseLayout({
    height: 360,
    width: 272,
    autosize: false,
    margin: {
      l: 10,
      r: 12,
      t: 10,
      b: 24
    },
    shapes,
    annotations: annot,
    xaxis: {
      visible: false,
      range: [-12, 12],
      fixedrange: true
    },
    yaxis: {
      title: {
        text: "depth (ft)",
        font: {
          size: 10
        }
      },
      range: [-totalDepth, capTop + 0.5],
      gridcolor: C.grid,
      zeroline: false,
      fixedrange: true
    }
  });
  return /*#__PURE__*/React.createElement(Plot, {
    data: data,
    layout: layout,
    height: 360
  });
}
