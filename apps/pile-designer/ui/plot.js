/* apps/pile-designer/ui/plot.js — colours, chart layout and the chart component (Plotly). */
const C = {
  ink: "#11161c",
  blueprint: "#14304a",
  blueprint2: "#1c4f73",
  accent: "#c9622e",
  ok: "#2f7d4f",
  no: "#b23b3b",
  grid: "#d8dee4",
  soil: "#e7e0d2",
  water: "#2a82c9",
  grout: "#9bb0c0"
};
/* UI: raise every font size in a Plotly layout (axis titles, ticks,
   annotations, legend) to at least 9 px. Many plots used 7-8 px labels, which
   are unreadable on screen and on paper. Returns a copy; data untouched. */
function plotFontFloor(layout, min = 9) {
  const walk = (o, inFont) => {
    if (Array.isArray(o)) return o.map(v => walk(v, false));
    if (!o || typeof o !== "object") return o;
    const out = {};
    for (const k in o) {
      const v = o[k];
      if ((inFont || k === "tickfont") && k === "size" && typeof v === "number") out[k] = Math.max(v, min);
      else out[k] = walk(v, k === "font" || k === "tickfont" || k === "titlefont");
    }
    return out;
  };
  try { return walk(layout, false); } catch (e) { return layout; }
}
function baseLayout(over = {}) {
  return Object.assign({
    paper_bgcolor: "rgba(0,0,0,0)",
    plot_bgcolor: "rgba(0,0,0,0)",
    font: {
      family: PLOT_FONT,
      size: 11,
      color: C.blueprint
    },
    margin: {
      l: 48,
      r: 16,
      t: 28,
      b: 40
    },
    showlegend: false,
    hoverlabel: {
      font: {
        family: PLOT_FONT,
        size: 11
      },
      bgcolor: "#fff",
      bordercolor: C.blueprint
    },
    xaxis: {
      gridcolor: C.grid,
      zerolinecolor: "#b3bcc4",
      linecolor: C.blueprint,
      ticks: "outside",
      tickcolor: C.blueprint,
      titlefont: {
        size: 10
      }
    },
    yaxis: {
      gridcolor: C.grid,
      zerolinecolor: "#b3bcc4",
      linecolor: C.blueprint,
      ticks: "outside",
      tickcolor: C.blueprint,
      titlefont: {
        size: 10
      }
    }
  }, over);
}
// PDPL (2026-12-24): the tool bar shows on hover (zoom, pan, reset, PNG at 3x); before: no tool bar. Hidden in print.
const PLOT_CONFIG = {
  displayModeBar: "hover",
  modeBarButtonsToRemove: ["select2d", "lasso2d", "autoScale2d", "hoverClosestCartesian", "hoverCompareCartesian", "toggleSpikelines"],
  toImageButtonOptions: { format: "png", scale: 3, filename: "pile-designer-figure" },
  responsive: true,
  staticPlot: false,
  displaylogo: false
};
function Plot({
  data,
  layout,
  config,
  height = 300,
  title
}) {
  const ref = useRef(null), late = useRef(null);
  useEffect(() => {
    let cancelled = false;
    function draw() {
      if (cancelled || !ref.current || !window.Plotly) {
        if (!cancelled && !window.Plotly) return void setTimeout(draw, 120);
        return;
      }
      // PDSP: a chart on a hidden tab is drawn when the tab is shown (the ResizeObserver below); the charts of the print report always
      late.current = null; if (window.ResizeObserver && !ref.current.offsetParent && !ref.current.closest(".print-only")) { late.current = draw; return; }
      const sb = t => typeof t === "string" ? pdUni(t).replace(PD_SUB_RE, (q, a, b, c) => a + b + "<sub>" + c.replace(/[{}]/g, "") + "</sub>") : t;   // PDSB
      const lay = Array.isArray(layout.annotations) ? { ...layout, annotations: layout.annotations.map(a => a && a.text ? { ...a, text: sb(a.text) } : a) } : layout;
      window.Plotly.react(ref.current, data.map(t => t && t.name ? { ...t, name: sb(t.name) } : t), plotFontFloor(lay, ref.current.closest(".print-only") ? 9 : 10.5), Object.assign({}, PLOT_CONFIG, config));
    }
    draw();
    return () => {
      cancelled = true;
    };
  }, [JSON.stringify(data), JSON.stringify(layout)]);
  // PDPL: a plot drawn while its tab is hidden, or whose card changes width, takes the width of its card
  // (Plotly otherwise keeps its 700 px default and runs off the page)
  useEffect(() => {
    const el = ref.current; if (!el || !window.ResizeObserver) return;
    let w0 = 0, raf = 0;
    const ro = new ResizeObserver(() => { const w = el.clientWidth; if (w > 0 && late.current) late.current(); if (!(w > 0) || Math.abs(w - w0) < 1) return; w0 = w; cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => { const s = el._fullLayout; if (s && el.offsetParent && Math.abs(s.width - el.clientWidth) > 1) window.Plotly.Plots.resize(el); }); });
    ro.observe(el);
    return () => { ro.disconnect(); cancelAnimationFrame(raf); };
  }, []);
  useEffect(() => () => {
    if (ref.current && window.Plotly) window.Plotly.purge(ref.current);
  }, []);
  return /*#__PURE__*/React.createElement("div", null, title && /*#__PURE__*/React.createElement("div", {
    className: "text-[9px] font-mono-tech text-slate-400 uppercase tracking-wider text-center mb-1"
  }, title), /*#__PURE__*/React.createElement("div", {
    ref: ref,
    style: {
      width: "100%",
      height
    }
  }));
}

