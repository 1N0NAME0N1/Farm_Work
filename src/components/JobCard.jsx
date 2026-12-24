import { useEffect, useRef, useState } from "react";
import genshinIcon from "../../assets/genshin-icon.jpg";
import wuwaIcon from "../../assets/wuwa-icon.jpg";
import {
  allowsSameDayRepeat,
  currency,
  dateText,
  games,
  money,
  serviceOptions,
  summarizeJobProgress,
  today,
} from "../constants/farming.js";
import { supportsCustomerMessage } from "../lib/customerMessage.js";
import { btn, btnPrimary, Status } from "./ui.jsx";

export default function JobCard({
  job,
  onDetail,
  onEdit,
  onUpdate,
  onCopyMessage,
  readOnly = false,
  reportedToday = false,
  carriedOver = false,
}) {
  const [copied, setCopied] = useState(false);
  const copyTimer = useRef(null);

  useEffect(
    () => () => {
      if (copyTimer.current) window.clearTimeout(copyTimer.current);
    },
    [],
  );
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
    reportDates,
    reportedDays,
  } = summarizeJobProgress(job);

  const details = [];
  if (selectedServices.includes("gem_farm")) {
    details.push(
      `${gems.toLocaleString("th-TH")} / ${job.targetGems.toLocaleString("th-TH")} ${currency[job.game]} (${gemProgress}%)`,
    );
  }
  if (selectedServices.includes("ore_farm")) {
    const doneOres = job.oreTypes.filter(
      (type) =>
        Number(job.oreTargets?.[type]) > 0 &&
        (oreTotals[type] || 0) >= Number(job.oreTargets[type]),
    ).length;
    details.push(`แร่ครบ ${doneOres}/${job.oreTypes.length}`);
  }
  if (selectedServices.includes("oculus_farm")) {
    const doneOculi = job.oculusTypes.filter(
      (type) =>
        Number(job.oculusTargets?.[type]) > 0 &&
        (oculusTotals[type] || 0) >= Number(job.oculusTargets[type]),
    ).length;
    details.push(`คูลัสครบ ${doneOculi}/${job.oculusTypes.length}`);
  }
  if (selectedServices.includes("shrine_upgrade")) {
    const done = job.shrineTypes.filter((type) => (shrineLevels[type] || 0) >= Number(job.shrineTargets?.[type])).length;
    details.push(`จุดบูชาถึงเป้า ${done}/${job.shrineTypes.length}`);
  }
  if (selectedServices.includes("material_farm")) details.push(`เก็บของ ${job.materialTypes.filter((type) => (materialTotals[type] || 0) >= Number(job.materialTargets[type])).length}/${job.materialTypes.length}`);
  if (selectedServices.includes("monster_farm")) details.push(`ตบมอน ${job.monsterTypes.filter((type) => (monsterTotals[type] || 0) >= Number(job.monsterTargets[type])).length}/${job.monsterTypes.length}`);
  if (
    selectedServices.some((service) =>
      ["world_quest", "story_quest"].includes(service),
    )
  ) {
    details.push(
      `${completedQuests.toLocaleString("th-TH")} / ${job.targetQuests.toLocaleString("th-TH")} เควส`,
    );
  }
  if (selectedServices.includes("account_care")) {
    details.push(`${reportedDays} / ${job.durationDays} วัน`);
  }

  const categoryNames = selectedServices
    .map((service) => serviceOptions.find(([value]) => value === service)?.[1])
    .filter(Boolean)
    .join(" · ");

  const todayDate = today();
  const canRepeatSameDay = allowsSameDayRepeat(job);
  const canRecordToday =
    Boolean(onUpdate) &&
    job.status === "active" &&
    (!reportedToday || canRepeatSameDay);
  const canCopyMessage =
    !readOnly &&
    reportedToday &&
    Boolean(onCopyMessage) &&
    supportsCustomerMessage(job);

  const handleCopyMessage = async () => {
    const ok = await onCopyMessage?.(job);
    if (!ok) return;
    setCopied(true);
    if (copyTimer.current) window.clearTimeout(copyTimer.current);
    copyTimer.current = window.setTimeout(() => setCopied(false), 2000);
  };

  return (
    <article
      id={`job-${job.id}`}
      className="flex flex-col rounded-xl border border-[#2a2d30] bg-[#141618] p-4 transition hover:border-[#585b47]"
    >
      <div className="flex min-w-0 items-start gap-3">
        <img
          src={job.game === "genshin" ? genshinIcon : wuwaIcon}
          alt={games[job.game]}
          className="h-11 w-11 shrink-0 rounded-lg border border-[#2a2d30] object-cover"
        />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <Status status={job.status} />
            {carriedOver && (
              <span className="rounded bg-[#212523] px-2 py-0.5 text-xs text-[#c1c9a3]">
                ค้างจากเดือนก่อน
              </span>
            )}
            {reportedToday && job.status === "active" && (
              <span className="rounded border border-[#585b47] bg-[#212523] px-2 py-0.5 text-xs text-[#d0d6c3]">
                บันทึกวันนี้แล้ว
              </span>
            )}
          </div>
          <h3 className="mt-2 break-words text-sm font-semibold text-[#e9e9e4]">
            {job.title}
          </h3>
          <p className="mt-1 break-words text-xs text-[#a1a5a6]">
            {[!readOnly && job.client, categoryNames, `เริ่ม ${dateText(job.date)}`]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </div>
      </div>

      {details.length > 0 && (
        <p className="mt-3 break-words text-xs font-medium text-[#deded9] tabular-nums">
          {details.join(" · ")}
        </p>
      )}

      {selectedServices.includes("gem_farm") && (
        <div className="mt-2 flex items-center gap-2">
          <div
            role="progressbar"
            aria-valuenow={gemProgress}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="ความคืบหน้าฟาร์มเจม"
            className="h-1.5 flex-1 rounded-full bg-[#2a2d30]"
          >
            <div
              className="h-full rounded-full bg-[#a9b08d]"
              style={{ width: `${gemProgress}%` }}
            />
          </div>
          <span className="text-xs tabular-nums text-[#a1a5a6]">
            {gemProgress}%
          </span>
        </div>
      )}

      <div className="mt-3 border-t border-[#2a2d30] pt-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs text-[#a1a5a6] tabular-nums">
            รายงาน {reportDates.length} วัน
            {job.updates.length > reportDates.length
              ? ` (${job.updates.length} ครั้ง)`
              : ""}
          </span>
          {reportDates.length ? (
            <div
              className="flex flex-wrap gap-1.5"
              aria-label={`วันที่รายงานล่าสุด (${reportDates.length} วัน)`}
            >
              {reportDates.slice(-4).map((date) => {
                const isTodayMark = date === todayDate;
                return (
                  <time
                    key={date}
                    dateTime={date}
                    className={`rounded-md border px-2 py-0.5 text-xs tabular-nums ${
                      isTodayMark
                        ? "border-[#585b47] bg-[#212523] text-[#d0d6c3]"
                        : "border-[#34383a] text-[#deded9]"
                    }`}
                  >
                    {new Intl.DateTimeFormat("th-TH", {
                      day: "numeric",
                      month: "short",
                    }).format(new Date(`${date}T00:00:00`))}
                  </time>
                );
              })}
            </div>
          ) : (
            <span className="text-xs text-[#a1a5a6]">ยังไม่มีบันทึก</span>
          )}
        </div>
      </div>

      <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-3">
        {!readOnly ? (
          <span className="text-sm font-semibold tabular-nums text-[#e9e9e4]">
            {money(job.agreedAmount)}
          </span>
        ) : (
          <span className="text-xs text-[#a1a5a6]">กดดูประวัติรายวัน</span>
        )}
        <div className="flex flex-wrap items-center gap-1.5">
          {canCopyMessage && (
            <button
              type="button"
              onClick={handleCopyMessage}
              className="min-h-10 rounded-lg border border-[#585b47] bg-[#212523] px-3 py-2 text-xs text-[#d0d6c3] transition hover:border-[#80896b] hover:bg-[#2a2f26]"
            >
              {copied ? "คัดลอกแล้ว ✓" : "คัดลอกข้อความ"}
            </button>
          )}
          <button
            type="button"
            onClick={onDetail}
            className="min-h-10 rounded-lg border border-[#34383a] px-3 py-2 text-xs text-[#e9e9e4] transition hover:border-[#585b47] hover:bg-white/5"
          >
            ดูรายละเอียด
          </button>
        </div>
      </div>

      {(canRecordToday || onEdit) && (
        <div className="mt-3 flex gap-2 border-t border-[#2a2d30] pt-3">
          {canRecordToday && (
            <button
              type="button"
              onClick={onUpdate}
              className={`${btnPrimary} min-h-10 flex-1 px-3 py-2 text-xs`}
            >
              {reportedToday ? "บันทึกเพิ่มวันนี้" : "บันทึกรายวัน"}
            </button>
          )}
          {onEdit && (
            <button
              type="button"
              onClick={onEdit}
              className={`${btn} min-h-10 ${!canRecordToday ? "flex-1" : ""} px-3 py-2 text-xs`}
            >
              แก้ไข
            </button>
          )}
        </div>
      )}
    </article>
  );
}
