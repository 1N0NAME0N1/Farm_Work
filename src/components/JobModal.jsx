import { useState } from "react";
import {
  oculi,
  ores,
  materials,
  monsterTasks,
  serviceOptions,
  shrines,
  servicesOf,
  today,
} from "../constants/farming.js";
import { btn, btnPrimary, field, Modal } from "./ui.jsx";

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
    shrineTypes: job?.shrineTypes || [],
    shrineTargets: job?.shrineTargets || {},
    materialTypes: job?.materialTypes || [],
    materialTargets: job?.materialTargets || {},
    monsterTypes: job?.monsterTypes || [],
    monsterTargets: job?.monsterTargets || {},
    durationDays: job?.durationDays || "",
    status: job?.status || "active",
    date: job?.date || today(),
  }));
  const [dirty, setDirty] = useState(false);
  const [formError, setFormError] = useState("");
  const set = (key, value) => {
    setDirty(true);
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
    if (form.services.includes("shrine_upgrade")) {
      if (!form.shrineTypes.length) {
        setFormError("เลือกจุดบูชาอย่างน้อย 1 แห่ง");
        return;
      }
      if (form.shrineTypes.some((type) => {
        const target = Number(form.shrineTargets[type]);
        return !Number.isInteger(target) || target < 1 || target > 50;
      })) {
        setFormError("กำหนดเลเวลเป้าหมายของแต่ละจุดบูชาเป็น 1–50");
        return;
      }
    }
    for (const [service, types, targets, label] of [["material_farm", form.materialTypes, form.materialTargets, "ของที่เก็บ"], ["monster_farm", form.monsterTypes, form.monsterTargets, "งานตบมอน"]]) {
      if (!form.services.includes(service)) continue;
      if (!types.length || types.some((type) => !Number.isInteger(Number(targets[type])) || Number(targets[type]) < 1)) {
        setFormError(`เลือก${label}และกำหนดเป้าหมายอย่างน้อย 1 รายการ`);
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
      shrineTypes: form.services.includes("shrine_upgrade") ? form.shrineTypes : [],
      shrineTargets: form.services.includes("shrine_upgrade")
        ? Object.fromEntries(form.shrineTypes.map((type) => [type, Number(form.shrineTargets[type])]))
        : {},
      materialTypes: form.services.includes("material_farm") ? form.materialTypes : [],
      materialTargets: form.services.includes("material_farm") ? Object.fromEntries(form.materialTypes.map((type) => [type, Number(form.materialTargets[type])])) : {},
      monsterTypes: form.services.includes("monster_farm") ? form.monsterTypes : [],
      monsterTargets: form.services.includes("monster_farm") ? Object.fromEntries(form.monsterTypes.map((type) => [type, Number(form.monsterTargets[type])])) : {},
      durationDays: form.services.includes("account_care")
        ? Number(form.durationDays)
        : 0,
      agreedAmount: agreed,
    });
  };

  return (
    <Modal
      title={editing ? "แก้ไขงาน" : "เพิ่มงานใหม่"}
      close={close}
      size="lg"
      dirty={dirty && !busy}
    >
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
          <small className="mt-1 block text-xs text-[#a1a5a6]">
            แสดงในโหมดผู้ชมสำหรับให้ลูกค้าติดตามความคืบหน้าได้
          </small>
        </label>

        <div className="grid grid-cols-2 gap-3">
          <label className="col-span-2 text-sm text-[#adb0b0] sm:col-span-1">
            เกม
            <select
              className={field}
              value={form.game}
              onChange={(event) => {
                const game = event.target.value;
                setDirty(true);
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
                              "shrine_upgrade",
                              "material_farm",
                              "monster_farm",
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
                    className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-[#34383a] px-3 py-2 text-[#deded9] hover:border-[#585b47]"
                  >
                    <input
                      type="checkbox"
                      checked={form.services.includes(service)}
                      onChange={(event) => {
                        setDirty(true);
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
            <span className="flex items-center justify-between gap-2">
              <span>ค่าจ้างที่ตกลง (บาท · เฉพาะเจ้าของ)</span>
              {editing && (
                <span className="rounded bg-[#212523] px-2 py-0.5 text-xs text-[#c1c9a3]">
                  ล็อกแล้ว
                </span>
              )}
            </span>
            <input
              className={`${field} ${editing ? "cursor-not-allowed border-[#2a2d30] bg-[#1b1e20] text-[#a1a5a6]" : ""}`}
              type="number"
              min="0"
              step="0.01"
              required
              readOnly={editing}
              value={form.agreedAmount}
              onChange={(event) => set("agreedAmount", event.target.value)}
            />
            <small className="mt-1 block text-xs text-[#a1a5a6]">
              {editing
                ? "ค่าจ้างกำหนดตอนสร้างงานและแก้ไขไม่ได้"
                : "คำเตือน: ค่าจ้างจะถูกล็อกถาวรหลังบันทึก (แก้ไขทีหลังไม่ได้)"}
            </small>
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
          <small className="mt-1 block text-xs text-[#a1a5a6]">
            ไม่เกิน 1,000 ตัวอักษร
          </small>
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
                className="grid min-h-11 grid-cols-[1fr_7.5rem] items-center gap-3 text-sm"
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
                className="grid min-h-11 grid-cols-[1fr_7.5rem] items-center gap-3 text-sm"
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
        {form.services.includes("shrine_upgrade") && (
          <fieldset className="grid gap-2">
            <legend className="text-sm text-[#adb0b0]">จุดบูชาและเลเวลเป้าหมาย (สูงสุด Lv. 50)</legend>
            {shrines.map(([type, label]) => (
              <label key={type} className="grid min-h-11 grid-cols-[1fr_7.5rem] items-center gap-3 text-sm">
                <span className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={form.shrineTypes.includes(type)}
                    onChange={(event) => set("shrineTypes", event.target.checked ? [...form.shrineTypes, type] : form.shrineTypes.filter((item) => item !== type))}
                  />
                  {label}
                </span>
                {form.shrineTypes.includes(type) && (
                  <input className={field} type="number" min="1" max="50" step="1" required placeholder="เป้าหมาย" value={form.shrineTargets[type] ?? ""} onChange={(event) => set("shrineTargets", { ...form.shrineTargets, [type]: event.target.value })} />
                )}
              </label>
            ))}
          </fieldset>
        )}
        {[{ service: "material_farm", items: materials, typesKey: "materialTypes", targetsKey: "materialTargets", heading: "ชนิดของที่เก็บและจำนวนเป้าหมาย" }, { service: "monster_farm", items: monsterTasks, typesKey: "monsterTypes", targetsKey: "monsterTargets", heading: "ประเภทตบมอนและจำนวนรอบเป้าหมาย" }].map(({ service, items, typesKey, targetsKey, heading }) => form.services.includes(service) && (
          <fieldset key={service} className="grid gap-2">
            <legend className="text-sm text-[#adb0b0]">{heading}</legend>
            {items.map(([type, label]) => <label key={type} className="grid min-h-11 grid-cols-[1fr_7.5rem] items-center gap-3 text-sm">
              <span className="flex items-center gap-2"><input type="checkbox" checked={form[typesKey].includes(type)} onChange={(event) => set(typesKey, event.target.checked ? [...form[typesKey], type] : form[typesKey].filter((item) => item !== type))} />{label}</span>
              {form[typesKey].includes(type) && <input className={field} type="number" min="1" step="1" required placeholder="เป้าหมาย" value={form[targetsKey][type] ?? ""} onChange={(event) => set(targetsKey, { ...form[targetsKey], [type]: event.target.value })} />}
            </label>)}
          </fieldset>
        ))}
        {form.services.includes("account_care") &&
          input("ระยะเวลางาน (วัน)", "durationDays", {
            type: "number",
            min: 1,
            step: 1,
            required: true,
          })}

        {formError && (
          <p
            role="alert"
            className="rounded-lg border border-[#57352f] bg-[#251918] px-3 py-2 text-xs text-[#dfa197]"
          >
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
          {input("วันที่เริ่ม", "date", {
            type: "date",
            max: today(),
            required: true,
          })}
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button type="button" className={btn} onClick={close}>
            ยกเลิก
          </button>
          <button disabled={busy} className={btnPrimary}>
            {busy ? "กำลังบันทึก…" : "บันทึกงาน"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
