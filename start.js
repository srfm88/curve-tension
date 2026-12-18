// Copyright (C) 2026 srfm
// SPDX-License-Identifier: GPL-3.0-or-later
// This program is free software: you can redistribute it and/or modify it under
// the terms of the GNU General Public License as published by the Free Software
// Foundation, either version 3 of the License, or (at your option) any later
// version. It is distributed WITHOUT ANY WARRANTY. See the LICENSE file.

// Curve Tension: a Fontra plugin
// Shows and sets the handle tension (%) of selected curve segments.

import {
  getPt,
  handlesForTensions,
  segmentTensions,
  selectedSegments,
} from "./curve-math.js";

// Preset tensions for the 8 dots (percent). Change these as you like.
const PRESETS = [50, 55, 60, 65, 70, 75, 80, 85];
// Step for the minus / plus buttons (percent)
const STEP = 1;

// Works with older Fontra versions (plugin gets only the editor) and newer ones
// (plugin also gets "internals"). Nothing from "internals" is required.
export function start(editor, pluginPath) {
  const Panel = findPanelBaseClass();

  class FitCurvePanel extends Panel {
    identifier = "curve-tension";
    name = "Curve Tension";
    iconPath = `${pluginPath}/icon.svg`;

    static styles = `
      .fc-section { display: flex; flex-direction: column; gap: 0.8em; }
      .fc-title { font-weight: bold; }
      .fc-row { display: flex; align-items: center; justify-content: space-between; gap: 0.5em; }
      .fc-input {
        width: 5em; text-align: center; font-size: 1.1rem;
        background-color: var(--text-input-background-color);
        color: var(--text-input-foreground-color);
        border: 0.5px solid lightgray; border-radius: 0.3em; padding: 0.3em;
      }
      .fc-btn {
        cursor: pointer; border: none; background: none;
        color: inherit; font-size: 1.1rem; padding: 0.1em 0.3em;
      }
      .fc-dot {
        cursor: pointer; width: 0.9em; height: 0.9em; border-radius: 50%;
        border: 1px solid currentColor; background: none; padding: 0;
      }
      .fc-dot:hover, .fc-btn:hover { opacity: 0.6; }
      .fc-info { font-size: 0.85rem; opacity: 0.7; }
      .fc-disabled { opacity: 0.4; pointer-events: none; }
    `;

    constructor(editorController) {
      super(editorController);
      this.sceneController = editorController.sceneController;
      this.sceneController.sceneSettingsController.addKeyListener(
        ["selectedGlyphName", "selection", "fontLocationSourceMapped"],
        () => this.update()
      );
      this.sceneController.addCurrentGlyphChangeListener(() => this.update());
    }

    getContentElement() {
      this.input1 = html.createDomElement("input", { class: "fc-input", type: "text" });
      this.input2 = html.createDomElement("input", { class: "fc-input", type: "text" });
      this.input1.addEventListener("change", () => this.setFromInput(1));
      this.input2.addEventListener("change", () => this.setFromInput(2));

      const balance = html.createDomElement(
        "button",
        { class: "fc-btn", title: "Balance: give both handles the same tension" },
        ["⚖"]
      );
      balance.addEventListener("click", () => this.applyEdit("balance"));

      const minus = html.createDomElement(
        "button",
        { class: "fc-btn", title: `Both handles −${STEP} %` },
        ["−"]
      );
      minus.addEventListener("click", () => this.applyEdit("step", -STEP / 100));
      const plus = html.createDomElement(
        "button",
        { class: "fc-btn", title: `Both handles +${STEP} %` },
        ["+"]
      );
      plus.addEventListener("click", () => this.applyEdit("step", STEP / 100));

      const dots = PRESETS.map((value) => {
        const dot = html.createDomElement("button", {
          class: "fc-dot",
          title: `Set both handles to ${value} %`,
        });
        dot.addEventListener("click", () => this.applyEdit("set", value / 100));
        return dot;
      });

      this.info = html.div({ class: "fc-info" }, ["Select a curve segment"]);
      this.controls = html.div({ class: "fc-section" }, [
        html.div({ class: "fc-row" }, [this.input1, balance, this.input2]),
        html.div({ class: "fc-row" }, [minus, ...dots, plus]),
      ]);

      return html.div({ class: "panel" }, [
        html.div({ class: "panel-section fc-section" }, [
          html.div({ class: "fc-title" }, ["Curve Tension"]),
          this.controls,
          this.info,
        ]),
      ]);
    }

    async toggle(on) {
      if (on) {
        this.update();
      }
    }

    getCurrentPathAndSegments() {
      const positioned = this.sceneController.sceneModel.getSelectedPositionedGlyph();
      const path = positioned?.glyph?.path;
      if (!path) {
        return { path: null, segments: [] };
      }
      const { point: pointIndices } = parseSelection(this.sceneController.selection);
      return { path, segments: selectedSegments(path, pointIndices) };
    }

    update() {
      if (!this.input1) {
        return;
      }
      const { path, segments } = this.getCurrentPathAndSegments();
      const tensions = path
        ? segments
            .map((s) =>
              segmentTensions(getPt(path, s.i0), getPt(path, s.i1), getPt(path, s.i2), getPt(path, s.i3))
            )
            .filter(Boolean)
        : [];

      const enabled = tensions.length > 0;
      this.controls.classList.toggle("fc-disabled", !enabled);
      this.input1.value = enabled ? formatValues(tensions.map((t) => t.t1)) : "";
      this.input2.value = enabled ? formatValues(tensions.map((t) => t.t2)) : "";

      if (!segments.length) {
        this.info.textContent = "Select a curve segment (a handle, or both of its nodes).";
      } else if (!enabled) {
        this.info.textContent =
          "These handles don't meet (parallel or pointing away), so there is no percentage.";
      } else {
        const skipped = segments.length - tensions.length;
        this.info.textContent =
          `${tensions.length} segment${tensions.length > 1 ? "s" : ""} selected` +
          (skipped ? `, ${skipped} skipped (handles don't meet)` : "") +
          ". Changes apply to the source(s) you are editing.";
      }
    }

    setFromInput(which) {
      const input = which === 1 ? this.input1 : this.input2;
      const value = parseFloat(input.value.replace(",", ".").replace("%", ""));
      if (!isFinite(value) || value <= 0 || value > 200) {
        this.update();
        return;
      }
      this.applyEdit(which === 1 ? "set1" : "set2", value / 100);
    }

    async applyEdit(mode, value) {
      const { point: pointIndices } = parseSelection(this.sceneController.selection);
      if (!pointIndices?.length) {
        return;
      }
      await this.sceneController.editLayersAndRecordChanges((layerGlyphs) => {
        for (const layerGlyph of Object.values(layerGlyphs)) {
          const path = layerGlyph.path;
          for (const s of selectedSegments(path, pointIndices)) {
            const p0 = getPt(path, s.i0);
            const p3 = getPt(path, s.i3);
            const t = segmentTensions(p0, getPt(path, s.i1), getPt(path, s.i2), p3);
            if (!t) {
              continue;
            }
            let t1 = t.t1;
            let t2 = t.t2;
            if (mode === "balance") {
              t1 = t2 = (t.t1 + t.t2) / 2;
            } else if (mode === "set") {
              t1 = t2 = value;
            } else if (mode === "set1") {
              t1 = value;
            } else if (mode === "set2") {
              t2 = value;
            } else if (mode === "step") {
              t1 += value;
              t2 += value;
            }
            const { h1, h2 } = handlesForTensions(p0, p3, t.corner, t1, t2);
            path.setPointPosition(s.i1, h1.x, h1.y);
            path.setPointPosition(s.i2, h2.x, h2.y);
          }
        }
        return "Curve Tension";
      });
      this.update();
    }
  }

  if (!customElements.get("curve-tension-panel")) {
    customElements.define("curve-tension-panel", FitCurvePanel);
  }
  editor.addSidebarPanel(new FitCurvePanel(editor), "right");

  // Canvas display: dashed line between the handle tips plus both percentages,
  // for selected segments.
  registerLayer(editor, {
    identifier: "curve-tension.percentages",
    name: "Curve Tension: percentages",
    selectionFunc: (visContext) => visContext.glyphsBySelectionMode?.editing || [],
    userSwitchable: true,
    defaultOn: true,
    zIndex: 550,
    screenParameters: { fontSize: 10, strokeWidth: 1, dash: 4 },
    colors: { color: "#0A84FF", boxColor: "#FFFD" },
    colorsDarkMode: { color: "#64B5FF", boxColor: "#111D" },
    draw: ({ context, positionedGlyph, parameters, model }) => {
      const path = positionedGlyph.glyph.path;
      const { point: pointIndices } = parseSelection(model.selection || new Set());
      if (!path || !pointIndices?.length) {
        return;
      }
      context.font = `${parameters.fontSize}px fontra-ui-regular, sans-serif`;
      context.textAlign = "center";
      context.textBaseline = "middle";
      for (const s of selectedSegments(path, pointIndices)) {
        const p0 = getPt(path, s.i0);
        const h1 = getPt(path, s.i1);
        const h2 = getPt(path, s.i2);
        const p3 = getPt(path, s.i3);
        const t = segmentTensions(p0, h1, h2, p3);
        if (!t) {
          continue;
        }
        context.strokeStyle = parameters.color;
        context.lineWidth = parameters.strokeWidth;
        context.setLineDash([parameters.dash, parameters.dash]);
        context.beginPath();
        context.moveTo(h1.x, h1.y);
        context.lineTo(h2.x, h2.y);
        context.stroke();
        context.setLineDash([]);
        drawLabel(context, parameters, h1, `${Math.round(t.t1 * 100)} %`);
        drawLabel(context, parameters, h2, `${Math.round(t.t2 * 100)} %`);
      }
    },
  });
}

// ---- helpers that replace Fontra internals ----

function findPanelBaseClass() {
  // The base class of Fontra's built-in sidebar panels.
  for (const tag of ["panel-glyph-note", "panel-selection-info", "panel-transformation"]) {
    const cls = customElements.get(tag);
    if (cls) {
      return Object.getPrototypeOf(cls);
    }
  }
  throw new Error("Curve Tension: could not find Fontra's panel class");
}

const html = {
  createDomElement(tag, attrs = {}, children = []) {
    const el = document.createElement(tag);
    for (const [key, value] of Object.entries(attrs)) {
      el.setAttribute(key, value);
    }
    for (const child of children) {
      el.append(child);
    }
    return el;
  },
  div(attrs = {}, children = []) {
    return html.createDomElement("div", attrs, children);
  },
};

function parseSelection(selection) {
  // "point/12" -> { point: [12] }
  const result = {};
  for (const item of selection || []) {
    const [kind, index] = item.split("/");
    (result[kind] ??= []).push(Number(index));
  }
  for (const list of Object.values(result)) {
    list.sort((a, b) => a - b);
  }
  return result;
}

function registerLayer(editor, layerDef) {
  if (typeof editor.registerVisualizationLayerDefinition === "function") {
    // newer Fontra: also adds an on/off switch to the glyph display settings
    editor.registerVisualizationLayerDefinition(layerDef);
    return;
  }
  // older Fontra: add the layer directly
  const layers = editor.visualizationLayers;
  const defs = layers.definitions;
  let index = defs.findIndex((d) => layerDef.zIndex < d.zIndex);
  if (index < 0) {
    index = defs.length;
  }
  defs.splice(index, 0, layerDef);
  layers.toggle(layerDef.identifier, true);
  editor.canvasController?.requestUpdate();
}

function formatValues(values) {
  const rounded = values.map((v) => Math.round(v * 100));
  return rounded.every((v) => v === rounded[0]) ? `${rounded[0]} %` : "mixed";
}

function drawLabel(context, parameters, pt, text) {
  const pad = 0.3 * parameters.fontSize;
  const offset = 1.4 * parameters.fontSize;
  context.save();
  context.scale(1, -1);
  const w = context.measureText(text).width + 2 * pad;
  const h = 1.3 * parameters.fontSize;
  const x = pt.x;
  const y = -pt.y - offset;
  context.fillStyle = parameters.boxColor;
  context.fillRect(x - w / 2, y - h / 2, w, h);
  context.fillStyle = parameters.color;
  context.fillText(text, x, y);
  context.restore();
}
