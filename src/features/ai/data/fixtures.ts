/**
 * Recorded responses.
 *
 * A fixed prompt set with the drafts a model returned for them, so a demo
 * works with no key, no network and no quota. These are replayed, not
 * generated — and they go through exactly the same validation and repair as a
 * live response, so the recorded path cannot be more permissive than the real
 * one.
 */

import type { PanelDraft } from "./providers";

export interface Fixture {
  /** Every token must appear in the prompt for this fixture to match. */
  match: string[];
  draft: PanelDraft;
}

export const FIXTURES: Fixture[] = [
  {
    match: ["cpu"],
    // Deliberately kept: the brief's own example prompt names a field this
    // domain does not have. The repair layer turns it into a clarification
    // rather than a wrong panel.
    draft: { stream: "motor", field: "cpu usage" },
  },
  {
    match: ["battery", "temp"],
    draft: {
      title: "Battery temperature",
      viz: "timeseries",
      stream: "battery",
      field: "cell_temp_max_c",
      aggregation: "max",
      range: "6h",
    },
  },
  {
    match: ["temperature"],
    draft: {
      clarify: {
        question: "There are three temperatures in this fleet. Which one?",
        options: [
          { label: "Max cell temperature (battery)", stream: "battery", field: "cell_temp_max_c" },
          { label: "Motor temperature (motor)", stream: "motor", field: "motor_temp_c" },
          { label: "Controller temperature (motor)", stream: "motor", field: "controller_temp_c" },
        ],
      },
    },
  },
  {
    match: ["state of charge"],
    draft: { title: "State of charge", viz: "timeseries", stream: "battery", field: "soc_pct", aggregation: "avg" },
  },
  {
    match: ["soc", "model"],
    draft: {
      title: "SOC by model",
      viz: "bar",
      stream: "battery",
      field: "soc_pct",
      aggregation: "avg",
      groupBy: "model",
    },
  },
  {
    match: ["which", "devices"],
    draft: { title: "Devices by last reading", viz: "table", stream: "battery", field: "soc_pct", aggregation: "last" },
  },
  {
    match: ["speed"],
    draft: { title: "Speed", viz: "timeseries", stream: "vehicle", field: "speed_kmph", aggregation: "avg" },
  },
];
