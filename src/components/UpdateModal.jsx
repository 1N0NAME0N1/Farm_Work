import { useMemo, useState } from "react";
import {
  allowsSameDayRepeat,
  checklistChecksFor,
  currency,
  latestMissingPastDate,
  materials,
  monsterTasks,
  oculusLabel,
  oreLabel,
  shrines,
  servicesOf,
  summarizeJobProgress,
  tasksFor,
  today,
  yesterday,
} from "../constants/farming.js";
import { btn, btnPrimary, field, Modal } from "./ui.jsx";

function priorGemValues(job, targetDate, isBackdate) {
  const previous = [...(job.updates || [])]
    .filter((entry) => !isBackdate || (entry.date && entry.date <= targetDate))
    .filter((entry) => entry.currencyEnd != null || entry.rollsEnd != null)
    .at(-1);
  return {
    currencyStart: previous?.currencyEnd ?? 0,
    rollsStart: previous?.rollsEnd ?? 0,
  };
}

function priorLogStartMap(job, types, logKey, fieldKey, targetDate, isBackdate) {
  return Object.fromEntries(
    types.map((type) => {
      const previous = [...(job.updates || [])]
        .filter((entry) => !isBackdate || (entry.date && entry.date <= targetDate))
        .reverse()
        .find((entry) => entry[logKey]?.some((log) => log[fieldKey] === type));
      return [
        type,
        {
          start:
            previous?.[logKey]?.find((log) => log[fieldKey] === type)?.end ?? 0,
          end: "",
        },
      ];
    }),
  );
}

export default function UpdateModal({
  job,
  editingEntry = null,
  backdate = false,
  close,
  save,
  busy,
}) {
  const isEditing = Boolean(editingEntry);
  const canRepeatSameDay = allowsSameDayRepeat(job);
  const selectedServices = servicesOf(job);
  const gem = selectedServices.includes("gem_farm");
  const oreFarm = selectedServices.includes("ore_farm");
  const oculusFarm = selectedServices.includes("oculus_farm");
  const shrineUpgrade = selectedServices.includes("shrine_upgrade");
  const materialFarm = selectedServices.includes("material_farm");
  const monsterFarm = selectedServices.includes("monster_farm");
  const questFarm = selectedServices.some((service) =>
    ["world_quest", "story_quest"].includes(service),
  );
  const accountCare = selectedServices.includes("account_care");

  const initialDate = isEditing
    ? editingEntry?.date || today()
    : backdate
      ? latestMissingPastDate(job)
      : today();

  const initialGemStart = useMemo(
    () => priorGemValues(job, initialDate, backdate),
    [job, initialDate, backdate],
  );

  const [values, setValues] = useState(() => ({
    currencyStart:
      editingEntry?.currencyStart ?? initialGemStart.currencyStart,
    rollsStart: editingEntry?.rollsStart ?? initialGemStart.rollsStart,
    currencyEnd: editingEntry?.currencyEnd ?? "",
    rollsEnd: editingEntry?.rollsEnd ?? "",
    questsCompleted: editingEntry?.questsCompleted ?? "",
    note: editingEntry?.note || "",
    date: initialDate,
  }));

  const [startTouched, setStartTouched] = useState(false);
  const [dirty, setDirty] = useState(false);

  const [checks, setChecks] = useState(() =>
    checklistChecksFor(job, job.game, initialDate, editingEntry),
  );

  const [oreCounts, setOreCounts] = useState(() =>
    isEditing
      ? Object.fromEntries(
          job.oreTypes.map((type) => {
            const existingLog = editingEntry?.oreLogs?.find(
              (log) => log.oreType === type,
            );
            return [
              type,
              { start: existingLog?.start ?? 0, end: existingLog?.end ?? "" },
            ];
          }),
        )
      : priorLogStartMap(
          job,
          job.oreTypes,
          "oreLogs",
          "oreType",
          initialDate,
          backdate,
        ),
  );

  const [oculusCounts, setOculusCounts] = useState(() =>
    isEditing
      ? Object.fromEntries(
          job.oculusTypes.map((type) => {
            const existingLog = editingEntry?.oculusLogs?.find(
              (log) => log.oculusType === type,
            );
            return [
              type,
              { start: existingLog?.start ?? 0, end: existingLog?.end ?? "" },
            ];
          }),
        )
      : priorLogStartMap(
          job,
          job.oculusTypes,
          "oculusLogs",
          "oculusType",
          initialDate,
          backdate,
        ),
  );

  const [shrineCounts, setShrineCounts] = useState(() =>
    isEditing
      ? Object.fromEntries(job.shrineTypes.map((type) => {
          const log = editingEntry?.shrineLogs?.find((item) => item.shrineType === type);
          return [type, { start: log?.start ?? 0, end: log?.end ?? "" }];
        }))
      : priorLogStartMap(job, job.shrineTypes, "shrineLogs", "shrineType", initialDate, backdate),
  );
  const [materialCounts, setMaterialCounts] = useState(() => isEditing ? Object.fromEntries(job.materialTypes.map((type) => { const log = editingEntry?.materialLogs?.find((item) => item.materialType === type); return [type, { start: log?.start ?? 0, end: log?.end ?? "" }]; })) : priorLogStartMap(job, job.materialTypes, "materialLogs", "materialType", initialDate, backdate));
  const [monsterCounts, setMonsterCounts] = useState(() => isEditing ? Object.fromEntries(job.monsterTypes.map((type) => { const log = editingEntry?.monsterLogs?.find((item) => item.monsterType === type); return [type, { start: log?.start ?? 0, end: log?.end ?? "" }]; })) : priorLogStartMap(job, job.monsterTypes, "monsterLogs", "monsterType", initialDate, backdate));

  const [formError, setFormError] = useState("");
  const set = (key, value) => {
    setDirty(true);
    setFormError("");
    if (key === "currencyStart" || key === "rollsStart") {
      setStartTouched(true);
    }
    setValues((prev) => ({ ...prev, [key]: value }));
  };

  const progress = useMemo(() => summarizeJobProgress(job), [job]);
  const summaryLines = [];
  if (gem) {
    const remaining = Math.max(0, job.targetGems - progress.gems);
    summaryLines.push(
      `เจมสะสม ${progress.gems.toLocaleString("th-TH")} / ${job.targetGems.toLocaleString("th-TH")} ${currency[job.game]} (เหลือ ${remaining.toLocaleString("th-TH")})`,
    );
  }
  if (oreFarm) {
    const doneOres = job.oreTypes.filter(
      (type) =>
        Number(job.oreTargets?.[type]) > 0 &&
        (progress.oreTotals[type] || 0) >= Number(job.oreTargets[type]),
    ).length;
    summaryLines.push(`แร่ครบ ${doneOres}/${job.oreTypes.length} ชนิด`);
  }
  if (oculusFarm) {
    const doneOculi = job.oculusTypes.filter(
      (type) =>
        Number(job.oculusTargets?.[type]) > 0 &&
        (progress.oculusTotals[type] || 0) >= Number(job.oculusTargets[type]),
    ).length;
    summaryLines.push(`คูลัสครบ ${doneOculi}/${job.oculusTypes.length} ประเภท`);
  }
  if (shrineUpgrade) {
    const completedShrines = job.shrineTypes.filter((type) =>
      (progress.shrineLevels[type] || 0) >= Number(job.shrineTargets?.[type]),
    ).length;
    summaryLines.push(`จุดบูชาถึงเป้า ${completedShrines}/${job.shrineTypes.length} แห่ง`);
  }
  if (materialFarm) summaryLines.push(`ของสะสม ${job.materialTypes.filter((type) => (progress.materialTotals[type] || 0) >= Number(job.materialTargets[type])).length}/${job.materialTypes.length} รายการ`);
  if (monsterFarm) summaryLines.push(`ตบมอน ${job.monsterTypes.filter((type) => (progress.monsterTotals[type] || 0) >= Number(job.monsterTargets[type])).length}/${job.monsterTypes.length} รายการ`);
  if (questFarm) {
    const remainingQuests = Math.max(
      0,
      job.targetQuests - progress.completedQuests,
    );
    summaryLines.push(
      `เควส ${progress.completedQuests.toLocaleString("th-TH")} / ${job.targetQuests.toLocaleString("th-TH")} (เหลือ ${remainingQuests.toLocaleString("th-TH")})`,
    );
  }
  if (accountCare) {
    summaryLines.push(
      `ดูแลแล้ว ${progress.reportedDays} / ${job.durationDays} วัน`,
    );
  }

  // Live gem calculation preview
  const gemPreview = useMemo(() => {
    if (!gem || values.currencyEnd === "" || values.rollsEnd === "") return null;
    const start = Number(values.currencyStart);
    const end = Number(values.currencyEnd);
    const rStart = Number(values.rollsStart);
    const rEnd = Number(values.rollsEnd);
    if ([start, end, rStart, rEnd].some((n) => !Number.isFinite(n))) return null;
    const rollsEarned = rEnd - rStart;
    const gemsEarned = end - start + rollsEarned * 160;
    return { gemsEarned, rollsEarned };
  }, [
    gem,
    values.currencyStart,
    values.currencyEnd,
    values.rollsStart,
    values.rollsEnd,
  ]);

  const sameDateExistingCount = job.updates.filter(
    (entry) =>
      entry.date === values.date &&
      (!isEditing || entry._sequence !== editingEntry._sequence),
  ).length;

  const taskGroups = useMemo(() => {
    if (!accountCare) return [];
    const all = tasksFor(job.game).map((task, index) => {
      const reset = typeof task === "string" ? "daily" : task.reset || "daily";
      return { task, index, reset };
    });
    if (job.game !== "genshin") {
      return [{ id: "daily", label: "รายการดูแลไอดี", items: all }];
    }
    return [
      {
        id: "daily",
        label: "งานรายวัน",
        items: all.filter((item) => item.reset === "daily"),
      },
      {
        id: "weekly",
        label: "งานรายสัปดาห์ (รีวันจันทร์)",
        items: all.filter((item) => item.reset === "weekly"),
      },
      {
        id: "cycle",
        label: "รายรอบและต่อเนื่อง",
        items: all.filter((item) => !["daily", "weekly"].includes(item.reset)),
      },
    ].filter((group) => group.items.length > 0);
  }, [accountCare, job.game]);

  const dailyTaskIndexes = useMemo(() => {
    const dailyGroup = taskGroups.find((group) => group.id === "daily");
    return (dailyGroup?.items || [])
      .filter(({ task }) => typeof task === "string" || !task.groups)
      .map(({ index }) => index);
  }, [taskGroups]);

  const allDailyChecked =
    dailyTaskIndexes.length > 0 &&
    dailyTaskIndexes.every((index) => Boolean(checks[index]));

  const toggleAllDaily = () => {
    setDirty(true);
    const nextValue = !allDailyChecked;
    setChecks((prev) => {
      const next = { ...prev };
      for (const index of dailyTaskIndexes) {
        next[index] = nextValue;
      }
      return next;
    });
  };

  const title = isEditing
    ? "แก้ไขรายงานรายวัน"
    : backdate
      ? "บันทึกความคืบหน้าย้อนหลัง"
      : selectedServices.length > 1
        ? "บันทึกความคืบหน้ารายวัน"
        : gem
          ? "บันทึกยอดฟาร์มรายวัน"
          : oreFarm
            ? "บันทึกจำนวนแร่รายวัน"
            : oculusFarm
              ? "บันทึกจำนวนคูลัสรายวัน"
              : questFarm
                ? "บันทึกจำนวนเควสรายวัน"
                : "เช็กลิสต์ดูแลไอดีรายวัน";

  const handleDateChange = (nextDate) => {
    set("date", nextDate);
    if (!isEditing && nextDate) {
      setChecks(checklistChecksFor(job, job.game, nextDate));
      if (!startTouched) {
        const nextGem = priorGemValues(job, nextDate, true);
        setValues((prev) => ({
          ...prev,
          date: nextDate,
          currencyStart: nextGem.currencyStart,
          rollsStart: nextGem.rollsStart,
        }));
        if (oreFarm) {
          setOreCounts((prev) => {
            const nextStarts = priorLogStartMap(
              job,
              job.oreTypes,
              "oreLogs",
              "oreType",
              nextDate,
              true,
            );
            return Object.fromEntries(
              job.oreTypes.map((type) => [
                type,
                {
                  start: nextStarts[type]?.start ?? 0,
                  end: prev[type]?.end ?? "",
                },
              ]),
            );
          });
        }
        if (oculusFarm) {
          setOculusCounts((prev) => {
            const nextStarts = priorLogStartMap(
              job,
              job.oculusTypes,
              "oculusLogs",
              "oculusType",
              nextDate,
              true,
            );
            return Object.fromEntries(
              job.oculusTypes.map((type) => [
                type,
                {
                  start: nextStarts[type]?.start ?? 0,
                  end: prev[type]?.end ?? "",
                },
              ]),
            );
          });
        }
      }
    }
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    setFormError("");

    if (!values.date) {
      setFormError("กรุณาระบุวันที่");
      return;
    }

    const todayStr = today();
    if (values.date > todayStr) {
      setFormError("ไม่สามารถบันทึกวันที่ในอนาคตได้");
      return;
    }

    if (backdate && values.date >= todayStr) {
      setFormError("การบันทึกย้อนหลังต้องเลือกวันที่ก่อนหน้าวันนี้");
      return;
    }

    if (!canRepeatSameDay && sameDateExistingCount > 0) {
      setFormError(
        "งานดูแลไอดีมีรายงานของวันที่นี้อยู่แล้ว กรุณาเลือกวันที่อื่นหรือแก้ไขรายการเดิม",
      );
      return;
    }

    const entry = { date: values.date, note: values.note.trim() };
    if (isEditing && editingEntry._sequence != null) {
      entry._sequence = editingEntry._sequence;
    }

    if (gem) {
      const start = Number(values.currencyStart);
      const end = Number(values.currencyEnd);
      const rollsStart = Number(values.rollsStart);
      const rollsEnd = Number(values.rollsEnd);
      if (
        [start, end, rollsStart, rollsEnd].some(
          (value) => !Number.isInteger(value) || value < 0,
        )
      ) {
        setFormError("ยอดเจมและโรลต้องเป็นจำนวนเต็มตั้งแต่ 0 ขึ้นไป");
        return;
      }
      if (rollsEnd < rollsStart) {
        setFormError("จำนวนโรลสิ้นวันต้องไม่น้อยกว่าโรลเริ่มต้น");
        return;
      }
      const rollsEarned = rollsEnd - rollsStart;
      const gemsEarned = end - start + rollsEarned * 160;
      if (gemsEarned < 0) {
        setFormError(
          "ยอดเจมสุทธิห้ามติดลบ กรุณาตรวจสอบยอดเริ่มต้นและสิ้นวันอีกครั้ง",
        );
        return;
      }
      Object.assign(entry, {
        currencyStart: start,
        currencyEnd: end,
        rollsStart,
        rollsEnd,
        gemsEarned,
        rollsEarned,
      });
    }

    if (oreFarm) {
      const oreLogs = job.oreTypes.map((oreType) => {
        const start = Number(oreCounts[oreType]?.start);
        const end = Number(oreCounts[oreType]?.end);
        return { oreType, start, end, earned: end - start };
      });
      if (
        oreLogs.some(
          ({ start, end }) =>
            !Number.isInteger(start) ||
            !Number.isInteger(end) ||
            start < 0 ||
            end < start,
        )
      ) {
        setFormError("จำนวนแร่สิ้นวันต้องเป็นจำนวนเต็มและไม่น้อยกว่าจำนวนเริ่มต้น");
        return;
      }
      entry.oreLogs = oreLogs;
    }

    if (oculusFarm) {
      const oculusLogs = job.oculusTypes.map((oculusType) => {
        const start = Number(oculusCounts[oculusType]?.start);
        const end = Number(oculusCounts[oculusType]?.end);
        return { oculusType, start, end, earned: end - start };
      });
      if (
        oculusLogs.some(
          ({ start, end }) =>
            !Number.isInteger(start) ||
            !Number.isInteger(end) ||
            start < 0 ||
            end < start,
        )
      ) {
        setFormError(
          "จำนวนคูลัสสิ้นวันต้องเป็นจำนวนเต็มและไม่น้อยกว่าจำนวนเริ่มต้น",
        );
        return;
      }
      entry.oculusLogs = oculusLogs;
    }

    if (shrineUpgrade) {
      const shrineLogs = job.shrineTypes.map((shrineType) => {
        const start = Number(shrineCounts[shrineType]?.start);
        const end = Number(shrineCounts[shrineType]?.end);
        return { shrineType, start, end };
      });
      if (shrineLogs.some(({ start, end }) => !Number.isInteger(start) || !Number.isInteger(end) || start < 0 || end < start || end > 50)) {
        setFormError("เลเวลจุดบูชาต้องเป็นจำนวนเต็ม 0–50 และเลเวลสิ้นวันต้องไม่น้อยกว่าเลเวลเริ่มต้น");
        return;
      }
      entry.shrineLogs = shrineLogs;
    }
    for (const [enabled, types, counts, typeKey, logKey, label] of [[materialFarm, job.materialTypes, materialCounts, "materialType", "materialLogs", "จำนวนของที่เก็บ"], [monsterFarm, job.monsterTypes, monsterCounts, "monsterType", "monsterLogs", "จำนวนรอบตบมอน"]]) {
      if (!enabled) continue;
      const logs = types.map((type) => ({ [typeKey]: type, start: Number(counts[type]?.start), end: Number(counts[type]?.end), earned: Number(counts[type]?.end) - Number(counts[type]?.start) }));
      if (logs.some(({ start, end }) => !Number.isInteger(start) || !Number.isInteger(end) || start < 0 || end < start)) { setFormError(`${label}ต้องเป็นจำนวนเต็ม และยอดสิ้นวันต้องไม่น้อยกว่ายอดเริ่มต้น`); return; }
      entry[logKey] = logs;
    }

    if (questFarm) {
      const count = Number(values.questsCompleted);
      if (!Number.isInteger(count) || count < 1) {
        setFormError("จำนวนเควสที่ทำต้องเป็นจำนวนเต็มอย่างน้อย 1 เควส");
        return;
      }
      entry.questsCompleted = count;
    }

    if (accountCare) {
      entry.checklist = tasksFor(job.game).map((task, i) => {
        if (typeof task === "string") return { label: task, done: Boolean(checks[i]) };
        if (!task.groups) return { label: task.label, done: Boolean(checks[i]) };
        const groups = task.groups.map((label, groupIndex) => ({
          label,
          done: task.subtasks?.length
            ? task.subtasks.every((_, subtaskIndex) =>
                Boolean(checks[`${i}:${groupIndex}:${subtaskIndex}`]),
              )
            : Boolean(checks[`${i}:${groupIndex}`]),
          ...(task.subtasks?.length
            ? {
                subtasks: task.subtasks.map((subtask, subtaskIndex) => ({
                  label: subtask,
                  done: Boolean(checks[`${i}:${groupIndex}:${subtaskIndex}`]),
                })),
              }
            : {}),
        }));
        return {
          label: task.label,
          done: groups.every((group) => group.done),
          groups,
        };
      });
    }

    save(entry);
  };

  return (
    <Modal title={title} close={close} size="lg" dirty={dirty && !busy}>
      {/* แถบสรุปงาน เป้าหมาย และเงื่อนไขลูกค้า */}
      <div className="mb-4 rounded-xl border border-[#2a2d30] bg-[#181a1c] p-3.5 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <strong className="text-sm text-[#e9e9e4]">{job.title}</strong>
          {job.client && (
            <span className="text-[#a1a5a6]">ลูกค้า: {job.client}</span>
          )}
        </div>
        {summaryLines.length > 0 && (
          <p className="mt-1.5 text-[#c1c9a3] tabular-nums">
            {summaryLines.join(" · ")}
          </p>
        )}
        {job.customerConditions?.trim() && (
          <p className="mt-2 border-t border-[#2a2d30] pt-2 whitespace-pre-wrap break-words text-[#deded9]">
            เงื่อนไขลูกค้า: {job.customerConditions.trim()}
          </p>
        )}
      </div>

      <form className="grid gap-4" onSubmit={handleSubmit}>
        {gem && (
          <div className="space-y-2.5">
            <div className="grid grid-cols-2 gap-3">
              {[
                ["currencyStart", `${currency[job.game]} เริ่มต้น`],
                ["rollsStart", "โรลเริ่มต้น"],
                ["currencyEnd", `${currency[job.game]} สิ้นวัน`],
                ["rollsEnd", "โรลสิ้นวัน"],
              ].map(([key, label]) => (
                <label key={key} className="text-sm text-[#adb0b0]">
                  {label}
                  <input
                    className={field}
                    type="number"
                    min="0"
                    step="1"
                    required
                    value={values[key]}
                    onChange={(event) => set(key, event.target.value)}
                  />
                </label>
              ))}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#2a2d30] bg-[#181a1c] px-3 py-2 text-xs">
              <span className="text-[#a1a5a6]">
                คำนวณอัตโนมัติ (1 โรล = 160 {currency[job.game]})
              </span>
              {gemPreview ? (
                <strong
                  className={`tabular-nums ${
                    gemPreview.gemsEarned < 0 || gemPreview.rollsEarned < 0
                      ? "text-[#dfa197]"
                      : "text-[#d0d6c3]"
                  }`}
                >
                  {gemPreview.gemsEarned >= 0 ? "+" : ""}
                  {gemPreview.gemsEarned.toLocaleString("th-TH")}{" "}
                  {currency[job.game]} ·{" "}
                  {gemPreview.rollsEarned >= 0 ? "+" : ""}
                  {gemPreview.rollsEarned.toLocaleString("th-TH")} โรล
                </strong>
              ) : (
                <span className="text-[#a1a5a6]">กรอกยอดสิ้นวันเพื่อดูผลรวม</span>
              )}
            </div>
          </div>
        )}

        {oreFarm && (
          <div className="grid gap-3">
            {job.oreTypes.map((type) => (
              <fieldset
                key={type}
                className="grid grid-cols-2 gap-3 rounded-lg border border-[#2a2d30] p-3"
              >
                <legend className="px-1 text-sm text-[#deded9]">
                  {oreLabel(type)}
                </legend>
                {[
                  ["start", "เริ่มต้น"],
                  ["end", "สิ้นวัน"],
                ].map(([key, label]) => (
                  <label key={key} className="text-sm text-[#adb0b0]">
                    {label}
                    <input
                      className={field}
                      type="number"
                      min={key === "end" ? oreCounts[type]?.start ?? 0 : 0}
                      step="1"
                      required
                      value={oreCounts[type]?.[key] ?? ""}
                      onChange={(event) => {
                        setDirty(true);
                        if (key === "start") setStartTouched(true);
                        setFormError("");
                        setOreCounts((prev) => ({
                          ...prev,
                          [type]: { ...prev[type], [key]: event.target.value },
                        }));
                      }}
                    />
                  </label>
                ))}
              </fieldset>
            ))}
          </div>
        )}

        {oculusFarm && (
          <div className="grid gap-3">
            {job.oculusTypes.map((type) => (
              <fieldset
                key={type}
                className="grid grid-cols-2 gap-3 rounded-lg border border-[#2a2d30] p-3"
              >
                <legend className="px-1 text-sm text-[#deded9]">
                  {oculusLabel(type)}
                </legend>
                {[
                  ["start", "เริ่มต้น"],
                  ["end", "สิ้นวัน"],
                ].map(([key, label]) => (
                  <label key={key} className="text-sm text-[#adb0b0]">
                    {label}
                    <input
                      className={field}
                      type="number"
                      min={key === "end" ? oculusCounts[type]?.start ?? 0 : 0}
                      step="1"
                      required
                      value={oculusCounts[type]?.[key] ?? ""}
                      onChange={(event) => {
                        setDirty(true);
                        if (key === "start") setStartTouched(true);
                        setFormError("");
                        setOculusCounts((prev) => ({
                          ...prev,
                          [type]: { ...prev[type], [key]: event.target.value },
                        }));
                      }}
                    />
                  </label>
                ))}
              </fieldset>
            ))}
          </div>
        )}

        {shrineUpgrade && (
          <div className="grid gap-3">
            {job.shrineTypes.map((type) => (
              <fieldset key={type} className="grid grid-cols-2 gap-3 rounded-lg border border-[#2a2d30] p-3">
                <legend className="px-1 text-sm text-[#deded9]">{shrines.find(([key]) => key === type)?.[1] || type} · เป้า Lv. {job.shrineTargets[type]}</legend>
                {[["start", "เลเวลเริ่ม"], ["end", "เลเวลสิ้นวัน"]].map(([key, label]) => (
                  <label key={key} className="text-sm text-[#adb0b0]">
                    {label}
                    <input className={field} type="number" min={key === "end" ? shrineCounts[type]?.start ?? 0 : 0} max="50" step="1" required value={shrineCounts[type]?.[key] ?? ""} onChange={(event) => {
                      setDirty(true);
                      setFormError("");
                      setShrineCounts((prev) => ({ ...prev, [type]: { ...prev[type], [key]: event.target.value } }));
                    }} />
                  </label>
                ))}
              </fieldset>
            ))}
          </div>
        )}
        {[{ enabled: materialFarm, types: job.materialTypes, items: materials, counts: materialCounts, setCounts: setMaterialCounts, targetKey: "materialTargets", unit: "ชิ้น / ตัว" }, { enabled: monsterFarm, types: job.monsterTypes, items: monsterTasks, counts: monsterCounts, setCounts: setMonsterCounts, targetKey: "monsterTargets", unit: "รอบ" }].filter((group) => group.enabled).map((group) => (
          <div key={group.targetKey} className="grid gap-3">{group.types.map((type) => <fieldset key={type} className="grid grid-cols-2 gap-3 rounded-lg border border-[#2a2d30] p-3"><legend className="px-1 text-sm text-[#deded9]">{group.items.find(([key]) => key === type)?.[1] || type} · เป้า {job[group.targetKey][type]} {group.unit}</legend>{[["start", "ยอดเริ่ม"], ["end", "ยอดสิ้นวัน"]].map(([key, label]) => <label key={key} className="text-sm text-[#adb0b0]">{label}<input className={field} type="number" min={key === "end" ? group.counts[type]?.start ?? 0 : 0} step="1" required value={group.counts[type]?.[key] ?? ""} onChange={(event) => { setDirty(true); setFormError(""); group.setCounts((prev) => ({ ...prev, [type]: { ...prev[type], [key]: event.target.value } })); }} /></label>)}</fieldset>)}</div>
        ))}

        {questFarm && (
          <label className="text-sm text-[#adb0b0]">
            จำนวนเควสที่ทำวันนี้ (เป้าหมาย {job.targetQuests.toLocaleString("th-TH")} เควส)
            <input
              className={field}
              type="number"
              min="1"
              step="1"
              required
              value={values.questsCompleted}
              onChange={(event) => set("questsCompleted", event.target.value)}
            />
          </label>
        )}

        {accountCare && (
          <div className="space-y-4 rounded-xl border border-[#2a2d30] bg-[#181a1c] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-medium text-[#deded9]">เช็กลิสต์ดูแลไอดี</p>
              {dailyTaskIndexes.length > 0 && (
                <button
                  type="button"
                  onClick={toggleAllDaily}
                  className="min-h-9 rounded-lg border border-[#34383a] bg-[#1b1e20] px-3 py-1.5 text-xs text-[#d0d6c3] transition hover:border-[#585b47] hover:bg-[#222526]"
                >
                  {allDailyChecked
                    ? "เอาติ๊กรายวันออกทั้งหมด"
                    : "ติ๊กรายวันทั้งหมด"}
                </button>
              )}
            </div>

            {taskGroups.map((groupSection) => (
              <div key={groupSection.id} className="space-y-1">
                <p className="text-xs font-medium text-[#a1a5a6]">
                  {groupSection.label}
                </p>
                {groupSection.items.map(({ task, index }) =>
                  typeof task === "string" || !task.groups ? (
                    <label
                      key={typeof task === "string" ? task : task.label}
                      className="flex min-h-10 cursor-pointer items-center gap-3 border-t border-[#2a2d30] py-2 text-sm"
                    >
                      <input
                        type="checkbox"
                        checked={Boolean(checks[index])}
                        onChange={(event) => {
                          setDirty(true);
                          setChecks((prev) => ({
                            ...prev,
                            [index]: event.target.checked,
                          }));
                        }}
                      />
                      {typeof task === "string" ? task : task.label}
                    </label>
                  ) : (
                    <fieldset
                      key={task.label}
                      className="border-t border-[#2a2d30] py-2.5"
                    >
                      <legend className="text-sm text-[#deded9]">
                        {task.label}
                      </legend>
                      <div className="mt-2 grid gap-2 sm:grid-cols-2">
                        {task.groups.map((group, groupIndex) => (
                          <div
                            key={group}
                            className="rounded-lg border border-[#34383a] p-2.5"
                          >
                            <p className="mb-1 text-xs text-[#a1a5a6]">{group}</p>
                            {task.subtasks ? (
                              task.subtasks.map((subtask, subtaskIndex) => {
                                const key = `${index}:${groupIndex}:${subtaskIndex}`;
                                return (
                                  <label
                                    key={subtask}
                                    className="flex min-h-9 cursor-pointer items-center gap-2 py-1 text-sm"
                                  >
                                    <input
                                      type="checkbox"
                                      checked={Boolean(checks[key])}
                                      onChange={(event) => {
                                        setDirty(true);
                                        setChecks((prev) => ({
                                          ...prev,
                                          [key]: event.target.checked,
                                        }));
                                      }}
                                    />
                                    {subtask}
                                  </label>
                                );
                              })
                            ) : (
                              <label className="flex min-h-9 cursor-pointer items-center gap-2 py-1 text-sm">
                                <input
                                  type="checkbox"
                                  checked={Boolean(
                                    checks[`${index}:${groupIndex}`],
                                  )}
                                  onChange={(event) => {
                                    setDirty(true);
                                    setChecks((prev) => ({
                                      ...prev,
                                      [`${index}:${groupIndex}`]:
                                        event.target.checked,
                                    }));
                                  }}
                                />
                                ทำแล้ว
                              </label>
                            )}
                          </div>
                        ))}
                      </div>
                    </fieldset>
                  ),
                )}
              </div>
            ))}
          </div>
        )}

        <label className="text-sm text-[#adb0b0]">
          รายละเอียดเพิ่มเติม (แสดงในหน้าผู้ชม)
          <input
            className={field}
            maxLength="120"
            value={values.note}
            onChange={(event) => set("note", event.target.value)}
            placeholder="บันทึกเพิ่มเติม (ถ้ามี)"
          />
        </label>

        <label className="text-sm text-[#adb0b0]">
          วันที่
          <input
            className={field}
            type="date"
            max={backdate ? yesterday() : today()}
            required
            value={values.date}
            onChange={(event) => handleDateChange(event.target.value)}
          />
          {backdate && (
            <small className="mt-1 block text-xs text-[#a1a5a6]">
              เลือกวันที่ก่อนหน้านี้ที่ยังไม่ได้บันทึก (ระบบเลือกวันล่าสุดที่ว่างให้อัตโนมัติ)
            </small>
          )}
          {!isEditing && canRepeatSameDay && sameDateExistingCount > 0 && (
            <small className="mt-1 block text-xs text-[#c1c9a3]">
              บันทึกเพิ่มเป็นครั้งที่ {sameDateExistingCount + 1} ของวันที่เลือก
            </small>
          )}
        </label>

        {formError && (
          <p
            role="alert"
            className="rounded-lg border border-[#57352f] bg-[#251918] px-3 py-2 text-xs text-[#dfa197]"
          >
            {formError}
          </p>
        )}

        <div className="flex justify-end gap-2">
          <button type="button" className={btn} onClick={close}>
            ยกเลิก
          </button>
          <button disabled={busy} className={btnPrimary}>
            {busy ? "กำลังบันทึก…" : isEditing ? "บันทึกการแก้ไข" : "บันทึก"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
