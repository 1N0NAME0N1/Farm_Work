import { useEffect } from "react";

export const btn =
  "rounded-lg border border-[#34383a] bg-[#1b1e20] px-3 py-2 text-sm text-[#deded9] transition hover:bg-[#222526]";

export const field =
  "mt-1 w-full rounded-lg border border-[#34383a] bg-[#141618] px-3 py-2.5 text-sm text-[#e9e9e4] outline-none focus:border-[#a9b08d]";

export function Modal({ title, close, children, wide = false, size }) {
  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === "Escape") close();
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [close]);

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
        if (event.target === event.currentTarget) close();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`my-auto max-h-[calc(100dvh-1.5rem)] w-full ${widthClass} overscroll-contain overflow-y-auto rounded-2xl border border-[#34383a] bg-[#141618] p-5 shadow-2xl sm:max-h-[calc(100dvh-3rem)] md:p-7`}
      >
        <header className="mb-5 flex items-start justify-between gap-4 border-b border-[#2a2d30] pb-4">
          <h2 className="text-lg font-semibold text-[#e9e9e4] md:text-xl">{title}</h2>
          <button
            type="button"
            onClick={close}
            className="rounded-lg border border-[#34383a] bg-[#1b1e20] px-3 py-1.5 text-xs font-medium text-[#a1a5a6] hover:bg-[#222526] hover:text-[#e9e9e4]"
            aria-label="ปิดหน้าต่าง"
          >
            ปิด
          </button>
        </header>
        {children}
      </section>
    </div>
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
        <small className="block text-[9px] font-medium tracking-[.13em] text-[#929697]">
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
      title={label}
      className={`flex h-11 flex-1 items-center justify-center gap-1.5 rounded-lg px-2 text-xs transition md:my-0.5 md:flex-none md:justify-start md:gap-2 md:px-3 ${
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
      className={`min-h-28 w-full min-w-0 border-b border-[#2a2d30] bg-transparent px-0 py-4 md:min-h-32 md:px-4 ${className}`}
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
      className={`inline-block rounded-full px-2.5 py-1 text-xs ${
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
      <h3 className="font-semibold">{title}</h3>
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
