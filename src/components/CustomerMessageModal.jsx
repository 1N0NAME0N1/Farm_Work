import { useMemo, useRef, useState } from "react";
import {
  buildCustomerMessage,
  buildCustomerMessageOptions,
  copyTextToClipboard,
  defaultCompletedFlag,
} from "../lib/customerMessage.js";
import { btn, btnPrimary, field, Modal } from "./ui.jsx";

export default function CustomerMessageModal({
  job,
  initialEntry = null,
  close,
  notify,
}) {
  const options = useMemo(() => buildCustomerMessageOptions(job), [job]);

  const initialOptionId = useMemo(() => {
    if (!initialEntry) return "latest";
    const match = options.find((item) => {
      if (!item.entry) return false;
      if (item.entry === initialEntry) return true;
      return (
        item.entry._sequence != null &&
        initialEntry._sequence != null &&
        item.entry._sequence === initialEntry._sequence
      );
    });
    return match?.id || "latest";
  }, [initialEntry, options]);

  const [selectedOptionId, setSelectedOptionId] = useState(initialOptionId);
  const selectedEntry = useMemo(
    () => options.find((item) => item.id === selectedOptionId)?.entry || null,
    [options, selectedOptionId],
  );

  const [completedOverride, setCompletedOverride] = useState(null);
  const isCompleted =
    completedOverride ?? defaultCompletedFlag(job, selectedEntry);

  const generatedMessage = useMemo(
    () =>
      buildCustomerMessage(job, {
        entry: selectedEntry,
        completed: isCompleted,
      }),
    [job, selectedEntry, isCompleted],
  );

  const [customText, setCustomText] = useState(null);
  const [copied, setCopied] = useState(false);
  const textareaRef = useRef(null);
  const displayMessage = customText ?? generatedMessage;

  const handleOptionChange = (nextId) => {
    setSelectedOptionId(nextId);
    setCompletedOverride(null);
    setCustomText(null);
    setCopied(false);
  };

  const handleModeChange = (nextCompleted) => {
    setCompletedOverride(nextCompleted);
    setCustomText(null);
    setCopied(false);
  };

  const handleCopy = async () => {
    try {
      await copyTextToClipboard(displayMessage);
      setCopied(true);
      notify?.("คัดลอกข้อความส่งลูกค้าแล้ว");
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      textareaRef.current?.select();
      notify?.("เลือกข้อความทั้งหมดแล้ว กดคัดลอกได้เลย");
    }
  };

  return (
    <Modal title="ข้อความส่งลูกค้า" close={close} size="lg">
      <div className="mb-4 rounded-xl border border-[#2a2d30] bg-[#181a1c] px-3.5 py-2.5 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <strong className="text-sm text-[#e9e9e4]">{job.title}</strong>
          {job.client && (
            <span className="text-[#a1a5a6]">ลูกค้า: {job.client}</span>
          )}
        </div>
      </div>

      <div className="grid gap-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <p className="text-xs text-[#a1a5a6]">ประเภทข้อความ</p>
            <div className="mt-1.5 grid grid-cols-2 gap-1.5 rounded-lg border border-[#2a2d30] bg-[#181a1c] p-1">
              <button
                type="button"
                aria-pressed={!isCompleted}
                onClick={() => handleModeChange(false)}
                className={`min-h-9 rounded-md px-2.5 py-1.5 text-xs font-medium transition ${
                  !isCompleted
                    ? "bg-[#2a2f26] text-[#d0d6c3]"
                    : "text-[#a1a5a6] hover:text-[#e9e9e4]"
                }`}
              >
                รายงานความคืบหน้า
              </button>
              <button
                type="button"
                aria-pressed={isCompleted}
                onClick={() => handleModeChange(true)}
                className={`min-h-9 rounded-md px-2.5 py-1.5 text-xs font-medium transition ${
                  isCompleted
                    ? "bg-[#202823] text-[#b5c7ba]"
                    : "text-[#a1a5a6] hover:text-[#e9e9e4]"
                }`}
              >
                ส่งงาน
              </button>
            </div>
          </div>

          {options.length > 1 && (
            <label className="text-xs text-[#a1a5a6]">
              อ้างอิงรายการบันทึก
              <select
                className={`${field} mt-1.5 min-h-[46px]`}
                value={selectedOptionId}
                onChange={(event) => handleOptionChange(event.target.value)}
              >
                {options.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>

        <label className="text-xs text-[#a1a5a6]">
          ตัวอย่างข้อความ (แก้ไขก่อนคัดลอกได้)
          <textarea
            ref={textareaRef}
            rows={9}
            value={displayMessage}
            onChange={(event) => {
              setCustomText(event.target.value);
              setCopied(false);
            }}
            className={`${field} mt-1.5 resize-y whitespace-pre-wrap font-sans leading-relaxed`}
          />
        </label>

        {!job.updates?.length && (
          <p className="text-xs text-[#a1a5a6]">
            งานนี้ยังไม่มีรายการบันทึก จึงแสดงค่าเริ่มต้นเป็น 0
          </p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#2a2d30] pt-4">
          <div>
            {customText != null && (
              <button
                type="button"
                className={btn}
                onClick={() => {
                  setCustomText(null);
                  setCopied(false);
                }}
              >
                รีเซ็ตข้อความ
              </button>
            )}
          </div>
          <div className="flex gap-2">
            <button type="button" className={btn} onClick={close}>
              ปิด
            </button>
            <button type="button" className={btnPrimary} onClick={handleCopy}>
              {copied ? "คัดลอกแล้ว ✓" : "คัดลอกข้อความ"}
            </button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
