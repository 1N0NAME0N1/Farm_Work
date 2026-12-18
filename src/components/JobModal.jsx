import { useState } from "react";
import {
  oculi,
  ores,
  serviceOptions,
  servicesOf,
  today,
} from "../constants/farming.js";
import { btn, field, Modal } from "./ui.jsx";

export default function JobModal({ job, editing, close, save, busy }) {
  const [form, setForm] = useState(() => ({
    title: job?.title || "",
    game: job?.game || "genshin",
    service: job?.service || "gem_farm",
    services: servicesOf(job || { service: "gem_farm" }),
    client: job?.client || "",
    customerConditions: job?.customerConditions || "",
    agreedAmount: job?.agreedAmount ?? "",
    targetGems: job?.targetGems || "",
    targetQuests: job?.targetQuests || "",
    oreTypes: job?.oreTypes || [],
    oreTargets: job?.oreTargets || {},
    oculusTypes: job?.oculusTypes || [],
    oculusTargets: job?.oculusTargets || {},
    durationDays: job?.durationDays || "",
    status: job?.status || "active",
    date: job?.date || today(),
  }));
  const [formError, setFormError] = useState("");
  const set = (key, value) => {
    setFormError("");
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const input = (label, key, props = {}) => (
    <label className="block text-sm text-[#adb0b0]">
      {label}
      <input
        className={field}
        value={form[key]}
        onChange={(event) => set(key, event.target.value)}
        {...props}
      />
    </label>
  );

  const handleSubmit = (event) => {
    event.preventDefault();
    if (!form.title.trim()) {
      setFormError("กรุณาระบุชื่องาน");
      return;
    }
    if (!form.services.length) {
      setFormError("เลือกหมวดงานอย่างน้อย 1 หมวด");
      return;
    }
    const agreed = Number(form.agreedAmount);
    if (!Number.isFinite(agreed) || agreed < 0) {
      setFormError("ค่าจ้างต้องเป็นตัวเลขตั้งแต่ 0 ขึ้นไป");
      return;
    }
    if (
      form.services.includes("gem_farm") &&
      (!Number.isInteger(Number(form.targetGems)) || Number(form.targetGems) < 1)
    ) {
      setFormError("ระบุเป้าหมายเจม / แอสไตรต์เป็นจำนวนเต็มอย่างน้อย 1");
      return;
    }
    if (form.services.includes("ore_farm")) {
      if (!form.oreTypes.length) {
        setFormError("เลือกแร่ที่รับฟาร์มอย่างน้อย 1 ชนิด");
        return;
      }
      if (
        form.oreTypes.some((oreType) => {
          const target = Number(form.oreTargets[oreType]);
          return !Number.isInteger(target) || target < 1;
        })
      ) {
        setFormError("ใส่เป้าหมายเป็นจำนวนเต็มอย่างน้อย 1 สำหรับแร่ที่เลือกทุกชนิด");
        return;
      }
    }
    if (form.services.includes("oculus_farm")) {
      if (!form.oculusTypes.length) {
        setFormError("เลือกคูลัสที่รับฟาร์มอย่างน้อย 1 ประเภท");
        return;
      }
      if (
        form.oculusTypes.some((type) => {
          const target = Number(form.oculusTargets[type]);
          return !Number.isInteger(target) || target < 1;
        })
      ) {
        setFormError(
          "ใส่เป้าหมายเป็นจำนวนเต็มอย่างน้อย 1 สำหรับคูลัสที่เลือกทุกประเภท",
        );
        return;
      }
    }
    if (
      form.services.some((service) =>
        ["world_quest", "story_quest"].includes(service),
      ) &&
      (!Number.isInteger(Number(form.targetQuests)) ||
        Number(form.targetQuests) < 1)
    ) {
      setFormError("ระบุจำนวนเควสเป้าหมายอย่างน้อย 1 เควส");
      return;
    }
    if (
      form.services.includes("account_care") &&
      (!Number.isInteger(Number(form.durationDays)) ||
        Number(form.durationDays) < 1)
    ) {
      setFormError("ระบุระยะเวลาดูแลไอดีอย่างน้อย 1 วัน");
      return;
    }

    save({
      ...form,
      title: form.title.trim(),
      service: form.services[0],
      customerConditions: form.customerConditions.trim(),
      targetGems: form.services.includes("gem_farm") ? Number(form.targetGems) : 0,
      targetQuests: form.services.some((service) =>
        ["world_quest", "story_quest"].includes(service),
      )
        ? Number(form.targetQuests)
        : 0,
      oreTypes: form.services.includes("ore_farm") ? form.oreTypes : [],
      oreTargets: form.services.includes("ore_farm")
        ? Object.fromEntries(
            form.oreTypes.map((oreType) => [
              oreType,
              Number(form.oreTargets[oreType]),
            ]),
          )
        : {},
      oculusTypes: form.services.includes("oculus_farm") ? form.oculusTypes : [],
      oculusTargets: form.services.includes("oculus_farm")
        ? Object.fromEntries(
            form.oculusTypes.map((type) => [type, Number(form.oculusTargets[type])]),
          )
        : {},
      durationDays: form.services.includes("account_care")
        ? Number(form.durationDays)
        : 0,
      agreedAmount: agreed,
    });
  };

  return (
    <Modal title={editing ? "แก้ไขงาน" : "เพิ่มงานใหม่"} close={close} size="lg">
      <form className="grid gap-4" onSubmit={handleSubmit}>
        <label className="block text-sm text-[#adb0b0]">
          ชื่องาน
          <input
            className={field}
            required
            maxLength="80"
            value={form.title}
            onChange={(event) => set("title", event.target.value)}
            placeholder="เช่น ฟาร์ม 6,400 เจม"
          />
          <small className="mt-1 block text-xs text-[#929697]">
            แสดงในโหมดผู้ชมสำหรับให้ลูกค้าติดตามความคืบหน้าได้
          </small>
        </label>

        <div className="grid grid-cols-2 gap-3">
          <label className="text-sm text-[#adb0b0]">
            เกม
            <select
              className={field}
              value={form.game}
              onChange={(event) => {
                const game = event.target.value;
                setFormError("");
                setForm((prev) => {
                  const services =
                    game === "genshin"
                      ? prev.services
                      : prev.services.filter(
                          (service) =>
                            ![
                              "ore_farm",
                              "world_quest",
                              "story_quest",
                              "oculus_farm",
                            ].includes(service),
                        );
                  return {
                    ...prev,
                    game,
                    services: services.length ? services : ["gem_farm"],
                    service: services[0] || "gem_farm",
                  };
                });
              }}
            >
              <option value="genshin">Genshin Impact</option>
              <option value="wuwa">Wuthering Waves</option>
            </select>
          </label>
          <fieldset className="col-span-2 text-sm text-[#adb0b0]">
            <legend>หมวดงาน (เลือกได้หลายหมวด)</legend>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              {serviceOptions
                .filter(
                  ([service]) =>
                    form.game === "genshin" ||
                    ["gem_farm", "account_care"].includes(service),
                )
                .map(([service, label]) => (
                  <label
                    key={service}
                    className="flex items-center gap-2 rounded-lg border border-[#34383a] px-3 py-2 text-[#deded9]"
                  >
                    <input
                      type="checkbox"
                      checked={form.services.includes(service)}
                      onChange={(event) => {
                        setFormError("");
                        setForm((prev) => {
                          const services = event.target.checked
                            ? [...prev.services, service]
                            : prev.services.filter((item) => item !== service);
                          return {
                            ...prev,
                            services,
                            service: services[0] || "",
                          };
                        });
                      }}
                    />
                    {label}
                  </label>
                ))}
            </div>
          </fieldset>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          {input("ลูกค้า (เฉพาะเจ้าของ)", "client", {
            maxLength: 60,
            required: form.services.includes("account_care"),
            placeholder: "ชื่อลูกค้า",
          })}
          <label className="block text-sm text-[#adb0b0]">
            ค่าจ้างที่ตกลง (บาท · เฉพาะเจ้าของ)
            <input
              className={field}
              type="number"
              min="0"
              step="0.01"
              required
              readOnly={editing}
              value={form.agreedAmount}
              onChange={(event) => set("agreedAmount", event.target.value)}
            />
            {editing && (
              <small className="text-xs text-[#929697]">
                ค่าจ้างกำหนดตอนเพิ่มงานและแก้ไขไม่ได้
              </small>
            )}
          </label>
        </div>

        <label className="block text-sm text-[#adb0b0]">
          เงื่อนไขของลูกค้า (เฉพาะเจ้าของ)
          <textarea
            className={`${field} min-h-24 resize-y`}
            maxLength={1000}
            rows={3}
            value={form.customerConditions}
            onChange={(event) => set("customerConditions", event.target.value)}
            placeholder="เช่น งานที่ต้องทำเป็นพิเศษ หรือข้อตกลงในการส่งมอบ"
          />
          <small className="text-xs text-[#929697]">ไม่เกิน 1,000 ตัวอักษร</small>
        </label>

        {form.services.includes("gem_farm") &&
          input("เป้าหมายเจม / แอสไตรต์", "targetGems", {
            type: "number",
            min: 1,
            step: 1,
            required: true,
          })}
        {form.services.some((service) =>
          ["world_quest", "story_quest"].includes(service),
        ) &&
          input("จำนวนเควสทั้งหมดตามที่ตกลง", "targetQuests", {
            type: "number",
            min: 1,
            step: 1,
            required: true,
            placeholder: "เช่น 12",
          })}
        {form.services.includes("ore_farm") && (
          <fieldset className="grid gap-2">
            <legend className="text-sm text-[#adb0b0]">แร่และจำนวนเป้าหมาย</legend>
            {ores.map(([type, label]) => (
              <label
                key={type}
                className="grid grid-cols-[1fr_7rem] items-center gap-3 text-sm"
              >
                <span className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={form.oreTypes.includes(type)}
                    onChange={(event) =>
                      set(
                        "oreTypes",
                        event.target.checked
                          ? [...form.oreTypes, type]
                          : form.oreTypes.filter((item) => item !== type),
                      )
                    }
                  />
                  {label}
                </span>
                {form.oreTypes.includes(type) && (
                  <input
                    className={field}
                    type="number"
                    min="1"
                    step="1"
                    required
                    value={form.oreTargets[type] ?? ""}
                    onChange={(event) =>
                      set("oreTargets", {
                        ...form.oreTargets,
                        [type]: event.target.value,
                      })
                    }
                  />
                )}
              </label>
            ))}
          </fieldset>
        )}
        {form.services.includes("oculus_farm") && (
          <fieldset className="grid gap-2">
            <legend className="text-sm text-[#adb0b0]">คูลัสและจำนวนเป้าหมาย</legend>
            {oculi.map(([type, label]) => (
              <label
                key={type}
                className="grid grid-cols-[1fr_7rem] items-center gap-3 text-sm"
              >
                <span className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={form.oculusTypes.includes(type)}
                    onChange={(event) =>
                      set(
                        "oculusTypes",
                        event.target.checked
                          ? [...form.oculusTypes, type]
                          : form.oculusTypes.filter((item) => item !== type),
                      )
                    }
                  />
                  {label}
                </span>
                {form.oculusTypes.includes(type) && (
                  <input
                    className={field}
                    type="number"
                    min="1"
                    step="1"
                    required
                    value={form.oculusTargets[type] ?? ""}
                    onChange={(event) =>
                      set("oculusTargets", {
                        ...form.oculusTargets,
                        [type]: event.target.value,
                      })
                    }
                  />
                )}
              </label>
            ))}
          </fieldset>
        )}
        {form.services.includes("account_care") &&
          input("ระยะเวลางาน (วัน)", "durationDays", {
            type: "number",
            min: 1,
            step: 1,
            required: true,
          })}

        {formError && (
          <p role="alert" className="text-xs text-[#dfa197]">
            {formError}
          </p>
        )}

        <div className="grid grid-cols-2 gap-3">
          <label className="text-sm text-[#adb0b0]">
            สถานะ
            <select
              className={field}
              value={form.status}
              onChange={(event) => set("status", event.target.value)}
            >
              <option value="active">กำลังทำ</option>
              <option value="completed">เสร็จแล้ว</option>
            </select>
          </label>
          {input("วันที่เริ่ม", "date", { type: "date", required: true })}
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button type="button" className={btn} onClick={close}>
            ยกเลิก
          </button>
          <button
            disabled={busy}
            className="rounded-lg bg-[#a9b08d] px-4 py-2 text-sm font-semibold text-[#11130e] transition hover:bg-[#bcc59f] disabled:opacity-60"
          >
            {busy ? "กำลังบันทึก…" : "บันทึกงาน"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
