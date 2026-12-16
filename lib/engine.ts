import { ensureMarketData, getQuote } from "./market";
import { ACTIONABLE_STATUSES, Db, evaluateAndPersist } from "./store";

/**
 * Price alerts fire once on a live quote and then close (enabled=false, triggeredAt set).
 * A fixture fallback price never fires an alert, and an alert that already closed is not
 * re-evaluated until the user re-arms it.
 */
export function evaluateAlerts(db: Db, nowIso = new Date().toISOString()): boolean {
  let changed = false;
  for (const a of db.alerts ?? []) {
    if (!a.enabled || a.triggeredAt) continue;
    const q = getQuote(a.instrumentId);
    if (!q || q.mode !== "LIVE") continue;
    const hit = a.condition === "above" ? q.ltp >= a.price : q.ltp <= a.price;
    if (!hit) continue;
    a.triggeredAt = nowIso;
    a.triggeredPrice = q.ltp;
    a.lastTriggeredAt = nowIso;
    a.enabled = false;
    changed = true;
  }
  return changed;
}

/**
 * Advance auto-tracked ideas on live quotes: entry touch -> ACTIVE, then targets T1..T3
 * and stop loss. TARGET_3 and STOPPED close the idea. Manual ideas are never touched.
 */
export function evaluateAutoTips(db: Db, nowIso = new Date().toISOString()): boolean {
  let changed = false;
  for (const tip of db.tips ?? []) {
    if ((tip.trackingMode ?? "manual") !== "auto") continue;
    if (!ACTIONABLE_STATUSES.includes(tip.status)) continue;
    const q = getQuote(tip.instrumentId);
    if (!q || q.mode !== "LIVE") continue;
    const ltp = q.ltp;
    const buy = tip.side === "BUY";
    const push = (type: "ENTRY" | "T1" | "T2" | "T3" | "SL", price: number, note: string) => {
      tip.events.push({ id: crypto.randomUUID(), type, at: nowIso, price, note });
    };

    let achieved = tip.status === "TARGET_2" ? 2 : tip.status === "TARGET_1" ? 1 : 0;
    if (tip.status === "PUBLISHED_WAIT_ENTRY") {
      const lo = Math.min(tip.entryMin, tip.entryMax);
      const hi = Math.max(tip.entryMin, tip.entryMax);
      if (!(ltp >= lo && ltp <= hi)) continue;
      tip.status = "ACTIVE";
      achieved = 0;
      push("ENTRY", ltp, `Entry zone touched at ₹${ltp}. Tracking started.`);
      changed = true;
    }

    if (tip.sl != null && Number.isFinite(tip.sl)) {
      const slHit = buy ? ltp <= tip.sl : ltp >= tip.sl;
      if (slHit) {
        tip.status = "STOPPED";
        push("SL", ltp, `Stop loss hit at ₹${tip.sl} (LTP ₹${ltp}). Idea closed.`);
        changed = true;
        continue;
      }
    }

    const types = ["T1", "T2", "T3"] as const;
    const statuses = ["TARGET_1", "TARGET_2", "TARGET_3"] as const;
    for (let i = achieved; i < Math.min(tip.targets.length, 3); i++) {
      const target = tip.targets[i];
      if (target == null || !Number.isFinite(target)) break;
      const hit = buy ? ltp >= target : ltp <= target;
      if (!hit) break;
      tip.status = statuses[i];
      push(types[i], target, `Target ${i + 1} hit at ₹${target} (LTP ₹${ltp}).${i === 2 ? " Idea closed." : ""}`);
      changed = true;
      if (i === 2) break;
    }
  }
  return changed;
}

let lastSync = 0;

/**
 * Refresh live quotes, then evaluate alerts and auto-tracked ideas once.
 * Safe to call from every market read: refreshes are cached and the DB is
 * written only when an alert or idea actually changed state.
 */
export async function syncMarketState(force = false): Promise<void> {
  try {
    await ensureMarketData(force);
  } catch {
    // Keep fixture fallback.
  }
  const now = Date.now();
  if (!force && now - lastSync < 12000) return;
  lastSync = now;
  try {
    await evaluateAndPersist((db) => {
      let changed = evaluateAlerts(db);
      if (evaluateAutoTips(db)) changed = true;
      return changed;
    });
  } catch {
    // A page read must not fail because the sync write failed.
  }
}
