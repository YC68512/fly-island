export {
  addScenario,
  applyScenarioEverywhere,
  applyScenarioExtras,
  applyScenarioToSettings,
  loadScenarioData,
  MAX_SCENARIOS,
  removeScenario,
  SCENARIO_EXTRA_KEYS,
  SCENARIO_NAME_LIMIT,
  SCENARIOS_KEY,
} from "./storage.ts";
export type { Scenario, ScenarioData } from "./storage.ts";
export { useScenarioData } from "./useScenarioData";
