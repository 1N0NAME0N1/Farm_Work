import {
  allowsSameDayRepeat,
  checklistProgress,
  currency,
  dateText,
  games,
  money,
  oculusLabel,
  oreLabel,
  serviceOptions,
  shrines,
  materials,
  monsterTasks,
  summarizeJobProgress,
  today,
} from "../constants/farming.js";
import {
  entryHasMessageData,
  supportsCustomerMessage,
} from "../lib/customerMessage.js";
import { btn, btnDanger, btnPrimary, Modal, Status } from "./ui.jsx";

export default function DetailModal({
  job,
  readOnly = false,
  reportedToday = false,
  busy = false,
  close,
  onCopyLink,
  onOpenMessage,
  onCopyMessage,
  onEdit,
  onUpdate,
  onBackdate,
  onEditEntry,
  onDeleteEntry,
  onDelete,
  calendarMonth,
  setCalendarMonth,
  careDate,
  setCareDate,
}) {
  const {
    selectedServices,
    gems,
    gemProgress,
    oreTotals,
    oculusTotals,
    shrineLevels,
    materialTotals,
    monsterTotals,
    completedQuests,
    reportedDays,
  } = summarizeJobProgress(job);

  const canRepeatSameDay = allowsSameDayRepeat(job);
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

  const todayDate = today();
  const days = new Date(`${calendarMonth}-01T00:00:00`);
  const monthEntries = job.updates.filter((entry) =>
    entry.date?.startsWith(calendarMonth),
  );
  const entriesByDate = monthEntries.reduce(
    (map, entry) => ((map[entry.date] ||= []).push(entry), map),
    {},
  );
  const startOffset = days.getDay();
  const daysInMonth = new Date(
    days.getFullYear(),
    days.getMonth() + 1,
    0,
  ).getDate();
  const moveMonth = (amount) => {
    const next = new Date(days.getFullYear(), days.getMonth() + amount, 1);
    setCalendarMonth(
      `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, "0")}`,
    );
  };
  const selectedCareEntries = entriesByDate[careDate] || [];

  const categoryNames = selectedServices
    .map((service) => serviceOptions.find(([value]) => value === service)?.[1])
    .filter(Boolean)
    .join(" · ");

  const dateTotals = {};
  const roundMap = new Map();
  for (const entry of job.updates) {
    if (!entry.date) continue;
    dateTotals[entry.date] = (dateTotals[entry.date] || 0) + 1;
    roundMap.set(entry, dateTotals[entry.date]);
  }

  const sortedUpdatesDesc = [...job.updates].sort(
    (a, b) =>
      (b.date || "").localeCompare(a.date || "") ||
      (b._sequence ?? 0) - (a._sequence ?? 0),
  );

  const canMessage = !readOnly && supportsCustomerMessage(job);
  const canRecordToday =
    !readOnly &&
    Boolean(onUpdate) &&
    job.status === "active" &&
    (!reportedToday || canRepeatSameDay);

  return (
    <Modal
      title={job.title}
      close={close}
      size="xl"
      headerActions={
        (canMessage && onOpenMessage) || onCopyLink ? (
          <>
            {canMessage && onOpenMessage && (
              <button
                type="button"
                onClick={() => onOpenMessage(job)}
                className="min-h-10 rounded-lg border border-[#585b47] bg-[#212523] px-3 py-1.5 text-xs font-medium text-[#d0d6c3] transition hover:border-[#80896b] hover:bg-[#2a2f26]"
              >
                ข้อความส่งลูกค้า
              </button>
            )}
            {onCopyLink && (
              <button
                type="button"
                onClick={() => onCopyLink(job)}
                className="min-h-10 rounded-lg border border-[#34383a] bg-[#1b1e20] px-3 py-1.5 text-xs font-medium text-[#deded9] transition hover:border-[#585b47] hover:bg-[#222526]"
              >
                คัดลอกลิงก์
              </button>
            )}
          </>
        ) : null
      }
    >
      <div className="-mt-2 mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 text-sm text-[#a1a5a6]">
          <span>{games[job.game]}</span>
          {!readOnly && (
            <>
              <span className="text-[#a1a5a6]">/</span>
              <span>ลูกค้า: {job.client || "-"}</span>
            </>
          )}
          <span className="text-[#a1a5a6]">/</span>
          <span>เริ่ม {dateText(job.date)}</span>
          <span className="text-[#a1a5a6]">/</span>
          <span>{categoryNames}</span>
        </div>
        <Status status={job.status} />
      </div>

      {!readOnly && (
        <div className="mb-5 grid gap-3 md:grid-cols-3">
          <div className="rounded-xl border border-[#34383a] bg-[#191b1d] p-4">
            <p className="text-xs text-[#a1a5a6]">
              {job.status === "completed" ? "รายได้ที่นับแล้ว" : "รายได้หลังปิดงาน"}
            </p>
            <strong className="mt-1 block text-2xl tabular-nums text-[#d0d6c3]">
              {money(job.status === "completed" ? job.agreedAmount : 0)}
            </strong>
            <p className="mt-1 text-xs text-[#a1a5a6]">
              ค่าจ้างที่ตกลง: {money(job.agreedAmount)}
            </p>
          </div>
          <section className="rounded-xl border border-[#2a2d30] bg-[#181a1c] p-4 md:col-span-2">
            <h3 className="text-xs font-medium text-[#a1a5a6]">เงื่อนไขของลูกค้า</h3>
            <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6 text-[#deded9]">
              {job.customerConditions?.trim() || "ไม่มีเงื่อนไขเพิ่มเติม"}
            </p>
          </section>
        </div>
      )}

      {/* ภาพรวมความคืบหน้าทุกหมวดที่เปิดไว้ */}
      <section className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {gem && (
          <div className="rounded-xl border border-[#2a2d30] bg-[#181a1c] p-4">
            <div className="flex items-center justify-between text-xs text-[#a1a5a6]">
              <span>ฟาร์ม{currency[job.game]}</span>
              <span className="tabular-nums text-[#d0d6c3]">{gemProgress}%</span>
            </div>
            <strong className="mt-1 block text-lg tabular-nums text-[#e9e9e4]">
              {gems.toLocaleString("th-TH")} /{" "}
              {job.targetGems.toLocaleString("th-TH")} {currency[job.game]}
            </strong>
            <div
              role="progressbar"
              aria-valuenow={gemProgress}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="ความคืบหน้าฟาร์มเจม"
              className="mt-2.5 h-1.5 w-full rounded-full bg-[#2a2d30]"
            >
              <div
                className="h-full rounded-full bg-[#a9b08d]"
                style={{ width: `${gemProgress}%` }}
              />
            </div>
          </div>
        )}

        {oreFarm && (
          <div className="rounded-xl border border-[#2a2d30] bg-[#181a1c] p-4">
            <p className="text-xs text-[#a1a5a6]">ฟาร์มแร่รายชนิด</p>
            <ul className="mt-2 space-y-1.5 text-xs">
              {job.oreTypes.map((type) => {
                const earned = oreTotals[type] || 0;
                const target = Number(job.oreTargets?.[type] || 0);
                const done = target > 0 && earned >= target;
                return (
                  <li
                    key={type}
                    className="flex items-center justify-between gap-2"
                  >
                    <span className="text-[#deded9]">{oreLabel(type)}</span>
                    <span
                      className={`tabular-nums ${done ? "text-[#b5c7ba]" : "text-[#a1a5a6]"}`}
                    >
                      {earned.toLocaleString("th-TH")} /{" "}
                      {target.toLocaleString("th-TH")}
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        {oculusFarm && (
          <div className="rounded-xl border border-[#2a2d30] bg-[#181a1c] p-4">
            <p className="text-xs text-[#a1a5a6]">ฟาร์มคูลัสรายประเภท</p>
            <ul className="mt-2 space-y-1.5 text-xs">
              {job.oculusTypes.map((type) => {
                const earned = oculusTotals[type] || 0;
                const target = Number(job.oculusTargets?.[type] || 0);
                const done = target > 0 && earned >= target;
                return (
                  <li
                    key={type}
                    className="flex items-center justify-between gap-2"
                  >
                    <span className="text-[#deded9]">{oculusLabel(type)}</span>
                    <span
                      className={`tabular-nums ${done ? "text-[#b5c7ba]" : "text-[#a1a5a6]"}`}
                    >
                      {earned.toLocaleString("th-TH")} /{" "}
                      {target.toLocaleString("th-TH")}
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        {shrineUpgrade && (
          <div className="rounded-xl border border-[#2a2d30] bg-[#181a1c] p-4">
            <p className="text-xs text-[#a1a5a6]">ความคืบหน้าจุดบูชา</p>
            <ul className="mt-2 space-y-1.5 text-xs">
              {job.shrineTypes.map((type) => {
                const level = shrineLevels[type] || 0;
                const target = Number(job.shrineTargets?.[type] || 0);
                const done = level >= target;
                return <li key={type} className="flex items-center justify-between gap-2">
                  <span className="text-[#deded9]">{shrines.find(([key]) => key === type)?.[1] || type}</span>
                  <span className={`tabular-nums ${done ? "text-[#b5c7ba]" : "text-[#a1a5a6]"}`}>Lv. {level} / {target}</span>
                </li>;
              })}
            </ul>
          </div>
        )}
        {[{ enabled: materialFarm, types: job.materialTypes, targets: job.materialTargets, totals: materialTotals, items: materials, title: "เก็บของ / วัตถุดิบ", unit: "ชิ้น / ตัว" }, { enabled: monsterFarm, types: job.monsterTypes, targets: job.monsterTargets, totals: monsterTotals, items: monsterTasks, title: "ตบมอน", unit: "รอบ" }].filter((group) => group.enabled).map((group) => <div key={group.title} className="rounded-xl border border-[#2a2d30] bg-[#181a1c] p-4"><p className="text-xs text-[#a1a5a6]">{group.title}</p><ul className="mt-2 space-y-1.5 text-xs">{group.types.map((type) => { const total = group.totals[type] || 0; const target = Number(group.targets[type] || 0); const done = total >= target; return <li key={type} className="flex items-center justify-between gap-2"><span className="text-[#deded9]">{group.items.find(([key]) => key === type)?.[1] || type}</span><span className={`tabular-nums ${done ? "text-[#b5c7ba]" : "text-[#a1a5a6]"}`}>{total} / {target} {group.unit}</span></li>; })}</ul></div>)}

        {questFarm && (
          <div className="rounded-xl border border-[#2a2d30] bg-[#181a1c] p-4">
            <p className="text-xs text-[#a1a5a6]">ความคืบหน้าเควส</p>
            <strong className="mt-1 block text-lg tabular-nums text-[#e9e9e4]">
              {completedQuests.toLocaleString("th-TH")} /{" "}
              {job.targetQuests.toLocaleString("th-TH")} เควส
            </strong>
            <p className="mt-1 text-xs text-[#a1a5a6]">
              รายงานแล้ว {reportedDays} วัน
            </p>
          </div>
        )}

        {accountCare && (
          <div className="rounded-xl border border-[#2a2d30] bg-[#181a1c] p-4">
            <p className="text-xs text-[#a1a5a6]">ดูแลไอดี</p>
            <strong className="mt-1 block text-lg tabular-nums text-[#e9e9e4]">
              {reportedDays} / {job.durationDays} วัน
            </strong>
            <p className="mt-1 text-xs text-[#a1a5a6]">
              นับจากจำนวนวันที่บันทึกเช็กลิสต์
            </p>
          </div>
        )}
      </section>

      <div
        className={`grid gap-6 ${accountCare ? "lg:grid-cols-[1.05fr_1fr]" : ""}`}
      >
        {accountCare && (
          <section>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-semibold text-[#e9e9e4]">
                ปฏิทินเช็กลิสต์รายวัน
              </h3>
              <div className="flex items-center gap-3 text-xs text-[#a1a5a6]">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm border border-[#585b47] bg-[#191b1d]" />
                  มีบันทึก
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm ring-1 ring-[#a9b08d]" />
                  วันนี้
                </span>
              </div>
            </div>
            <div className="rounded-xl border border-[#2a2d30] p-3">
              <div className="mb-3 flex items-center justify-between">
                <button
                  type="button"
                  className={`${btn} min-h-11 min-w-11 px-3`}
                  aria-label="เดือนก่อน"
                  onClick={() => moveMonth(-1)}
                >
                  ‹
                </button>
                <strong className="text-sm">
                  {new Intl.DateTimeFormat("th-TH", {
                    month: "long",
                    year: "numeric",
                  }).format(days)}
                </strong>
                <button
                  type="button"
                  className={`${btn} min-h-11 min-w-11 px-3`}
                  aria-label="เดือนถัดไป"
                  onClick={() => moveMonth(1)}
                >
                  ›
                </button>
              </div>
              <div className="grid grid-cols-7 gap-1 text-center text-xs text-[#a1a5a6]">
                {["อา", "จ", "อ", "พ", "พฤ", "ศ", "ส"].map((label) => (
                  <span key={label}>{label}</span>
                ))}
              </div>
              <div className="mt-1 grid grid-cols-7 gap-1">
                {Array.from({ length: startOffset }, (_, i) => (
                  <span key={`empty-${i}`} />
                ))}
                {Array.from({ length: daysInMonth }, (_, i) => {
                  const date = `${calendarMonth}-${String(i + 1).padStart(2, "0")}`;
                  const records = entriesByDate[date] || [];
                  const { done, total } = checklistProgress(
                    records.at(-1)?.checklist || [],
                  );
                  const isToday = date === todayDate;
                  const cellLabel = `${dateText(date)}${
                    records.length
                      ? ` · บันทึกแล้ว ${done}/${total} รายการ`
                      : " · ไม่มีบันทึก"
                  }`;
                  return (
                    <button
                      type="button"
                      key={date}
                      aria-label={cellLabel}
                      aria-pressed={careDate === date}
                      onClick={() => setCareDate(date)}
                      className={`flex min-h-11 flex-col items-center justify-center rounded-md text-xs tabular-nums transition ${
                        careDate === date
                          ? "bg-[#343a2a] font-semibold text-[#e1e6d1]"
                          : records.length
                            ? "border border-[#585b47] bg-[#191b1d] text-[#deded9]"
                            : "text-[#deded9] hover:bg-[#222526]"
                      } ${isToday ? "ring-1 ring-[#a9b08d]" : ""}`}
                    >
                      <span>{i + 1}</span>
                      {records.length > 0 && (
                        <small className="text-xs leading-tight text-[#c5cdb0]">
                          {done}/{total}
                        </small>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mt-3 max-h-60 overflow-auto rounded-lg border border-[#2a2d30] p-3">
              <strong className="text-sm">{dateText(careDate)}</strong>
              {selectedCareEntries.length ? (
                selectedCareEntries.map((entry, i) => {
                  const { done, total } = checklistProgress(entry.checklist || []);
                  return (
                    <div key={entry._sequence ?? i} className="mt-2">
                      <p className="text-xs text-[#c5cdb0]">
                        ทำแล้ว {done}/{total} รายการ
                      </p>
                      {entry.note && (
                        <p className="text-xs text-[#a1a5a6]">{entry.note}</p>
                      )}
                      <ul className="mt-2 grid gap-1 sm:grid-cols-2">
                        {(entry.checklist || []).map((item) => (
                          <li
                            key={item.label}
                            className={`text-xs ${item.done ? "text-[#d0d6c3]" : "text-[#a1a5a6]"}`}
                          >
                            {item.done ? "[✓]" : "[ ]"} {item.label}
                            {item.groups?.map((group) => (
                              <ul
                                key={group.label}
                                className="ml-3 mt-1 text-[#a1a5a6]"
                              >
                                <li>
                                  {group.done ? "[✓]" : "[ ]"} {group.label}
                                </li>
                                {group.subtasks?.map((subtask) => (
                                  <li key={subtask.label} className="ml-3">
                                    {subtask.done ? "[✓]" : "[ ]"} {subtask.label}
                                  </li>
                                ))}
                              </ul>
                            ))}
                          </li>
                        ))}
                      </ul>
                    </div>
                  );
                })
              ) : (
                <p className="mt-2 text-xs text-[#a1a5a6]">ไม่มีบันทึกในวันนี้</p>
              )}
            </div>
          </section>
        )}

        <section>
          <h3 className="mb-3 font-semibold text-[#e9e9e4]">
            ประวัติความคืบหน้ารายวัน ({sortedUpdatesDesc.length} รายการ)
          </h3>
          <div className="max-h-[26rem] space-y-2.5 overflow-auto pr-1">
            {sortedUpdatesDesc.map((entry, index) => (
              <article
                key={entry._sequence ?? `${entry.date}-${index}`}
                className="rounded-lg border border-[#2a2d30] bg-[#181a1c] p-3.5 text-sm"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <strong className="text-[#e9e9e4]">
                      {dateText(entry.date)}
                    </strong>
                    {dateTotals[entry.date] > 1 && (
                      <span className="rounded bg-[#212523] px-2 py-0.5 text-xs text-[#c1c9a3]">
                        ครั้งที่ {roundMap.get(entry)}
                      </span>
                    )}
                  </div>
                  {!readOnly && entry._sequence != null && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      {canMessage &&
                        onCopyMessage &&
                        entryHasMessageData(job, entry) && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => onCopyMessage(job, entry)}
                            className="min-h-9 rounded-md border border-[#585b47] bg-[#212523] px-3 py-1.5 text-xs text-[#d0d6c3] hover:border-[#80896b] hover:bg-[#2a2f26] disabled:opacity-60"
                          >
                            คัดลอกข้อความ
                          </button>
                        )}
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => onEditEntry?.(entry)}
                        className="min-h-9 rounded-md border border-[#34383a] bg-[#1b1e20] px-3 py-1.5 text-xs text-[#deded9] hover:border-[#585b47] hover:bg-[#222526] disabled:opacity-60"
                      >
                        แก้ไข
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => onDeleteEntry?.(entry)}
                        className="min-h-9 rounded-md border border-[#57352f] bg-[#251918] px-3 py-1.5 text-xs text-[#dfa197] hover:bg-[#312120] disabled:opacity-60"
                      >
                        ลบ
                      </button>
                    </div>
                  )}
                </div>

                <div className="mt-2 space-y-1.5 text-xs text-[#a1a5a6] tabular-nums">
                  {gem && entry.gemsEarned != null && (
                    <p>
                      <span className="font-medium text-[#d0d6c3]">
                        +{Number(entry.gemsEarned || 0).toLocaleString("th-TH")}{" "}
                        {currency[job.game]} · +
                        {Number(entry.rollsEarned || 0).toLocaleString("th-TH")}{" "}
                        โรล
                      </span>{" "}
                      ({Number(entry.currencyStart || 0).toLocaleString("th-TH")}{" "}
                      → {Number(entry.currencyEnd || 0).toLocaleString("th-TH")}{" "}
                      {currency[job.game]} ·{" "}
                      {Number(entry.rollsStart || 0).toLocaleString("th-TH")} →{" "}
                      {Number(entry.rollsEnd || 0).toLocaleString("th-TH")} โรล)
                    </p>
                  )}

                  {(entry.oreLogs || []).length > 0 && (
                    <ul className="grid gap-1 sm:grid-cols-2">
                      {entry.oreLogs.map((log) => (
                        <li key={log.oreType}>
                          {oreLabel(log.oreType)}:{" "}
                          {Number(log.start || 0).toLocaleString("th-TH")} →{" "}
                          {Number(log.end || 0).toLocaleString("th-TH")} · +
                          {Number(log.earned || 0).toLocaleString("th-TH")}
                        </li>
                      ))}
                    </ul>
                  )}

                  {(entry.oculusLogs || []).length > 0 && (
                    <ul className="grid gap-1 sm:grid-cols-2">
                      {entry.oculusLogs.map((log) => (
                        <li key={log.oculusType}>
                          {oculusLabel(log.oculusType)}:{" "}
                          {Number(log.start || 0).toLocaleString("th-TH")} →{" "}
                          {Number(log.end || 0).toLocaleString("th-TH")} · +
                          {Number(log.earned || 0).toLocaleString("th-TH")}
                        </li>
                      ))}
                    </ul>
                  )}
                  {(entry.shrineLogs || []).length > 0 && (
                    <ul className="mt-1 space-y-0.5 text-[#d0d6c3]">
                      {entry.shrineLogs.map((log) => (
                        <li key={log.shrineType}>{shrines.find(([type]) => type === log.shrineType)?.[1] || log.shrineType}: Lv. {log.start} → Lv. {log.end}</li>
                      ))}
                    </ul>
                  )}
                  {[...(entry.materialLogs || []).map((log) => ({ ...log, label: materials.find(([type]) => type === log.materialType)?.[1] || log.materialType })), ...(entry.monsterLogs || []).map((log) => ({ ...log, label: monsterTasks.find(([type]) => type === log.monsterType)?.[1] || log.monsterType }))].map((log) => <p key={log.label}>{log.label}: {log.start} → {log.end} (+{log.earned})</p>)}

                  {entry.questsCompleted != null && (
                    <p className="text-[#d0d6c3]">
                      ทำเควส +
                      {Number(entry.questsCompleted).toLocaleString("th-TH")}{" "}
                      เควส
                    </p>
                  )}

                  {entry.checklist?.length > 0 && (
                    <p>
                      เช็กลิสต์ {checklistProgress(entry.checklist).done}/
                      {checklistProgress(entry.checklist).total} รายการ
                    </p>
                  )}

                  {entry.note && (
                    <p className="pt-1 text-[#deded9]">หมายเหตุ: {entry.note}</p>
                  )}
                </div>
              </article>
            ))}

            {!sortedUpdatesDesc.length && (
              <p className="rounded-lg border border-[#2a2d30] p-4 text-sm text-[#a1a5a6]">
                ยังไม่มีรายการบันทึก
              </p>
            )}
          </div>
        </section>
      </div>

      {!readOnly && (
        <div className="mt-6 flex flex-wrap justify-end gap-2 border-t border-[#2a2d30] pt-4">
          <button
            type="button"
            disabled={busy}
            className={btnDanger}
            onClick={onDelete}
          >
            ลบงาน
          </button>
          <button
            type="button"
            disabled={busy}
            className={btn}
            onClick={onEdit}
          >
            แก้ไขงาน
          </button>
          {job.status === "active" && onBackdate && (
            <button
              type="button"
              disabled={busy}
              className={btn}
              onClick={onBackdate}
            >
              บันทึกย้อนหลัง
            </button>
          )}
          {canRecordToday && (
            <button
              type="button"
              disabled={busy}
              className={btnPrimary}
              onClick={onUpdate}
            >
              {reportedToday
                ? "บันทึกเพิ่มวันนี้"
                : selectedServices.length > 1
                  ? "บันทึกวันนี้"
                  : gem
                    ? "บันทึกยอดวันนี้"
                    : oreFarm
                      ? "บันทึกจำนวนแร่วันนี้"
                      : oculusFarm
                        ? "บันทึกจำนวนคูลัสวันนี้"
                        : questFarm
                          ? "บันทึกจำนวนเควสวันนี้"
                          : "เช็กลิสต์วันนี้"}
            </button>
          )}
        </div>
      )}
    </Modal>
  );
}
