export const games = {
  genshin: "Genshin Impact",
  wuwa: "Wuthering Waves",
};

export const serviceOptions = [
  ["gem_farm", "ฟาร์มเจม"],
  ["ore_farm", "ฟาร์มแร่"],
  ["oculus_farm", "ฟาร์มคูลัส"],
  ["shrine_upgrade", "อัปจุดบูชา"],
  ["material_farm", "เก็บของ / วัตถุดิบ"],
  ["monster_farm", "ตบมอน"],
  ["world_quest", "เควสโลก"],
  ["story_quest", "เควสเทพ / เควสตัวละคร"],
  ["account_care", "ดูแลไอดี"],
];

export const currency = {
  genshin: "เจม",
  wuwa: "แอสไตรต์",
};

export const ores = [
  ["iron_chunk", "แร่เหล็ก"],
  ["white_iron_chunk", "แร่เหล็กขาว"],
  ["crystal_chunk", "ผลึกคริสตัล"],
  ["magical_crystal_chunk", "ผลึกคริสตัลเวทมนตร์"],
  ["amethyst_lump", "ก้อนแอเมทิสต์"],
  ["starsilver", "แร่ดาวตก"],
  ["condessence_crystal", "ผลึกคอนเดสเซนซ์"],
];

export const oculi = [
  ["anemoculus", "แอนีโมคูลัส"],
  ["geoculus", "จีโอคูลัส"],
  ["electroculus", "อิเล็กโทรคูลัส"],
  ["dendroculus", "เดนโดรคูลัส"],
  ["hydroculus", "ไฮโดรคูลัส"],
  ["pyroculus", "ไพโรคูลัส"],
  ["cryoculus", "ไครโอคูลัส"],
  ["lunoculus", "ลูโนคูลัส"],
];

export const shrines = [
  ["sacred_sakura", "Sacred Sakura · อินาซึมะ"],
  ["tree_of_dreams", "ต้นความฝันแห่ง Vanarana · สุเมรุ"],
  ["fountain_of_lucine", "สระน้ำพุ Lucine · ฟอนเทน"],
  ["tonas_flame", "Tona’s Flame · นาตลัน"],
];

export const materials = [
  ["map_flower_ore", "ดอกไม้ / แร่ (ของในแมพ)"],
  ["wood", "ไม้"],
  ["butterfly", "ผีเสื้อ"],
  ["map_misc", "เนื้อ / ไข่ / เห็ด / วัตถุดิบอื่น"],
  ["mob_gray", "ของมอนสีเทา"],
  ["mob_green", "ของมอนสีเขียว"],
  ["mob_blue", "ของมอนสีฟ้า"],
  ["mob_purple", "ของมอนสีม่วง"],
];

export const monsterTasks = [
  ["ley_line", "Layline"],
  ["domain", "ลงดันเจี้ยน"],
  ["world_boss", "บอสโลก"],
  ["weekly_boss", "บอสรายสัปดาห์"],
];

export const oreLabel = (type) => ores.find(([value]) => value === type)?.[1] || type;
export const oculusLabel = (type) => oculi.find(([value]) => value === type)?.[1] || type;

export const servicesOf = (job) =>
  Array.isArray(job?.services) && job.services.length
    ? job.services
    : [job?.service || "gem_farm"];

export const allowsSameDayRepeat = (job) =>
  !servicesOf(job).includes("account_care");

export const tasksFor = (game) =>
  game === "genshin"
    ? [
        "เคลียร์เรซิ่น (บรีฟ)",
        "ประจำวัน / ส่งสำรวจ",
        "รับเหรียญ / ความสัมพันธ์ / ปลูกผักในกาน้ำชา",
        { label: "BP รายวัน", reset: "daily" },
        "BP รายสัปดาห์",
        {
          label: "บอสรายสัปดาห์ (สูงสุด 3 ตัว · รีวันจันทร์)",
          reset: "weekly",
          groups: ["บอสตัวที่ 1", "บอสตัวที่ 2", "บอสตัวที่ 3"],
        },
        {
          label: "ชื่อเสียงเมือง (1 เมือง / สัปดาห์ · รีวันจันทร์)",
          reset: "weekly",
        },
        "กิจกรรม",
        { label: "Abyss (รีวันที่ 16)", reset: "month16" },
        { label: "โรงละคร (รีวันที่ 1)", reset: "month1" },
        {
          label: "แดนเดือด (รอบกิจกรรม · เอาติ๊กออกเมื่อเริ่มรอบใหม่)",
          reset: "persistent",
        },
        {
          label: "ปั้นตัวละคร 3 ตัว (เก็บสถานะไว้)",
          reset: "persistent",
          groups: ["ตัวละครที่ 1", "ตัวละครที่ 2", "ตัวละครที่ 3"],
          subtasks: ["เลเวลตัว", "อาวุธ", "พรสวรรค์"],
        },
      ]
    : [
        "ไทต์รายวัน",
        "ไดอารี่",
        "ใช้พลังงาน",
        "BP",
        "กิจกรรมจำกัดเวลา",
        "ลงหอรายอาทิตย์",
        "ฟาร์มแอคโค่รายวัน",
      ];

export const checklistProgress = (items = []) => {
  const leaves = items.flatMap((item) =>
    item.groups?.length
      ? item.groups.flatMap((group) =>
          group.subtasks?.length ? group.subtasks : [group],
        )
      : [item],
  );
  return {
    done: leaves.filter((item) => item.done).length,
    total: leaves.length,
  };
};

export const checklistChecksFor = (job, game, reportDate, existingEntry = null) => {
  const tasks = tasksFor(game);
  const checks = {};

  if (existingEntry?.checklist?.length) {
    for (const [index, task] of tasks.entries()) {
      const label = typeof task === "string" ? task : task.label;
      const saved = existingEntry.checklist.find((item) => item.label === label);
      if (!saved) continue;
      if (typeof task === "string" || !task.groups) {
        checks[index] = Boolean(saved.done);
        continue;
      }
      task.groups.forEach((group, groupIndex) => {
        const savedGroup = saved.groups?.find((item) => item.label === group);
        if (task.subtasks) {
          task.subtasks.forEach((subtask, subtaskIndex) => {
            checks[`${index}:${groupIndex}:${subtaskIndex}`] = Boolean(
              savedGroup?.subtasks?.find((item) => item.label === subtask)?.done,
            );
          });
        } else {
          checks[`${index}:${groupIndex}`] = Boolean(savedGroup?.done);
        }
      });
    }
    return checks;
  }

  const cycleStart = (date, reset) => {
    if (reset === "persistent") return "0000-01-01";
    const current = new Date(`${date}T00:00:00`);
    if (reset === "weekly") {
      current.setDate(current.getDate() - ((current.getDay() + 6) % 7));
    }
    if (reset === "month1") current.setDate(1);
    if (reset === "month16") {
      if (current.getDate() < 16) current.setMonth(current.getMonth() - 1);
      current.setDate(16);
    }
    return `${current.getFullYear()}-${String(current.getMonth() + 1).padStart(2, "0")}-${String(current.getDate()).padStart(2, "0")}`;
  };

  for (const [index, task] of tasks.entries()) {
    const reset = typeof task === "string" ? "daily" : task.reset || "daily";
    if (reset === "daily") continue;
    const previous = [...(job.updates || [])]
      .filter(
        (entry) =>
          entry.date >= cycleStart(reportDate, reset) && entry.date < reportDate,
      )
      .sort(
        (a, b) =>
          (b.date || "").localeCompare(a.date || "") ||
          (b._sequence ?? 0) - (a._sequence ?? 0),
      )
      .map((entry) =>
        (entry.checklist || []).find((item) => item.label === task.label),
      )
      .find(Boolean);
    if (!previous) continue;
    if (!task.groups) {
      checks[index] = Boolean(previous.done);
      continue;
    }
    task.groups.forEach((group, groupIndex) => {
      const previousGroup = previous.groups?.find((item) => item.label === group);
      if (task.subtasks) {
        task.subtasks.forEach((subtask, subtaskIndex) => {
          checks[`${index}:${groupIndex}:${subtaskIndex}`] = Boolean(
            previousGroup?.subtasks?.find((item) => item.label === subtask)?.done,
          );
        });
      } else {
        checks[`${index}:${groupIndex}`] = Boolean(previousGroup?.done);
      }
    });
  }
  return checks;
};

export const today = () => new Date().toLocaleDateString("en-CA");

export const yesterday = () => {
  const date = new Date(`${today()}T00:00:00`);
  date.setDate(date.getDate() - 1);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
};

export const latestMissingPastDate = (job) => {
  const existing = new Set((job?.updates || []).map((entry) => entry.date).filter(Boolean));
  const cursor = new Date(`${today()}T00:00:00`);
  const floor = job?.date || "";
  for (let i = 1; i <= 60; i += 1) {
    cursor.setDate(cursor.getDate() - 1);
    const key = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, "0")}-${String(cursor.getDate()).padStart(2, "0")}`;
    if (floor && key < floor) break;
    if (!existing.has(key)) return key;
  }
  return yesterday();
};

export const money = (n) =>
  new Intl.NumberFormat("th-TH", {
    style: "currency",
    currency: "THB",
    maximumFractionDigits: 2,
  }).format(n || 0);

export const dateText = (value) =>
  value
    ? new Intl.DateTimeFormat("th-TH", {
        day: "numeric",
        month: "short",
        year: "numeric",
      }).format(new Date(`${value}T00:00:00`))
    : "—";

export const sortUpdatesChronologically = (updates = []) =>
  [...updates].sort(
    (a, b) =>
      (a.date || "").localeCompare(b.date || "") ||
      (a._sequence ?? 0) - (b._sequence ?? 0),
  );

export const stripInternalEntry = (entry) => {
  if (!entry || typeof entry !== "object") return entry;
  const { _sequence, ...clean } = entry;
  return clean;
};

export const fromRow = (row) => ({
  id: row.id,
  game: row.game,
  title: row.title,
  client: row.farm_job_private?.client || row.farm_job_private?.[0]?.client || "",
  customerConditions:
    row.farm_job_private?.customer_conditions ||
    row.farm_job_private?.[0]?.customer_conditions ||
    "",
  status: row.status,
  service: row.service || "gem_farm",
  services:
    Array.isArray(row.services) && row.services.length
      ? row.services
      : [row.service || "gem_farm"],
  durationDays: Number(row.duration_days) || 0,
  targetGems: Number(row.target_gems) || 0,
  targetQuests: Number(row.target_quests) || 0,
  oreTypes: Array.isArray(row.ore_types) ? row.ore_types : [],
  oreTargets:
    row.ore_targets &&
    typeof row.ore_targets === "object" &&
    !Array.isArray(row.ore_targets)
      ? row.ore_targets
      : {},
  oculusTypes: Array.isArray(row.oculus_types) ? row.oculus_types : [],
  oculusTargets:
    row.oculus_targets &&
    typeof row.oculus_targets === "object" &&
    !Array.isArray(row.oculus_targets)
      ? row.oculus_targets
      : {},
  shrineTypes: Array.isArray(row.shrine_types) ? row.shrine_types : [],
  shrineTargets:
    row.shrine_targets &&
    typeof row.shrine_targets === "object" &&
    !Array.isArray(row.shrine_targets)
      ? row.shrine_targets
      : {},
  materialTypes: Array.isArray(row.material_types) ? row.material_types : [],
  materialTargets: row.material_targets && typeof row.material_targets === "object" && !Array.isArray(row.material_targets) ? row.material_targets : {},
  monsterTypes: Array.isArray(row.monster_types) ? row.monster_types : [],
  monsterTargets: row.monster_targets && typeof row.monster_targets === "object" && !Array.isArray(row.monster_targets) ? row.monster_targets : {},
  agreedAmount:
    Number(
      row.farm_job_private?.agreed_amount ??
        row.farm_job_private?.[0]?.agreed_amount,
    ) || 0,
  completedAt:
    row.completed_at || (row.status === "completed" ? row.updated_at : null),
  date: row.job_date,
  updatedAt: row.updated_at,
  updates: sortUpdatesChronologically(
    (row.farm_job_updates || []).map((item) => ({
      ...item.entry,
      _sequence: item.sequence,
    })),
  ),
});

export const summarizeJobProgress = (job) => {
  const selectedServices = servicesOf(job);
  const updates = job.updates || [];
  const gems = selectedServices.includes("gem_farm")
    ? updates.reduce((sum, item) => sum + (Number(item.gemsEarned) || 0), 0)
    : 0;
  const oreTotals = updates.reduce((totals, entry) => {
    for (const log of entry.oreLogs || []) {
      totals[log.oreType] = (totals[log.oreType] || 0) + (Number(log.earned) || 0);
    }
    return totals;
  }, {});
  const oculusTotals = updates.reduce((totals, entry) => {
    for (const log of entry.oculusLogs || []) {
      totals[log.oculusType] =
        (totals[log.oculusType] || 0) + (Number(log.earned) || 0);
    }
    return totals;
  }, {});
  const shrineLevels = updates.reduce((totals, entry) => {
    for (const log of entry.shrineLogs || []) {
      totals[log.shrineType] = Math.max(totals[log.shrineType] || 0, Number(log.end) || 0);
    }
    return totals;
  }, {});
  const materialTotals = updates.reduce((totals, entry) => {
    for (const log of entry.materialLogs || []) totals[log.materialType] = (totals[log.materialType] || 0) + (Number(log.earned) || 0);
    return totals;
  }, {});
  const monsterTotals = updates.reduce((totals, entry) => {
    for (const log of entry.monsterLogs || []) totals[log.monsterType] = (totals[log.monsterType] || 0) + (Number(log.earned) || 0);
    return totals;
  }, {});
  const completedQuests = updates.reduce(
    (sum, entry) => sum + (Number(entry.questsCompleted) || 0),
    0,
  );
  const reportDates = [
    ...new Set(updates.map((item) => item.date).filter(Boolean)),
  ].sort();
  const gemProgress = job.targetGems
    ? Math.min(100, Math.round((gems / job.targetGems) * 100))
    : 0;

  return {
    selectedServices,
    gems,
    gemProgress,
    oreTotals,
    oculusTotals,
    shrineLevels,
    materialTotals,
    monsterTotals,
    completedQuests,
    reportDates,
    reportedDays: reportDates.length,
  };
};
