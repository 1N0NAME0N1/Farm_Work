import {
  currency,
  dateText,
  oculusLabel,
  oreLabel,
  servicesOf,
  shrines,
  materials,
  monsterTasks,
  sortUpdatesChronologically,
} from "../constants/farming.js";

export const oculusRegion = {
  anemoculus: "Mondstadt",
  geoculus: "Liyue",
  electroculus: "Inazuma",
  dendroculus: "Sumeru",
  hydroculus: "Fontaine",
  pyroculus: "Natlan",
  cryoculus: "Snezhnaya",
  lunoculus: "Nod-Krai",
};

export const oculusRegionLabel = (type) =>
  oculusRegion[type] || oculusLabel(type);

export const messageableServicesOf = (job) =>
  servicesOf(job).filter((service) => service !== "account_care");

export const supportsCustomerMessage = (job) =>
  messageableServicesOf(job).length > 0;

const fmt = (value) => (Number(value) || 0).toLocaleString("th-TH");

const isSameEntry = (a, b) => {
  if (!a || !b) return false;
  if (a === b) return true;
  if (a._sequence != null && b._sequence != null) {
    return a._sequence === b._sequence;
  }
  return false;
};

const hasGemData = (entry) =>
  entry &&
  (entry.currencyStart != null ||
    entry.currencyEnd != null ||
    entry.rollsStart != null ||
    entry.rollsEnd != null ||
    entry.gemsEarned != null);

const hasOreData = (entry) =>
  Array.isArray(entry?.oreLogs) && entry.oreLogs.length > 0;

const hasOculusData = (entry) =>
  Array.isArray(entry?.oculusLogs) && entry.oculusLogs.length > 0;

const hasShrineData = (entry) =>
  Array.isArray(entry?.shrineLogs) && entry.shrineLogs.length > 0;

const hasMaterialData = (entry) => Array.isArray(entry?.materialLogs) && entry.materialLogs.length > 0;
const hasMonsterData = (entry) => Array.isArray(entry?.monsterLogs) && entry.monsterLogs.length > 0;

const hasQuestData = (entry) => entry?.questsCompleted != null;

export const entryHasMessageData = (job, entry) => {
  const services = messageableServicesOf(job);
  if (!services.length || !entry) return false;
  return services.some((service) => {
    if (service === "gem_farm") return hasGemData(entry);
    if (service === "ore_farm") return hasOreData(entry);
    if (service === "oculus_farm") return hasOculusData(entry);
    if (service === "shrine_upgrade") return hasShrineData(entry);
    if (service === "material_farm") return hasMaterialData(entry);
    if (service === "monster_farm") return hasMonsterData(entry);
    if (service === "world_quest" || service === "story_quest") {
      return hasQuestData(entry);
    }
    return false;
  });
};

function sliceUpTo(sortedUpdates, targetEntry) {
  if (!targetEntry) return sortedUpdates;
  const idx = sortedUpdates.findIndex((item) => isSameEntry(item, targetEntry));
  return idx >= 0 ? sortedUpdates.slice(0, idx + 1) : sortedUpdates;
}

function gemEarnedOf(entry) {
  if (entry?.gemsEarned != null && Number.isFinite(Number(entry.gemsEarned))) {
    return Number(entry.gemsEarned);
  }
  const cStart = Number(entry?.currencyStart) || 0;
  const cEnd = Number(entry?.currencyEnd) || 0;
  const rStart = Number(entry?.rollsStart) || 0;
  const rEnd = Number(entry?.rollsEnd) || 0;
  return cEnd - cStart + (rEnd - rStart) * 160;
}

function rollEarnedOf(entry) {
  if (
    entry?.rollsEarned != null &&
    Number.isFinite(Number(entry.rollsEarned))
  ) {
    return Number(entry.rollsEarned);
  }
  const rStart = Number(entry?.rollsStart) || 0;
  const rEnd = Number(entry?.rollsEnd) || 0;
  return rEnd - rStart;
}

export function buildCustomerMessageOptions(job) {
  const sorted = sortUpdatesChronologically(job?.updates || []);
  const options = [{ id: "latest", label: "สรุปวันล่าสุด (แนะนำ)", entry: null }];
  const dateTotals = {};
  const roundMap = new Map();
  for (const entry of sorted) {
    if (!entry.date) continue;
    dateTotals[entry.date] = (dateTotals[entry.date] || 0) + 1;
    roundMap.set(entry, dateTotals[entry.date]);
  }
  for (const entry of [...sorted].reverse()) {
    if (!entryHasMessageData(job, entry)) continue;
    const roundSuffix =
      dateTotals[entry.date] > 1 ? ` · ครั้งที่ ${roundMap.get(entry)}` : "";
    const id =
      entry._sequence != null
        ? `seq:${entry._sequence}`
        : `idx:${sorted.indexOf(entry)}`;
    options.push({
      id,
      label: `${dateText(entry.date)}${roundSuffix}`,
      entry,
    });
  }
  return options;
}

export function defaultCompletedFlag(job, targetEntry = null) {
  if (job?.status !== "completed") return false;
  if (!targetEntry) return true;
  const sorted = sortUpdatesChronologically(job?.updates || []);
  const last = sorted.at(-1);
  return isSameEntry(last, targetEntry);
}

export function buildCustomerMessage(job, options = {}) {
  const services = messageableServicesOf(job);
  if (!services.length) return "";

  const targetEntry = options.entry || null;
  const sorted = sortUpdatesChronologically(job?.updates || []);
  const history = targetEntry ? sliceUpTo(sorted, targetEntry) : sorted;
  const isCompleted =
    typeof options.completed === "boolean"
      ? options.completed
      : defaultCompletedFlag(job, targetEntry);

  const header = isCompleted ? "ส่งงานครับ" : "รายงานความคืบหน้าครับ";
  const unit = currency[job.game] || "เจม";

  const latestDate = targetEntry
    ? targetEntry.date
    : sorted.at(-1)?.date || null;
  const scopeEntries = targetEntry
    ? [targetEntry]
    : latestDate
      ? sorted.filter((entry) => entry.date === latestDate)
      : [];

  const blocks = [];
  const finalSummary = [];
  const wantsGem = services.includes("gem_farm");
  const wantsOculus = services.includes("oculus_farm");
  const wantsShrine = services.includes("shrine_upgrade");
  const wantsMaterials = services.includes("material_farm");
  const wantsMonsters = services.includes("monster_farm");
  const wantsOre = services.includes("ore_farm");
  const wantsQuest = services.some(
    (service) => service === "world_quest" || service === "story_quest",
  );

  if (wantsGem) {
    const gemScope = scopeEntries.filter(hasGemData);
    const firstGem = gemScope[0] || null;
    const lastGem = gemScope.at(-1) || null;
    const startGems = firstGem ? Number(firstGem.currencyStart) || 0 : 0;
    const startRolls = firstGem ? Number(firstGem.rollsStart) || 0 : 0;
    const endGems = lastGem ? Number(lastGem.currencyEnd) || 0 : 0;
    const endRolls = lastGem ? Number(lastGem.rollsEnd) || 0 : 0;
    const earnedToday = gemScope.reduce((sum, item) => sum + gemEarnedOf(item), 0);
    const rollsEarnedToday = gemScope.reduce(
      (sum, item) => sum + rollEarnedOf(item),
      0,
    );
    const rollGemsToday = rollsEarnedToday * 160;
    const rawGemsToday = earnedToday - rollGemsToday;
    const earnedBreakdown =
      rollsEarnedToday > 0
        ? ` (${fmt(rawGemsToday)}+${fmt(rollGemsToday)})`
        : "";
    const totalEarned = history
      .filter(hasGemData)
      .reduce((sum, item) => sum + gemEarnedOf(item), 0);
    const targetGems = Number(job.targetGems) || 0;

    blocks.push({
      type: "gem",
      text: [
        `ก่อนฟาร์ม ${fmt(startGems)} ${unit} ${fmt(startRolls)} โรล`,
        `หลังฟาร์ม ${fmt(endGems)} ${unit} ${fmt(endRolls)} โรล`,
      ].join("\n"),
    });
    finalSummary.push(`ฟาร์มวันนี้ ${fmt(earnedToday)} ${unit}${earnedBreakdown} · รวม ${fmt(totalEarned)}/${fmt(targetGems)} ${unit}`);
  }

  if (wantsOculus) {
    const oculusTotals = {};
    for (const entry of history) {
      for (const log of entry.oculusLogs || []) {
        oculusTotals[log.oculusType] =
          (oculusTotals[log.oculusType] || 0) + (Number(log.earned) || 0);
      }
    }
    const types = Array.isArray(job.oculusTypes) ? job.oculusTypes : [];
    const lines = types.map((type) => {
      const done = oculusTotals[type] || 0;
      const target = Number(job.oculusTargets?.[type]) || 0;
      return `${oculusRegionLabel(type)}  ${fmt(done)}/${fmt(target)}`;
    });
    if (lines.length) {
      blocks.push({ type: "oculus", text: lines.join("\n") });
    }
  }

  if (wantsShrine) {
    const names = Object.fromEntries(shrines.map(([type, label]) => [type, label.split(" · ")[0]]));
    const logs = scopeEntries.flatMap((entry) => entry.shrineLogs || []);
    if (logs.length) {
      blocks.push({
        type: "shrine",
        text: logs.map((log) => `${names[log.shrineType] || log.shrineType} Lv. ${fmt(log.start)} → Lv. ${fmt(log.end)}`).join("\n"),
      });
    }
  }

  for (const [enabled, key, typeKey, options, label] of [[wantsMaterials, "materialLogs", "materialType", materials, "materials"], [wantsMonsters, "monsterLogs", "monsterType", monsterTasks, "monsters"]]) {
    if (!enabled) continue;
    const names = Object.fromEntries(options.map(([type, name]) => [type, name]));
    const logs = scopeEntries.flatMap((entry) => entry[key] || []);
    if (logs.length) {
      blocks.push({ type: label, text: logs.map((log) => `${names[log[typeKey]] || log[typeKey]}: ${fmt(log.start)} → ${fmt(log.end)} (+${fmt(log.earned)})`).join("\n") });
      const totals = {};
      for (const entry of history) for (const log of entry[key] || []) totals[log[typeKey]] = (totals[log[typeKey]] || 0) + (Number(log.earned) || 0);
      const types = label === "materials" ? job.materialTypes : job.monsterTypes;
      const targets = label === "materials" ? job.materialTargets : job.monsterTargets;
      finalSummary.push(`${label === "materials" ? "เก็บของรวม" : "ตบมอนรวม"}: ${types.map((type) => `${names[type]} ${fmt(totals[type] || 0)}/${fmt(targets?.[type] || 0)}`).join(" · ")}`);
    }
  }

  if (wantsOre) {
    const oreTotals = {};
    for (const entry of history) {
      for (const log of entry.oreLogs || []) {
        oreTotals[log.oreType] =
          (oreTotals[log.oreType] || 0) + (Number(log.earned) || 0);
      }
    }
    const types = Array.isArray(job.oreTypes) ? job.oreTypes : [];
    const lines = types.map((type) => {
      const done = oreTotals[type] || 0;
      const target = Number(job.oreTargets?.[type]) || 0;
      return `${oreLabel(type)}  ${fmt(done)}/${fmt(target)}`;
    });
    if (lines.length) {
      blocks.push({ type: "ore", text: lines.join("\n") });
    }
  }

  if (wantsQuest) {
    const earnedToday = scopeEntries.reduce(
      (sum, entry) => sum + (Number(entry.questsCompleted) || 0),
      0,
    );
    const totalQuests = history.reduce(
      (sum, entry) => sum + (Number(entry.questsCompleted) || 0),
      0,
    );
    const targetQuests = Number(job.targetQuests) || 0;
    blocks.push({
      type: "quest",
      text: [
        `วันนี้ทำได้ ${fmt(earnedToday)} เควส`,
        `ความคืบหน้ารวม ${fmt(totalQuests)}/${fmt(targetQuests)} เควส`,
      ].join("\n"),
    });
  }

  if (!blocks.length) return header;
  const summary = finalSummary.length ? `\n\nสรุปรวม\n${finalSummary.join("\n")}` : "";
  return `${header}\n\n${blocks.map((block) => block.text).join("\n\n")}${summary}`;
}

export async function copyTextToClipboard(text) {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return;
  }
  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.setAttribute("readonly", "");
  textarea.style.position = "fixed";
  textarea.style.opacity = "0";
  document.body.appendChild(textarea);
  textarea.select();
  const ok = document.execCommand("copy");
  document.body.removeChild(textarea);
  if (!ok) throw new Error("Copy failed");
}
