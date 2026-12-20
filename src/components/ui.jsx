import { useCallback, useEffect, useRef, useState } from "react";

export const btn =
  "inline-flex items-center justify-center rounded-lg border border-[#34383a] bg-[#1b1e20] px-3.5 py-2 text-sm text-[#deded9] transition hover:border-[#585b47] hover:bg-[#222526] disabled:opacity-60";

export const btnPrimary =
  "inline-flex items-center justify-center rounded-lg bg-[#a9b08d] px-4 py-2.5 text-sm font-semibold text-[#11130e] transition hover:bg-[#bcc59f] disabled:opacity-60";

export const btnDanger =
  "inline-flex items-center justify-center rounded-lg border border-[#57352f] bg-[#251918] px-3.5 py-2 text-sm text-[#dfa197] transition hover:bg-[#312120] disabled:opacity-60";

export const field =
  "mt-1 w-full rounded-lg border border-[#34383a] bg-[#141618] px-3 py-2.5 text-sm text-[#e9e9e4] outline-none focus:border-[#a9b08d]";

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function Modal({
  title,
  close,
  children,
  wide = false,
  size,
  dirty = false,
  headerActions = null,
}) {
  const dialogRef = useRef(null);
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  const attemptClose = useCallback(() => {
    if (dirty && !confirmDiscard) {
      setConfirmDiscard(true);
      return;
    }
    close();
  }, [dirty, confirmDiscard, close]);

  useEffect(() => {
    const previousFocus =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const container = dialogRef.current;
    if (container) {
      const focusables = [...container.querySelectorAll(FOCUSABLE_SELECTOR)];
      const firstField = focusables.find(
        (el) => el.dataset.modalClose !== "true",
      );
      (firstField || focusables[0] || container).focus();
    }

    const onKeyDown = (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        attemptClose();
        return;
      }
      if (event.key === "Tab" && dialogRef.current) {
        const focusables = [
          ...dialogRef.current.querySelectorAll(FOCUSABLE_SELECTOR),
        ].filter((el) => el.offsetParent !== null || el === document.activeElement);
        if (!focusables.length) {
          event.preventDefault();
          return;
        }
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
      if (previousFocus && document.contains(previousFocus)) {
        previousFocus.focus();
      }
    };
  }, [attemptClose]);

  const widthClass =
    size === "xl" || wide
      ? "max-w-5xl"
      : size === "lg"
        ? "max-w-2xl"
        : "max-w-lg";

  return (
    <div
      className="fixed inset-0 z-40 flex items-start justify-center overflow-y-auto overscroll-contain bg-black/80 p-3 sm:items-center sm:p-6"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) attemptClose();
      }}
    >
      <section
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        className={`my-auto max-h-[calc(100dvh-1.5rem)] w-full ${widthClass} overscroll-contain overflow-y-auto rounded-xl border border-[#34383a] bg-[#141618] p-5 outline-none sm:max-h-[calc(100dvh-3rem)] md:p-7`}
      >
        <header className="mb-5 flex flex-wrap items-start justify-between gap-3 border-b border-[#2a2d30] pb-4">
          <h2 className="text-lg font-semibold text-[#e9e9e4] md:text-xl">
            {title}
          </h2>
          <div className="flex items-center gap-2">
            {headerActions}
            <button
              type="button"
              data-modal-close="true"
              onClick={attemptClose}
              className="min-h-10 rounded-lg border border-[#34383a] bg-[#1b1e20] px-3 py-1.5 text-xs font-medium text-[#a1a5a6] hover:bg-[#222526] hover:text-[#e9e9e4]"
              aria-label="ปิดหน้าต่าง"
            >
              ปิด
            </button>
          </div>
        </header>

        {confirmDiscard && (
          <div
            role="alertdialog"
            aria-label="ยืนยันการปิดโดยไม่บันทึก"
            className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#57352f] bg-[#251918] px-4 py-3 text-xs text-[#dfa197]"
          >
            <span>มีการแก้ไขที่ยังไม่บันทึก ต้องการปิดหน้าต่างนี้ใช่ไหม?</span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setConfirmDiscard(false)}
                className="rounded-md border border-[#34383a] bg-[#1b1e20] px-3 py-1.5 text-xs text-[#deded9] hover:bg-[#222526]"
              >
                ทำต่อ
              </button>
              <button
                type="button"
                onClick={close}
                className="rounded-md border border-[#57352f] bg-[#312120] px-3 py-1.5 text-xs font-semibold text-[#dfa197]"
              >
                ทิ้งการแก้ไข
              </button>
            </div>
          </div>
        )}

        {children}
      </section>
    </div>
  );
}

export function ConfirmModal({
  title,
  message,
  confirmLabel = "ยืนยันลบ",
  danger = true,
  busy = false,
  onConfirm,
  onCancel,
}) {
  return (
    <Modal title={title} close={busy ? () => {} : onCancel}>
      <p className="text-sm leading-6 text-[#deded9]">{message}</p>
      <div className="mt-6 flex justify-end gap-2">
        <button
          type="button"
          disabled={busy}
          className={btn}
          onClick={onCancel}
        >
          ยกเลิก
        </button>
        <button
          type="button"
          disabled={busy}
          className={danger ? btnDanger : btnPrimary}
          onClick={onConfirm}
        >
          {busy ? "กำลังดำเนินการ…" : confirmLabel}
        </button>
      </div>
    </Modal>
  );
}

export function Brand({ onNavigate }) {
  return (
    <a
      href="#dashboard"
      onClick={(event) => {
        if (!onNavigate) return;
        event.preventDefault();
        onNavigate();
      }}
      className="hidden items-center text-lg font-semibold tracking-tight text-[#e9e9e4] md:flex"
    >
      <span>
        Farmnote
        <small className="block text-xs font-medium text-[#a1a5a6]">
          บันทึกงานส่วนตัว
        </small>
      </span>
    </a>
  );
}

export function NavButton({ active, onClick, label, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-current={active ? "page" : undefined}
      title={label}
      className={`flex h-12 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-lg px-1.5 text-xs transition md:my-0.5 md:h-11 md:flex-none md:flex-row md:justify-start md:gap-2 md:px-3 ${
        active
          ? "bg-[#212523] font-semibold text-[#d0d6c3]"
          : "text-[#a1a5a6] hover:bg-[#1b1e20] hover:text-[#e9e9e4]"
      }`}
    >
      {children}
    </button>
  );
}

export function Metric({ title, value, change, detail, className = "" }) {
  return (
    <article
      className={`min-h-24 w-full min-w-0 border-b border-[#2a2d30] bg-transparent px-0 py-3 md:min-h-28 md:px-4 md:py-4 ${className}`}
    >
      <div className="flex items-center justify-between gap-3 text-xs text-[#a1a5a6] md:text-sm">
        <span>{title}</span>
        {change && <span className="text-xs tabular-nums">{change}</span>}
      </div>
      <strong className="mt-2 block text-2xl font-semibold tracking-tight tabular-nums text-[#e9e9e4] md:text-3xl">
        {value}
      </strong>
      {detail && <p className="mt-1 text-xs text-[#a1a5a6]">{detail}</p>}
    </article>
  );
}

export function Status({ status }) {
  return (
    <span
      className={`inline-block whitespace-nowrap rounded-full px-2.5 py-1 text-xs ${
        status === "completed"
          ? "bg-[#202823] text-[#b5c7ba]"
          : "bg-[#212523] text-[#c1c9a3]"
      }`}
    >
      {status === "completed" ? "เสร็จแล้ว" : "กำลังทำ"}
    </span>
  );
}

export function Empty({ title, action }) {
  return (
    <div className="px-5 py-12 text-center">
      <h3 className="font-semibold text-[#e9e9e4]">{title}</h3>
      <p className="mt-2 text-sm text-[#a1a5a6]">
        {action ? "เพิ่มงานใหม่เพื่อเริ่มติดตามความคืบหน้า" : "ไม่มีงานในระบบ"}
      </p>
      {action && (
        <button type="button" className={`${btn} mt-4`} onClick={action}>
          เพิ่มงานแรก
        </button>
      )}
    </div>
  );
}
