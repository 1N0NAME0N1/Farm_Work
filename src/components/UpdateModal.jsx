import { useState } from "react";
import {
  allowsSameDayRepeat,
  checklistChecksFor,
  currency,
  latestMissingPastDate,
  oculusLabel,
  oreLabel,
  servicesOf,
  tasksFor,
  today,
  yesterday,
} from "../constants/farming.js";
import { btn, field, Modal } from "./ui.jsx";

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
  const questFarm = selectedServices.some((service) =>
    ["world_quest", "story_quest"].includes(service),
  );

  const initialDate = isEditing
    ? editingEntry?.date || today()
    : backdate
      ? latestMissingPastDate(job)
      : today();

  const last =
    [...(job.updates || [])]
      .filter((entry) => !backdate || entry.date <= initialDate)
      .at(-1) || null;
  const [values, setValues] = useState(() => ({
    currencyStart: editingEntry?.currencyStart ?? last?.currencyEnd ?? 0,
    rollsStart: editingEntry?.rollsStart ?? last?.rollsEnd ?? 0,
    currencyEnd: editingEntry?.currencyEnd ?? "",
    rollsEnd: editingEntry?.rollsEnd ?? "",
    questsCompleted: editingEntry?.questsCompleted ?? "",
    note: editingEntry?.note || "",
    date: initialDate,
  }));

  const [checks, setChecks] = useState(() =>
    checklistChecksFor(job, job.game, initialDate, editingEntry),
  );

  const [oreCounts, setOreCounts] = useState(() =>
    Object.fromEntries(
      job.oreTypes.map((type) => {
        const existingLog = editingEntry?.oreLogs?.find(
          (log) => log.oreType === type,
        );
        if (existingLog) {
          return [type, { start: existingLog.start, end: existingLog.end }];
        }
        const previous = [...job.updates]
          .filter((entry) => !backdate || entry.date <= initialDate)
          .reverse()
          .find((entry) => entry.oreLogs?.some((log) => log.oreType === type));
        return [
          type,
          {
            start: previous?.oreLogs?.find((log) => log.oreType === type)?.end ?? 0,
            end: "",
          },
        ];
      }),
    ),
  );

  const [oculusCounts, setOculusCounts] = useState(() =>
    Object.fromEntries(
      job.oculusTypes.map((type) => {
        const existingLog = editingEntry?.oculusLogs?.find(
          (log) => log.oculusType === type,
        );
        if (existingLog) {
          return [type, { start: existingLog.start, end: existingLog.end }];
        }
        const previous = [...job.updates]
          .filter((entry) => !backdate || entry.date <= initialDate)
          .reverse()
          .find((entry) =>
            entry.oculusLogs?.some((log) => log.oculusType === type),
          );
        return [
          type,
          {
            start:
              previous?.oculusLogs?.find((log) => log.oculusType === type)?.end ?? 0,
            end: "",
          },
        ];
      }),
    ),
  );

  const [formError, setFormError] = useState("");
  const set = (key, value) => {
    setFormError("");
    setValues((prev) => ({ ...prev, [key]: value }));
  };

  const sameDateExistingCount = job.updates.filter(
    (entry) =>
      entry.date === values.date &&
      (!isEditing || entry._sequence !== editingEntry._sequence),
  ).length;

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

  const handleSubmit = (event) => {
    event.preventDefault();
    setFormError("");

    if (!values.date) {
      setFormError("กรุณาระบุวันที่");
      return;
    }

    if (backdate && values.date >= today()) {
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

    if (questFarm) {
      const count = Number(values.questsCompleted);
      if (!Number.isInteger(count) || count < 1) {
        setFormError("จำนวนเควสที่ทำต้องเป็นจำนวนเต็มอย่างน้อย 1 เควส");
        return;
      }
      entry.questsCompleted = count;
    }

    if (selectedServices.includes("account_care")) {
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
    <Modal title={title} close={close} size="lg">
      <form className="grid gap-4" onSubmit={handleSubmit}>
        {gem && (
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
        )}

        {oreFarm && (
          <div className="grid gap-3">
            {job.oreTypes.map((type) => (
              <fieldset
                key={type}
                className="grid grid-cols-2 gap-3 rounded-lg border border-[#2c3032] p-3"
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
                className="grid grid-cols-2 gap-3 rounded-lg border border-[#2c3032] p-3"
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

        {questFarm && (
          <label className="text-sm text-[#adb0b0]">
            จำนวนเควสที่ทำวันนี้ (เป้าหมาย {job.targetQuests} เควส)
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

        {selectedServices.includes("account_care") && (
          <div className="rounded-xl border border-[#2c3032] bg-[#181a1c] p-4">
            <p className="mb-3 text-sm text-[#adb0b0]">เช็กลิสต์วันนี้</p>
            {tasksFor(job.game).map((task, i) =>
              typeof task === "string" || !task.groups ? (
                <label
                  key={typeof task === "string" ? task : task.label}
                  className="flex items-center gap-3 border-t border-[#292c2f] py-2.5 text-sm"
                >
                  <input
                    type="checkbox"
                    checked={Boolean(checks[i])}
                    onChange={(event) =>
                      setChecks((prev) => ({ ...prev, [i]: event.target.checked }))
                    }
                  />
                  {typeof task === "string" ? task : task.label}
                </label>
              ) : (
                <fieldset
                  key={task.label}
                  className="border-t border-[#292c2f] py-2.5"
                >
                  <legend className="text-sm text-[#deded9]">{task.label}</legend>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {task.groups.map((group, groupIndex) => (
                      <div
                        key={group}
                        className="rounded-lg border border-[#34383a] p-2.5"
                      >
                        <p className="mb-1 text-xs text-[#a1a5a6]">{group}</p>
                        {task.subtasks ? (
                          task.subtasks.map((subtask, subtaskIndex) => {
                            const key = `${i}:${groupIndex}:${subtaskIndex}`;
                            return (
                              <label
                                key={subtask}
                                className="flex items-center gap-2 py-1 text-sm"
                              >
                                <input
                                  type="checkbox"
                                  checked={Boolean(checks[key])}
                                  onChange={(event) =>
                                    setChecks((prev) => ({
                                      ...prev,
                                      [key]: event.target.checked,
                                    }))
                                  }
                                />
                                {subtask}
                              </label>
                            );
                          })
                        ) : (
                          <label className="flex items-center gap-2 py-1 text-sm">
                            <input
                              type="checkbox"
                              checked={Boolean(checks[`${i}:${groupIndex}`])}
                              onChange={(event) =>
                                setChecks((prev) => ({
                                  ...prev,
                                  [`${i}:${groupIndex}`]: event.target.checked,
                                }))
                              }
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
            max={backdate ? yesterday() : undefined}
            required
            value={values.date}
            onChange={(event) => {
              const nextDate = event.target.value;
              set("date", nextDate);
              if (!isEditing) {
                setChecks(checklistChecksFor(job, job.game, nextDate));
              }
            }}
          />
          {backdate && (
            <small className="mt-1 block text-xs text-[#929697]">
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
          <p role="alert" className="text-xs text-[#dfa197]">
            {formError}
          </p>
        )}

        <div className="flex justify-end gap-2">
          <button type="button" className={btn} onClick={close}>
            ยกเลิก
          </button>
          <button
            disabled={busy}
            className="rounded-lg bg-[#a9b08d] px-4 py-2 text-sm font-semibold text-[#11130e] transition hover:bg-[#bcc59f] disabled:opacity-60"
          >
            {busy ? "กำลังบันทึก…" : isEditing ? "บันทึกการแก้ไข" : "บันทึก"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
