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
} from "../constants/farming.js";
import { btn } from "./ui.jsx";

export default function JobCard({
  job,
  onDetail,
  onEdit,
  onUpdate,
  readOnly = false,
  reportedToday = false,
  carriedOver = false,
}) {
  const {
    selectedServices,
    gems,
    gemProgress,
    oreTotals,
    oculusTotals,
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
  if (
    selectedServices.some((service) =>
      ["world_quest", "story_quest"].includes(service),
    )
  ) {
    details.push(`${completedQuests} / ${job.targetQuests} เควส`);
  }
  if (selectedServices.includes("account_care")) {
    details.push(`${job.durationDays} วัน · บันทึกแล้ว ${reportedDays} วัน`);
  }

  const categoryNames = selectedServices
    .map((service) => serviceOptions.find(([value]) => value === service)?.[1])
    .filter(Boolean)
    .join(", ");

  const description = [
    !readOnly && job.client,
    categoryNames,
    `เริ่ม ${dateText(job.date)}`,
    details.join(" · "),
  ]
    .filter(Boolean)
    .join(" / ");

  const canRepeatSameDay = allowsSameDayRepeat(job);
  const canRecordToday =
    Boolean(onUpdate) &&
    job.status === "active" &&
    (!reportedToday || canRepeatSameDay);

  return (
    <article
      id={`job-${job.id}`}
      className="flex flex-col overflow-hidden rounded-xl border border-[#292c2f] bg-[#141618] transition hover:border-[#4a4e42]"
    >
      <div className="flex min-w-0 items-start gap-3 p-4 sm:gap-4">
        <img
          src={job.game === "genshin" ? genshinIcon : wuwaIcon}
          alt={games[job.game]}
          className="h-11 w-11 shrink-0 rounded-lg border border-[#2a2d30] object-cover sm:h-12 sm:w-12"
        />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-xs text-[#a1a5a6]">
              {job.status === "completed" ? "เสร็จแล้ว" : "กำลังทำ"}
            </p>
            {carriedOver && (
              <span className="rounded bg-[#212523] px-1.5 py-0.5 text-[10px] text-[#c1c9a3]">
                ค้างจากเดือนก่อน
              </span>
            )}
          </div>
          <h3 className="mt-1 break-words text-sm font-semibold text-[#e9e9e4]">
            {job.title}
          </h3>
          <p className="mt-1 break-words text-xs leading-5 text-[#a1a5a6]">
            {description}
          </p>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm font-semibold tabular-nums text-[#e9e9e4]">
              {readOnly ? "" : money(job.agreedAmount)}
            </span>
            <button
              type="button"
              onClick={onDetail}
              className="rounded-lg border border-[#2a2d30] px-3 py-2 text-xs text-[#e9e9e4] transition hover:bg-white/5"
            >
              ดูรายละเอียด
            </button>
          </div>
        </div>
      </div>

      {selectedServices.includes("gem_farm") && (
        <div className="flex items-center gap-2 px-4 pt-1">
          <div className="h-1 flex-1 rounded-full bg-[#2c3032]">
            <div
              className="h-full rounded-full bg-[#a9b08d]"
              style={{ width: `${gemProgress}%` }}
            />
          </div>
          <span className="text-[10px] tabular-nums text-[#a1a5a6]">
            {gemProgress}%
          </span>
        </div>
      )}

      <div className="mx-4 mt-3 border-t border-[#2a2d30] py-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs text-[#a1a5a6]">
            บันทึกแล้ว {reportDates.length} วัน
            {job.updates.length > reportDates.length
              ? ` (${job.updates.length} ครั้ง)`
              : ""}
          </span>
          {reportDates.length ? (
            <div
              className="flex flex-wrap gap-1.5"
              aria-label={`รายงาน ${reportDates.length} วัน`}
            >
              {reportDates.slice(-5).map((date) => (
                <time
                  key={date}
                  dateTime={date}
                  className="rounded-md border border-[#34383a] px-2 py-1 text-[10px] tabular-nums text-[#deded9]"
                >
                  {new Intl.DateTimeFormat("th-TH", {
                    day: "numeric",
                    month: "short",
                  }).format(new Date(`${date}T00:00:00`))}
                </time>
              ))}
            </div>
          ) : (
            <span className="text-xs text-[#848889]">ยังไม่มีบันทึก</span>
          )}
        </div>
      </div>

      {(canRecordToday || onEdit) && (
        <div className="mt-auto flex gap-2 px-4 pb-4">
          {canRecordToday && (
            <button
              type="button"
              onClick={onUpdate}
              className="flex-1 rounded-lg border border-[#34383a] bg-[#1b1e20] px-2 py-2 text-xs text-[#deded9] transition hover:bg-[#222526]"
            >
              {reportedToday ? "บันทึกเพิ่มวันนี้" : "บันทึกรายวัน"}
            </button>
          )}
          {onEdit && (
            <button
              type="button"
              onClick={onEdit}
              className={`${btn} ${!canRecordToday ? "flex-1" : ""} px-3 py-2 text-xs`}
            >
              แก้ไข
            </button>
          )}
        </div>
      )}
    </article>
  );
}
