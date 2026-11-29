import { loadRecord, saveRecord, updateRecord } from "./storage";
import { todayKey } from "./daily";
import { addSolve, emptyStats, parseStats, STATS_KEY, type Solve } from "./stats";
import { GAME_IDS } from "../types/game";

export const loadStats = async () => parseStats(await loadRecord(STATS_KEY), GAME_IDS);

/** Counts a solve. Safe to call twice for the same puzzle. */
export const recordSolve = (solve: Solve) =>
  updateRecord(STATS_KEY, (current) =>
    addSolve(parseStats(current, GAME_IDS), solve, todayKey()),
  );

export const resetStats = () => saveRecord(STATS_KEY, emptyStats());
