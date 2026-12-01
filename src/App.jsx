import { useEffect, useMemo, useRef, useState } from "react";
import { createClient } from "@supabase/supabase-js";
import "../config.js";
import genshinIcon from "../assets/genshin-icon.jpg";
import wuwaIcon from "../assets/wuwa-icon.jpg";
import MetricCard from "@/src/components/uniquel/MetricCard";
import HorizontalCard from "@/src/components/uniquel/HorizontalCard";
import { hasJobReachedCompletion } from "./jobCompletion.js";

const OWNER_ID = "366b259b-dd59-43ac-8b40-caade4a46a63";
const games = { genshin: "Genshin Impact", wuwa: "Wuthering Waves" };
const serviceOptions = [
  ["gem_farm", "ฟาร์มเจม"], ["ore_farm", "ฟาร์มแร่"], ["oculus_farm", "ฟาร์มคูลัส"],
  ["world_quest", "เควสโลก"], ["story_quest", "เควสเทพ / เควสตัวละคร"], ["account_care", "ดูแลไอดี"],
];
const servicesOf = (job) => Array.isArray(job.services) && job.services.length ? job.services : [job.service || "gem_farm"];
const currency = { genshin: "เจม", wuwa: "แอสไตรต์" };
const ores = [
  ["iron_chunk", "แร่เหล็ก"],
  ["white_iron_chunk", "แร่เหล็กขาว"],
  ["crystal_chunk", "ผลึกคริสตัล"],
  ["magical_crystal_chunk", "ผลึกคริสตัลเวทมนตร์"],
  ["amethyst_lump", "ก้อนแอเมทิสต์"],
  ["starsilver", "แร่ดาวตก"],
  ["condessence_crystal", "ผลึกคอนเดสเซนซ์"],
];
const oculi = [
  ["anemoculus", "แอนีโมคูลัส"],
  ["geoculus", "จีโอคูลัส"],
  ["electroculus", "อิเล็กโทรคูลัส"],
  ["dendroculus", "เดนโดรคูลัส"],
  ["hydroculus", "ไฮโดรคูลัส"],
  ["pyroculus", "ไพโรคูลัส"],
  ["cryoculus", "ไครโอคูลัส"],
  ["lunoculus", "ลูโนคูลัส"],
];
const tasksFor = (game) => game === "genshin"
  ? [
      "เคลียร์เรซิ่น (บรีฟ)",
      "ประจำวัน / ส่งสำรวจ",
      "รับเหรียญ / ความสัมพันธ์ / ปลูกผักในกาน้ำชา",
      { label: "BP รายวัน", reset: "daily" },
      "BP รายสัปดาห์",
      { label: "บอสรายสัปดาห์ (สูงสุด 3 ตัว · รีวันจันทร์)", reset: "weekly", groups: ["บอสตัวที่ 1", "บอสตัวที่ 2", "บอสตัวที่ 3"] },
      { label: "ชื่อเสียงเมือง (1 เมือง / สัปดาห์ · รีวันจันทร์)", reset: "weekly" },
      "กิจกรรม",
      { label: "Abyss (รีวันที่ 16)", reset: "month16" },
      { label: "โรงละคร (รีวันที่ 1)", reset: "month1" },
      { label: "แดนเดือด (รอบกิจกรรม · เอาติ๊กออกเมื่อเริ่มรอบใหม่)", reset: "persistent" },
      { label: "ปั้นตัวละคร 3 ตัว (เก็บสถานะไว้)", reset: "persistent", groups: ["ตัวละครที่ 1", "ตัวละครที่ 2", "ตัวละครที่ 3"], subtasks: ["เลเวลตัว", "อาวุธ", "พรสวรรค์"] },
    ]
  : ["ไทต์รายวัน", "ไดอารี่", "ใช้พลังงาน", "BP", "กิจกรรมจำกัดเวลา", "ลงหอรายอาทิตย์", "ฟาร์มแอคโค่รายวัน"];
const checklistProgress = (items = []) => {
  const leaves = items.flatMap((item) => item.groups?.length
    ? item.groups.flatMap((group) => group.subtasks?.length ? group.subtasks : [group])
    : [item]);
  return { done: leaves.filter((item) => item.done).length, total: leaves.length };
};
const checklistChecksFor = (job, game, reportDate) => {
  const tasks = tasksFor(game), checks = {};
  const cycleStart = (date, reset) => {
    if (reset === "persistent") return "0000-01-01";
    const current = new Date(`${date}T00:00:00`);
    if (reset === "weekly") current.setDate(current.getDate() - (current.getDay() + 6) % 7);
    if (reset === "month1") current.setDate(1);
    if (reset === "month16") {
      if (current.getDate() < 16) current.setMonth(current.getMonth() - 1);
      current.setDate(16);
    }
    return `${current.getFullYear()}-${String(current.getMonth() + 1).padStart(2, "0")}-${String(current.getDate()).padStart(2, "0")}`;
  };
  for (const [index, task] of tasks.entries()) {
    const reset = typeof task === "string" ? "daily" : task.reset || "daily";
    if (reset === "daily") continue;
    const previous = [...(job.updates || [])].filter((entry) => entry.date >= cycleStart(reportDate, reset) && entry.date < reportDate).sort((a, b) => b.date.localeCompare(a.date)).map((entry) => (entry.checklist || []).find((item) => item.label === task.label)).find(Boolean);
    if (!previous) continue;
    if (!task.groups) { checks[index] = Boolean(previous.done); continue; }
    task.groups.forEach((group, groupIndex) => {
      const previousGroup = previous.groups?.find((item) => item.label === group);
      if (task.subtasks) task.subtasks.forEach((subtask, subtaskIndex) => {
        checks[`${index}:${groupIndex}:${subtaskIndex}`] = Boolean(previousGroup?.subtasks?.find((item) => item.label === subtask)?.done);
      });
      else checks[`${index}:${groupIndex}`] = Boolean(previousGroup?.done);
    });
  }
  return checks;
};
const today = () => new Date().toLocaleDateString("en-CA");
const money = (n) =>
  new Intl.NumberFormat("th-TH", {
    style: "currency",
    currency: "THB",
    maximumFractionDigits: 2,
  }).format(n || 0);
const dateText = (value) =>
  value
    ? new Intl.DateTimeFormat("th-TH", {
        day: "numeric",
        month: "short",
        year: "numeric",
      }).format(new Date(`${value}T00:00:00`))
    : "—";
const fromRow = (row) => ({
  id: row.id,
  game: row.game,
  title: row.title,
  client: row.farm_job_private?.client || row.farm_job_private?.[0]?.client || "",
  customerConditions: row.farm_job_private?.customer_conditions || row.farm_job_private?.[0]?.customer_conditions || "",
  status: row.status,
  service: row.service || "gem_farm",
  services: Array.isArray(row.services) && row.services.length ? row.services : [row.service || "gem_farm"],
  durationDays: Number(row.duration_days) || 0,
  targetGems: Number(row.target_gems) || 0,
  targetQuests: Number(row.target_quests) || 0,
  oreTypes: Array.isArray(row.ore_types) ? row.ore_types : [],
  oreTargets: row.ore_targets && typeof row.ore_targets === "object" && !Array.isArray(row.ore_targets) ? row.ore_targets : {},
  oculusTypes: Array.isArray(row.oculus_types) ? row.oculus_types : [],
  oculusTargets: row.oculus_targets && typeof row.oculus_targets === "object" && !Array.isArray(row.oculus_targets) ? row.oculus_targets : {},
  agreedAmount: Number(row.farm_job_private?.agreed_amount ?? row.farm_job_private?.[0]?.agreed_amount) || 0,
  completedAt:
    row.completed_at || (row.status === "completed" ? row.updated_at : null),
  date: row.job_date,
  updatedAt: row.updated_at,
  updates: row.farm_job_updates
    .sort((a, b) => a.sequence - b.sequence)
    .map((item) => item.entry),
});
const btn =
  "rounded-lg border border-[#34383a] bg-[#1b1e20] px-3 py-2 text-sm text-[#deded9] transition hover:bg-[#222526]";
const field =
  "mt-1 w-full rounded-lg border border-[#34383a] bg-[#141618] px-3 py-2.5 text-sm text-[#e9e9e4] outline-none focus:border-[#a9b08d]";

function App() {
  const config = window.FARMNOTE_CONFIG;
  const rememberSession = useRef(false);
  const client = useMemo(
    () =>
      config?.url && config?.publishableKey
        ? createClient(config.url, config.publishableKey, {
            auth: {
              storage: {
                getItem: (key) => localStorage.getItem(key) ?? sessionStorage.getItem(key),
                setItem: (key, value) => {
                  const storage = rememberSession.current ? localStorage : sessionStorage;
                  const otherStorage = rememberSession.current ? sessionStorage : localStorage;
                  otherStorage.removeItem(key);
                  storage.setItem(key, value);
                },
                removeItem: (key) => {
                  localStorage.removeItem(key);
                  sessionStorage.removeItem(key);
                },
              },
            },
          })
        : null,
    [config],
  );
  const [user, setUser] = useState(null),
    [jobs, setJobs] = useState([]),
    [ready, setReady] = useState(false);
  const [loginOpen, setLoginOpen] = useState(false);
  const isOwner = user?.id === OWNER_ID;
  const [page, setPage] = useState("dashboard"),
    [statusFilter, setStatusFilter] = useState("all"),
    [month, setMonth] = useState(today().slice(0, 7)),
    [gameMonth, setGameMonth] = useState(today().slice(0, 7));
  const [modal, setModal] = useState(""),
    [selected, setSelected] = useState(null),
    [editing, setEditing] = useState(false),
    [toast, setToast] = useState(""),
    [busy, setBusy] = useState(false);
  const [authMessage, setAuthMessage] = useState("");
  const [calendarMonth, setCalendarMonth] = useState(today().slice(0, 7)),
    [careDate, setCareDate] = useState(today());

  const notify = (message) => {
    setToast(message);
    window.setTimeout(() => setToast(""), 2500);
  };
  const loadJobs = async () => {
    if (!client) return;
    const { data, error } = await client
      .from("farm_jobs")
      .select("id, game, title, status, service, services, duration_days, target_gems, target_quests, ore_types, ore_targets, oculus_types, oculus_targets, completed_at, job_date, updated_at, farm_job_private(client, customer_conditions, agreed_amount), farm_job_updates(job_id, sequence, report_date, entry)")
      .order("updated_at", { ascending: false });
    if (error) {
      notify(`โหลดข้อมูลงานไม่สำเร็จ: ${error.message}`);
      return;
    }
    setJobs(data.map(fromRow));
  };
  useEffect(() => {
    if (!client) {
      setReady(true);
      return;
    }
    let active = true;
    const {
      data: { subscription },
    } = client.auth.onAuthStateChange((_event, session) => {
      const nextUser = session?.user || null;
      setUser(nextUser);
      queueMicrotask(() => active && loadJobs());
      setReady(true);
    });
    client.auth.getSession().then(async ({ data }) => {
      if (active) {
        setUser(data.session?.user || null);
        await loadJobs();
        if (active) setReady(true);
      }
    });
    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [client]);

  const save = async (job) => {
    const { error } = await client
      .from("farm_jobs")
      .upsert({
        id: job.id,
        owner_id: user.id,
        game: job.game,
        title: job.title,
        status: job.status,
        service: job.service,
        services: job.services,
        duration_days: job.durationDays,
        target_gems: job.targetGems,
        target_quests: job.targetQuests,
        ore_types: job.oreTypes,
        ore_targets: job.oreTargets,
        oculus_types: job.oculusTypes,
        oculus_targets: job.oculusTargets,
        completed_at: job.completedAt,
        job_date: job.date,
        updated_at: new Date().toISOString(),
      });
    if (error) throw error;
    const { error: privateError } = await client.from("farm_job_private").upsert({
      job_id: job.id,
      client: job.client,
      customer_conditions: job.customerConditions,
      agreed_amount: job.agreedAmount,
    }, { onConflict: "job_id" });
    if (privateError) throw privateError;
  };
  const saveUpdate = async (job, entry) => {
    const { error } = await client.rpc("record_farm_job_update", {
      p_job_id: job.id,
      p_entry: entry,
      p_status: job.status,
      p_completed_at: job.completedAt,
    });
    if (error) throw error;
  };
  const openJob = (job = null) => {
    if (!isOwner) return;
    setSelected(job);
    setEditing(Boolean(job));
    setModal("job");
  };
  const openDetail = (job) => {
    setSelected(job);
    if (servicesOf(job).includes("account_care")) {
      const dates = job.updates
        .map((entry) => entry.date)
        .filter(Boolean)
        .sort();
      const initialMonth = dates.at(-1)?.slice(0, 7) || today().slice(0, 7);
      setCalendarMonth(initialMonth);
      setCareDate(dates.at(-1) || today());
    }
    setModal("detail");
  };
  const openUpdate = (job) => {
    if (!isOwner) return;
    if (wasReportedToday(job)) { notify("This job already has a report for today."); return; }
    setSelected(job);
    setModal("update");
  };
  const updateSaved = (next, message) => {
    setJobs((items) =>
      items.map((item) => (item.id === next.id ? next : item)),
    );
    setModal("");
    notify(message);
  };

  const months = useMemo(
    () =>
      [
        ...new Set([
          today().slice(0, 7),
          ...jobs
            .filter((job) => job.status === "completed")
            .map((job) => job.date?.slice(0, 7))
            .filter((key) => /^\d{4}-\d{2}$/.test(key)),
        ]),
      ]
        .sort()
        .reverse(),
    [jobs],
  );
  const completedJobsInMonth = jobs.filter(
    (job) => job.status === "completed" && job.date?.slice(0, 7) === month,
  );
  const monthIncome = completedJobsInMonth.reduce(
    (sum, job) => sum + job.agreedAmount,
    0,
  );
  const sorted = [...jobs].sort((a, b) =>
    (b.updatedAt || b.date || "").localeCompare(a.updatedAt || a.date || ""),
  );
  const todayDate = today();
  const wasReportedToday = (job) => job.updates.some((entry) => entry.date === todayDate);
  const todayJobs = sorted.filter((job) => job.status === "active" && !wasReportedToday(job));
  const reportedTodayJobs = sorted.filter(wasReportedToday);
  const gameJobs = sorted.filter((job) => job.game === page),
    gameMonths = [...new Set([todayDate.slice(0, 7), ...gameJobs.map((job) => job.date?.slice(0, 7)).filter((key) => /^\d{4}-\d{2}$/.test(key))])].sort().reverse(),
    selectedGameMonth = gameMonths.includes(gameMonth) ? gameMonth : gameMonths[0],
    gameMonthJobs = gameJobs.filter((job) => job.date?.slice(0, 7) === selectedGameMonth),
    completedGameMonthJobs = gameMonthJobs.filter((job) => job.status === "completed"),
    visibleJobs =
      statusFilter === "all"
        ? gameMonthJobs
        : gameMonthJobs.filter((job) => job.status === statusFilter);

  if (!ready)
    return (
      <div className="grid min-h-screen place-items-center text-sm text-[#a1a5a6]">
        กำลังเชื่อมต่อ…
      </div>
    );


  return (
    <div
      className="min-h-screen bg-[#090a0b] text-[#e9e9e4] md:flex"
      style={{
        "--color-card": "#141618",
        "--color-border": "#2a2d30",
        "--color-card-foreground": "#e9e9e4",
        "--color-muted-foreground": "#a1a5a6",
        "--color-primary": "#a9b08d",
        "--color-primary-foreground": "#11130e",
        "--color-ring": "#a9b08d",
      }}
    >
      <aside className="fixed inset-x-0 bottom-0 z-20 flex h-[68px] items-center justify-around border-t border-[#2a2d30] bg-[#0e0f10] px-2 md:sticky md:top-0 md:h-screen md:w-60 md:shrink-0 md:self-start md:flex-col md:items-stretch md:justify-start md:overflow-y-auto md:border-r md:border-t-0 md:px-5 md:py-7">
        <Brand />
        <p className="hidden px-3 pb-2 pt-8 text-[10px] font-semibold uppercase tracking-[.16em] text-[#929697] md:block">
          เมนูหลัก
        </p>
        <NavButton
          active={page === "dashboard"}
          onClick={() => {
            setPage("dashboard");
            setStatusFilter("all");
          }}
        >
          <svg aria-hidden="true" viewBox="0 0 20 20" className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.5"><rect x="3" y="3" width="5" height="5" rx="1" /><rect x="12" y="3" width="5" height="5" rx="1" /><rect x="3" y="12" width="5" height="5" rx="1" /><rect x="12" y="12" width="5" height="5" rx="1" /></svg><span className="md:ml-2">ภาพรวม</span>
        </NavButton>
        <NavButton active={page === "today"} onClick={() => setPage("today")}>
          <span className="md:ml-2 max-sm:hidden">งานที่ต้องทำวันนี้</span><span className="sm:hidden">วันนี้</span>
          <span className="hidden md:ml-auto md:block">{todayJobs.length}</span>
        </NavButton>
        <NavButton active={page === "reported-today"} onClick={() => setPage("reported-today")}>
          <span className="md:ml-2 max-sm:hidden">งานที่ทำแล้ววันนี้</span><span className="sm:hidden">ทำแล้ว</span>
          <span className="hidden md:ml-auto md:block">{reportedTodayJobs.length}</span>
        </NavButton>
        <p className="hidden px-3 pb-2 pt-8 text-[10px] font-semibold uppercase tracking-[.16em] text-[#929697] md:block">
          เกมของฉัน
        </p>
        {Object.entries(games).map(([key, name]) => (
          <NavButton
            key={key}
            active={page === key}
            onClick={() => {
              setPage(key);
              setStatusFilter("all");
            }}
          >
            <img
              className="h-5 w-5 rounded-md object-cover"
              src={key === "genshin" ? genshinIcon : wuwaIcon}
              alt=""
            />
            <span className="md:ml-1">{name}</span>
            <span className="hidden md:ml-auto md:block">
              {jobs.filter((job) => job.game === key).length}
            </span>
          </NavButton>
        ))}
        <div className="mt-auto hidden pt-8 md:block">
          <div className="rounded-lg border border-[#2c3032] px-3 py-2 text-xs text-[#a1a5a6]">
            บันทึกบน Supabase
          </div>
          {isOwner ? <button className={`${btn} mt-3 w-full`} onClick={() => client.auth.signOut()}>ออกจากระบบ</button> : <button className={`${btn} mt-3 w-full`} onClick={() => setLoginOpen(true)}>เข้าสู่ระบบสำหรับเจ้าของ</button>}
        </div>
      </aside>
      <main className="mx-auto min-h-screen w-full min-w-0 max-w-[1500px] px-4 pb-24 md:ml-0 md:flex-1 md:px-10 md:pb-8 xl:px-14">
        <header className="flex h-14 items-center justify-between border-b border-[#2a2d30] md:h-[70px]">
          <div className="text-xs text-[#a1a5a6]">
            งานของฉัน <span className="px-2 text-[#686d70]">/</span>{" "}
            <strong className="font-medium text-[#deded9]">
              {page === "dashboard" ? "ภาพรวม" : page === "today" ? "งานที่ต้องทำวันนี้" : page === "reported-today" ? "งานที่ทำแล้ววันนี้" : games[page]}
            </strong>
          </div>
          <div className="flex items-center gap-3 text-xs text-[#a1a5a6]">
            <span className="hidden sm:block">
              {new Intl.DateTimeFormat("th-TH", {
                weekday: "short",
                day: "numeric",
                month: "short",
                year: "numeric",
              }).format(new Date())}
            </span>
            <span className="hidden max-w-40 truncate lg:block">
              {isOwner ? user.email : "โหมดผู้ชม"}
            </span>
            {isOwner ? <button
              className={`${btn} px-2 py-1 md:hidden`}
              onClick={() => client.auth.signOut()}
              aria-label="ออกจากระบบ"
            >
              <svg aria-hidden="true" viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.6"><path d="M8 4H4.8A1.8 1.8 0 0 0 3 5.8v8.4A1.8 1.8 0 0 0 4.8 16H8" /><path d="M10 13l3-3-3-3M6 10h7" /></svg>
            </button> : <button className={`${btn} px-2 py-1`} onClick={() => setLoginOpen(true)}>เข้าสู่ระบบ</button>}
          </div>
        </header>
        {page === "today" || page === "reported-today" ? (
          <section className="mx-auto max-w-6xl py-6 md:py-10">
            <div className="mb-6 flex items-end justify-between gap-3">
              <div>
                <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">{page === "today" ? "งานที่ต้องทำวันนี้" : "งานที่ทำแล้ววันนี้"}</h1>
                <p className="mt-1 text-sm text-[#a1a5a6]">{new Intl.DateTimeFormat("th-TH", { day: "numeric", month: "long", year: "numeric" }).format(new Date(`${todayDate}T00:00:00`))} · {page === "today" ? todayJobs.length : reportedTodayJobs.length} งาน</p>
              </div>
              {isOwner && <button className="rounded-lg bg-[#a9b08d] px-4 py-2.5 text-sm font-semibold text-[#11130e]" onClick={() => openJob()}>เพิ่มงาน</button>}
            </div>
            {(page === "today" ? todayJobs : reportedTodayJobs).length ? (
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {(page === "today" ? todayJobs : reportedTodayJobs).map((job) => (
                  <JobCard key={job.id} job={job} readOnly={!isOwner} onDetail={() => openDetail(job)} onEdit={isOwner ? () => openJob(job) : undefined} onUpdate={isOwner && page === "today" ? () => openUpdate(job) : undefined} />
                ))}
              </div>
            ) : (
              <div className="rounded-xl border border-[#2a2d30] px-5 py-12 text-center">
                <h2 className="font-medium">{page === "today" ? "วันนี้ไม่มีงานที่รอบันทึก" : "ยังไม่มีการบันทึกงานวันนี้"}</h2>
                <p className="mt-2 text-sm text-[#a1a5a6]">{page === "today" ? "งานที่ยังไม่ได้บันทึกจะแสดงที่นี่" : "งานที่บันทึกแล้วในวันนี้จะแสดงที่นี่"}</p>
              </div>
            )}
          </section>
        ) : page === "dashboard" ? (
          <section className="mx-auto max-w-6xl py-6 md:py-10">
            <div className="mb-6 flex items-end justify-between gap-3">
              <div>
                <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">
                  ภาพรวมงาน
                </h1>
                <p className="mt-1 text-sm text-[#a1a5a6]">
                  รายได้ที่ปิดงานแล้วและงานที่กำลังทำ
                </p>
              </div>
              {isOwner && (
              <button
                className="rounded-lg bg-[#a9b08d] px-4 py-2.5 text-sm font-semibold text-[#11130e] transition hover:bg-[#bcc59f] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#a9b08d]"
                onClick={() => openJob()}
              >
                เพิ่มงาน
              </button>
              )}
            </div>
            <div className="grid grid-cols-2 items-stretch gap-3 md:grid-cols-3 md:gap-4">
              {isOwner && <div className="col-span-2 flex min-w-0 flex-col gap-2 md:col-span-1">
                <select
                  aria-label="เลือกเดือน"
                  value={months.includes(month) ? month : months[0]}
                  onChange={(e) => setMonth(e.target.value)}
                  className="rounded-md border border-[#34383a] bg-[#1b1e20] px-2 py-1 text-xs"
                >
                  {months.map((key) => (
                    <option key={key} value={key}>
                      {new Intl.DateTimeFormat("th-TH", {
                        month: "short",
                        year: "numeric",
                      }).format(new Date(`${key}-01T00:00:00`))}
                    </option>
                  ))}
                </select>
                <MetricCard
                  label="รายได้เดือนที่เลือก"
                  value={money(monthIncome)}
                  change={`${completedJobsInMonth.length} งาน`}
                  detail="นับเฉพาะงานที่ปิดแล้ว"
                  className="farmnote-metric max-w-none min-w-0 flex-1 px-0"
                />
              </div>}
              <Metric
                title="กำลังทำ"
                value={jobs.filter((job) => job.status === "active").length}
              />
              <Metric title="งานทั้งหมด" value={jobs.length} />
            </div>
            <section className="mt-8 overflow-hidden border-y border-[#2a2d30]">
              <div className="flex items-center justify-between border-b border-[#2a2d30] px-1 py-4">
                <div>
                  <h2 className="font-semibold">งานล่าสุด</h2>
                  <p className="mt-1 text-xs text-[#a1a5a6]">
                    รายได้จะนับเมื่อปิดงานแล้วเท่านั้น
                  </p>
                </div>
                <button
                  className="text-sm text-[#cad2b2]"
                  onClick={() => setPage("genshin")}
                >
                  ดูเกม
                </button>
              </div>
              {sorted.length ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs sm:text-sm">
                    <thead className="text-xs text-[#a1a5a6]">
                      <tr>
                        {["ชื่องาน", "เกม", "ลูกค้า", "สถานะ", "รายงานล่าสุด", "รายได้"].filter((_, index) => isOwner || (index !== 2 && index !== 5)).map(
                          (x) => (
                            <th key={x} className={`px-2 py-3 font-medium sm:px-3 lg:px-5 ${x === "เกม" || x === "ลูกค้า" || x === "รายงานล่าสุด" ? "hidden lg:table-cell" : ""}`}>
                              {x}
                            </th>
                          ),
                        )}
                      </tr>
                    </thead>
                    <tbody>
                      {sorted.slice(0, 6).map((job) => (
                        <tr key={job.id} className="border-t border-[#2a2d30] transition-colors hover:bg-white/[.025]">
                          <td className="px-2 py-3 sm:px-3 lg:px-5">
                            <button
                              className="text-left hover:text-[#cad2b2]"
                              onClick={() => openDetail(job)}
                            >
                              {job.title}
                            </button>
                            <span className="mt-1 block text-[10px] text-[#a1a5a6] lg:hidden">
                              {games[job.game]}{isOwner ? " / " + (job.client || "-") : ""}
                            </span>
                            <span className="block text-[10px] text-[#848889] lg:hidden">
                              รายงานล่าสุด {job.updates.at(-1)?.date ? dateText(job.updates.at(-1).date) : "ยังไม่มี"}
                            </span>
                          </td>
                          <td className="hidden px-5 py-3 text-[#a1a5a6] lg:table-cell">
                            {games[job.game]}
                          </td>
                          {isOwner && <td className="hidden px-5 py-3 text-[#a1a5a6] lg:table-cell">{job.client || "-"}</td>}
                          <td className="px-2 py-3 sm:px-3 lg:px-5">
                            <Status status={job.status} />
                          </td>
                          <td className="hidden px-5 py-3 text-[#a1a5a6] lg:table-cell">
                            {job.updates.at(-1)?.date ? dateText(job.updates.at(-1).date) : "ยังไม่มี"}
                          </td>
                          {isOwner && <td className="px-2 py-3 text-right tabular-nums sm:px-3 lg:px-5">{money(job.status === "completed" ? job.agreedAmount : 0)}</td>}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <Empty
                  title="เริ่มบันทึกงานแรกของคุณ"
                  action={isOwner ? () => openJob() : undefined}
                />
              )}
            </section>
          </section>
        ) : (
          <section className="mx-auto max-w-6xl py-6 md:py-10">
            <div className="mb-6 flex items-end justify-between gap-3">
              <div>
                <h1 className="text-2xl font-semibold md:text-3xl">
                  {games[page]}
                </h1>
                <p className="mt-1 text-sm text-[#a1a5a6]">
                  {new Intl.DateTimeFormat("th-TH", { month: "long", year: "numeric" }).format(new Date(`${selectedGameMonth}-01T00:00:00`))} · เสร็จแล้ว {completedGameMonthJobs.length} / ทั้งหมด {gameMonthJobs.length} งาน
                </p>
              </div>
              {isOwner && (
              <button
                className="rounded-lg bg-[#a9b08d] px-4 py-2.5 text-sm font-semibold text-[#11130e]"
                onClick={() => openJob()}
              >
                เพิ่มงาน
              </button>
              )}
            </div>
            <label className="mb-5 block max-w-xs text-xs text-[#a1a5a6]">
              เลือกเดือน
              <select className={`${field} mt-2`} value={selectedGameMonth} onChange={(e) => setGameMonth(e.target.value)}>
                {gameMonths.map((key) => <option key={key} value={key}>{new Intl.DateTimeFormat("th-TH", { month: "long", year: "numeric" }).format(new Date(`${key}-01T00:00:00`))}</option>)}
              </select>
            </label>
            <div className="mb-5 flex gap-2">
              {[
                ["all", "ทั้งหมด"],
                ["active", "กำลังทำ"],
                ["completed", "เสร็จแล้ว"],
              ].map(([key, label]) => (
                <button
                  key={key}
                  onClick={() => setStatusFilter(key)}
                  className={`rounded-lg border px-3 py-2 text-sm transition ${statusFilter === key ? "border-[#80896b] bg-[#212523] text-[#d0d6c3]" : "border-[#2c3032] text-[#a1a5a6] hover:bg-[#181a1c]"}`}
                >
                  {label}{" "}
                  <span className="ml-1 text-xs">
                    {key === "all"
                      ? gameMonthJobs.length
                      : gameMonthJobs.filter((job) => job.status === key).length}
                  </span>
                </button>
              ))}
            </div>
            {visibleJobs.length ? (
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {visibleJobs.map((job) => (
                  <JobCard
                    key={job.id}
                    job={job}
                    readOnly={!isOwner}
                    onDetail={() => openDetail(job)}
                    onEdit={isOwner ? () => openJob(job) : undefined}
                    onUpdate={isOwner ? () => openUpdate(job) : undefined}
                  />
                ))}
              </div>
            ) : (
              <Empty title="ยังไม่มีงานในหมวดนี้" action={isOwner ? () => openJob() : undefined} />
            )}
          </section>
        )}
        <footer className="border-t border-[#2a2d30] py-5 text-xs text-[#848889]">
          Farmnote · บันทึกงานส่วนตัว
        </footer>
      </main>
      {isOwner && modal === "job" && (
        <JobModal
          job={selected}
          editing={editing}
          close={() => setModal("")}
          save={async (values) => {
            setBusy(true);
            const old = selected;
            const job = old
              ? {
                  ...old,
                  ...values,
                  completedAt:
                    values.status === "completed"
                      ? old.completedAt || new Date().toISOString()
                      : null,
                  agreedAmount: old.agreedAmount,
                }
              : {
                  ...values,
                  id: crypto.randomUUID(),
                  updates: [],
                  completedAt:
                    values.status === "completed"
                      ? new Date().toISOString()
                      : null,
                  agreedAmount: Number(values.agreedAmount),
                };
            const autoCompleted = job.status === "active" && hasJobReachedCompletion(job);
            if (autoCompleted) {
              job.status = "completed";
              job.completedAt = new Date().toISOString();
            }
            try {
              await save(job);
              setJobs((items) =>
                old
                  ? items.map((item) => (item.id === job.id ? job : item))
                  : [job, ...items],
              );
              setModal("");
              notify(autoCompleted
                ? "ครบเงื่อนไขแล้ว ปิดงานเรียบร้อย"
                : old ? "อัปเดตงานแล้ว" : "เพิ่มงานแล้ว");
            } catch (error) {
              notify(`บันทึกไม่สำเร็จ: ${error.message}`);
            } finally {
              setBusy(false);
            }
          }}
          busy={busy}
        />
      )}
      {isOwner && modal === "update" && selected && (
        <UpdateModal
          job={selected}
          close={() => setModal("")}
          busy={busy}
          save={async (entry) => {
            const old = selected;
            const next = {
              ...old,
              updates: [...old.updates, entry],
              updatedAt: new Date().toISOString(),
            };
            if (old.status === "active" && hasJobReachedCompletion(next)) {
              next.status = "completed";
              next.completedAt = new Date().toISOString();
            }
            setBusy(true);
            try {
              await saveUpdate(next, entry);
              updateSaved(
                next,
                next.status === "completed" && old.status === "active"
                  ? "ครบเงื่อนไขแล้ว ปิดงานเรียบร้อย"
                  : "บันทึกความคืบหน้าแล้ว",
              );
            } catch (error) {
              notify(`บันทึกไม่สำเร็จ: ${error.message}`);
            } finally {
              setBusy(false);
            }
          }}
        />
      )}
      {modal === "detail" && selected && (
        <DetailModal
          job={jobs.find((job) => job.id === selected.id) || selected}
          close={() => setModal("")}
          readOnly={!isOwner}
          onEdit={() =>
            openJob(jobs.find((job) => job.id === selected.id) || selected)
          }
          onUpdate={() =>
            openUpdate(jobs.find((job) => job.id === selected.id) || selected)
          }
          onDelete={async () => {
            if (!isOwner) return;
            const job = jobs.find((item) => item.id === selected.id);
            if (
              !job ||
              !window.confirm(`ลบงาน “${job.title}” และประวัติทั้งหมดใช่ไหม?`)
            )
              return;
            const { error } = await client
              .from("farm_jobs")
              .delete()
              .eq("id", job.id);
            if (error) {
              notify(`ลบงานไม่สำเร็จ: ${error.message}`);
              return;
            }
            setJobs((items) => items.filter((item) => item.id !== job.id));
            setModal("");
            notify("ลบงานแล้ว");
          }}
          calendarMonth={calendarMonth}
          setCalendarMonth={setCalendarMonth}
          careDate={careDate}
          setCareDate={setCareDate}
        />
      )}
      {!isOwner && loginOpen && <Auth client={client} message={authMessage} setMessage={setAuthMessage} rememberSession={rememberSession} close={() => setLoginOpen(false)} />}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 left-1/2 z-50 -translate-x-1/2 rounded-lg bg-[#deded9] px-4 py-3 text-sm text-[#0e0f10] shadow-xl md:bottom-6"
        >
          {toast}
        </div>
      )}
    </div>
  );
}

function Brand() {
  return (
    <a
      href="#dashboard"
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
function NavButton({ active, onClick, children }) {
  return (
    <button
      onClick={onClick}
      className={`flex h-11 flex-1 items-center justify-center gap-1 rounded-lg px-2 text-[10px] transition md:my-0.5 md:flex-none md:justify-start md:gap-2 md:px-3 md:text-xs ${active ? "bg-[#212523] font-semibold text-[#d0d6c3]" : "text-[#a1a5a6] hover:bg-[#1b1e20] hover:text-[#e9e9e4]"}`}
    >
      {children}
    </button>
  );
}
function Metric({ title, value, children }) {
  return (
    <article className="min-h-28 border-b border-[#2a2d30] bg-transparent px-0 py-4 md:min-h-32 md:px-4">
      <div className="flex items-center justify-between gap-2 text-xs text-[#a1a5a6]">
        <span>{title}</span>
        {children}
      </div>
      <strong className="mt-3 block text-xl font-semibold tracking-tight tabular-nums text-[#e9e9e4] md:text-2xl">
        {value}
      </strong>
    </article>
  );
}
function Status({ status }) {
  return (
    <span
      className={`rounded-full px-2.5 py-1 text-xs ${status === "completed" ? "bg-[#202823] text-[#b5c7ba]" : "bg-[#212523] text-[#c1c9a3]"}`}
    >
      {status === "completed" ? "เสร็จแล้ว" : "กำลังทำ"}
    </span>
  );
}
function Empty({ title, action }) {
  return (
    <div className="px-5 py-12 text-center">
      <h3 className="font-semibold">{title}</h3>
      <p className="mt-2 text-sm text-[#a1a5a6]">{action ? "Add a job to start tracking progress." : "\u0e44\u0e21\u0e48\u0e21\u0e35\u0e07\u0e32\u0e19\u0e43\u0e19\u0e23\u0e30\u0e1a\u0e1a"}</p>
      {action && <button className={`${btn} mt-4`} onClick={action}>
        เพิ่มงานแรก
      </button>}
    </div>
  );
}
function JobCard({ job, onDetail, onEdit, onUpdate, readOnly = false }) {
  const selectedServices = servicesOf(job);
  const gems = selectedServices.includes('gem_farm') ? job.updates.reduce((sum, item) => sum + (Number(item.gemsEarned) || 0), 0) : 0;
  const oreTotals = job.updates.reduce((totals, entry) => {
    for (const log of entry.oreLogs || []) totals[log.oreType] = (totals[log.oreType] || 0) + (Number(log.earned) || 0);
    return totals;
  }, {});
  const oculusTotals = job.updates.reduce((totals, entry) => {
    for (const log of entry.oculusLogs || []) totals[log.oculusType] = (totals[log.oculusType] || 0) + (Number(log.earned) || 0);
    return totals;
  }, {});
  const progress = job.targetGems ? Math.min(100, Math.round((gems / job.targetGems) * 100)) : 0;
  const reportDates = [...new Set(job.updates.map((item) => item.date).filter(Boolean))].sort();
  const details = [];
  if (selectedServices.includes('gem_farm')) details.push(`${gems.toLocaleString('th-TH')} / ${job.targetGems.toLocaleString('th-TH')} ${currency[job.game]} (${progress}%)`);
  if (selectedServices.includes('ore_farm')) details.push(`แร่ครบ ${job.oreTypes.filter((type) => Number(job.oreTargets?.[type]) > 0 && (oreTotals[type] || 0) >= Number(job.oreTargets[type])).length}/${job.oreTypes.length}`);
  if (selectedServices.includes('oculus_farm')) details.push(`คูลัสครบ ${job.oculusTypes.filter((type) => Number(job.oculusTargets?.[type]) > 0 && (oculusTotals[type] || 0) >= Number(job.oculusTargets[type])).length}/${job.oculusTypes.length}`);
  if (selectedServices.some((service) => ['world_quest', 'story_quest'].includes(service))) details.push(`${job.updates.reduce((sum, entry) => sum + (Number(entry.questsCompleted) || 0), 0)} / ${job.targetQuests} เควส`);
  if (selectedServices.includes('account_care')) details.push(`${job.durationDays} วัน · บันทึกแล้ว ${reportDates.length} วัน`);
  const detail = details.join(' · ');
  const categoryNames = selectedServices.map((service) => serviceOptions.find(([value]) => value === service)?.[1]).filter(Boolean).join(', ');
  const description = [!readOnly && job.client, categoryNames, dateText(job.date), detail].filter(Boolean).join(' / ');
  return (
    <div id={'job-' + job.id} className='overflow-hidden rounded-xl border border-[#292c2f] bg-[#141618] transition hover:border-[#4a4e42]' onClick={(event) => {
      if (event.target.closest('a')) { event.preventDefault(); onDetail(); }
    }}>
      <HorizontalCard
        image={job.game === 'genshin' ? genshinIcon : wuwaIcon}
        imageAlt={games[job.game]}
        label={job.status === 'completed' ? 'เสร็จแล้ว' : 'กำลังทำ'}
        title={job.title}
        description={description}
        price={readOnly ? '' : money(job.agreedAmount)}
        actionLabel='ดูรายละเอียด'
        href={'#job-' + job.id}
        className='!max-w-none !rounded-none !border-0 !shadow-none'
      />
      {selectedServices.includes('gem_farm') && (
        <div className='flex items-center gap-2 px-4 pt-1'>
          <div className='h-1 flex-1 rounded-full bg-[#2c3032]'><div className='h-full rounded-full bg-[#a9b08d]' style={{ width: progress + '%' }} /></div>
          <span className='text-[10px] tabular-nums text-[#a1a5a6]'>{progress}%</span>
        </div>
      )}
      <div className='mx-4 mt-3 border-t border-[#2a2d30] py-3'>
        <div className='flex flex-wrap items-center justify-between gap-2'>
          <span className='text-xs text-[#a1a5a6]'>บันทึกแล้ว {reportDates.length} วัน</span>
          {reportDates.length ? (
            <div className='flex flex-wrap gap-1.5' aria-label={`รายงาน ${reportDates.length} วัน`}>
              {reportDates.slice(-5).map((date) => (
                <time key={date} dateTime={date} className='rounded-md border border-[#34383a] px-2 py-1 text-[10px] tabular-nums text-[#deded9]'>
                  {new Intl.DateTimeFormat('th-TH', { day: 'numeric', month: 'short' }).format(new Date(`${date}T00:00:00`))}
                </time>
              ))}
            </div>
          ) : <span className='text-xs text-[#848889]'>ยังไม่มีบันทึก</span>}
        </div>
      </div>
      {(onEdit || onUpdate) && <div className='flex gap-2 px-4 pb-4'>
        {onUpdate && <button onClick={onUpdate} className='flex-1 rounded-lg border border-[#34383a] bg-[#1b1e20] px-2 py-2 text-xs text-[#deded9] transition hover:bg-[#222526]'>บันทึกรายวัน</button>}
        {onEdit && <button onClick={onEdit} className={btn + ' px-3 py-2 text-xs'}>แก้ไข</button>}
      </div>}
    </div>
  );
}
function Modal({ title, close, children, wide = false }) {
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
        className={`my-auto max-h-[calc(100dvh-1.5rem)] w-full ${wide ? "max-w-2xl" : "max-w-lg"} overscroll-contain overflow-y-auto rounded-2xl border border-[#34383a] bg-[#141618] p-5 shadow-2xl sm:max-h-[calc(100dvh-3rem)] md:p-6`}
      >
        <header className="mb-5 flex items-start justify-between gap-4">
          <h2 className="text-lg font-semibold">{title}</h2>
          <button
            onClick={close}
            className="rounded px-2 text-xl text-[#a1a5a6] hover:bg-[#222526]"
            aria-label="ปิด"
          >
            ปิด
          </button>
        </header>
        {children}
      </section>
    </div>
  );
}
function JobModal({ job, editing, close, save, busy }) {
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
  const set = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));
  const input = (label, key, props = {}) => (
    <label className="block text-sm text-[#adb0b0]">
      {label}
      <input
        className={field}
        value={form[key]}
        onChange={(e) => set(key, e.target.value)}
        {...props}
      />
    </label>
  );
  return (
    <Modal title={editing ? "แก้ไขงาน" : "เพิ่มงานใหม่"} close={close}>
      <form
        className="grid gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (!form.services.length) { setFormError("เลือกหมวดงานอย่างน้อยหนึ่งหมวด"); return; }
          if (form.services.includes("ore_farm")) {
            if (!form.oreTypes.length) {
              setFormError("เลือกแร่ที่รับฟาร์มอย่างน้อย 1 ชนิด");
              return;
            }
            if (form.oreTypes.some((oreType) => {
              const target = Number(form.oreTargets[oreType]);
              return !Number.isInteger(target) || target < 1;
            })) {
              setFormError("ใส่เป้าหมายเป็นจำนวนเต็มอย่างน้อย 1 สำหรับแร่ที่เลือกทุกชนิด");
              return;
            }
          }
          if (form.services.includes("oculus_farm")) {
            if (!form.oculusTypes.length) {
              setFormError("เลือกคูลัสที่รับฟาร์มอย่างน้อย 1 ประเภท");
              return;
            }
            if (form.oculusTypes.some((type) => {
              const target = Number(form.oculusTargets[type]);
              return !Number.isInteger(target) || target < 1;
            })) {
              setFormError("ใส่เป้าหมายเป็นจำนวนเต็มอย่างน้อย 1 สำหรับคูลัสที่เลือกทุกประเภท");
              return;
            }
          }
          if (form.services.some((service) => ["world_quest", "story_quest"].includes(service)) && (!Number.isInteger(Number(form.targetQuests)) || Number(form.targetQuests) < 1)) {
            setFormError("ระบุจำนวนเควสเป้าหมายอย่างน้อย 1 เควส");
            return;
          }
          save({
            ...form,
            service: form.services[0],
            customerConditions: form.customerConditions.trim(),
            targetGems:
              form.services.includes("gem_farm") ? Number(form.targetGems) : 0,
            targetQuests: form.services.some((service) => ["world_quest", "story_quest"].includes(service)) ? Number(form.targetQuests) : 0,
            oreTypes: form.services.includes("ore_farm") ? form.oreTypes : [],
            oreTargets: form.services.includes("ore_farm")
              ? Object.fromEntries(form.oreTypes.map((oreType) => [oreType, Number(form.oreTargets[oreType])]))
              : {},
            oculusTypes: form.services.includes("oculus_farm") ? form.oculusTypes : [],
            oculusTargets: form.services.includes("oculus_farm")
              ? Object.fromEntries(form.oculusTypes.map((type) => [type, Number(form.oculusTargets[type])]))
              : {},
            durationDays:
              form.services.includes("account_care") ? Number(form.durationDays) : 0,
            agreedAmount: Number(form.agreedAmount),
          });
        }}
      >
        <label className="block text-sm text-[#adb0b0]">
          ชื่องาน
          <input
            className={field}
            required
            maxLength="80"
            value={form.title}
            onChange={(e) => set("title", e.target.value)}
            placeholder="เช่น ฟาร์ม 6,400 เจม"
          />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="text-sm text-[#adb0b0]">
            เกม
            <select
              className={field}
              value={form.game}
              onChange={(e) => {
                const game = e.target.value;
                setForm((prev) => {
                  const services = game === "genshin" ? prev.services : prev.services.filter((service) => !["ore_farm", "world_quest", "story_quest", "oculus_farm"].includes(service));
                  return { ...prev, game, services: services.length ? services : ["gem_farm"], service: services[0] || "gem_farm" };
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
              {serviceOptions.filter(([service]) => form.game === "genshin" || ["gem_farm", "account_care"].includes(service)).map(([service, label]) => (
                <label key={service} className="flex items-center gap-2 rounded-lg border border-[#34383a] px-3 py-2 text-[#deded9]">
                  <input type="checkbox" checked={form.services.includes(service)} onChange={(e) => {
                    setFormError("");
                    setForm((prev) => {
                      const services = e.target.checked ? [...prev.services, service] : prev.services.filter((item) => item !== service);
                      return { ...prev, services, service: services[0] || "" };
                    });
                  }} className="accent-[#a9b08d]" />
                  {label}
                </label>
              ))}
            </div>
          </fieldset>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {input("ลูกค้า", "client", {
            maxLength: 60,
            required: form.services.includes("account_care"),
            placeholder: "ชื่อลูกค้า",
          })}
          <label className="block text-sm text-[#adb0b0]">
            ค่าจ้างที่ตกลง (บาท)
            <input
              className={field}
              type="number"
              min="0"
              step="0.01"
              required
              readOnly={editing}
              value={form.agreedAmount}
              onChange={(e) => set("agreedAmount", e.target.value)}
            />
            {editing && (
              <small className="text-xs text-[#929697]">
                ค่าจ้างกำหนดตอนเพิ่มงานและแก้ไขไม่ได้
              </small>
            )}
          </label>
        </div>
        <label className="block text-sm text-[#adb0b0]">
          เงื่อนไขของลูกค้า
          <textarea
            className={`${field} min-h-24 resize-y`}
            maxLength={1000}
            rows={3}
            value={form.customerConditions}
            onChange={(e) => set("customerConditions", e.target.value)}
            placeholder="เช่น งานที่ต้องทำเป็นพิเศษ หรือข้อตกลงในการส่งมอบ"
          />
          <small className="text-xs text-[#929697]">ไม่เกิน 1,000 ตัวอักษร</small>
        </label>
        {form.services.includes("gem_farm") && input("เป้าหมายเจม / แอสไตรต์", "targetGems", { type: "number", min: 1, step: 1, required: true })}
        {form.services.some((service) => ["world_quest", "story_quest"].includes(service)) && input("จำนวนเควสทั้งหมดตามที่ตกลง", "targetQuests", { type: "number", min: 1, step: 1, required: true, placeholder: "เช่น 12" })}
        {form.services.includes("ore_farm") && <fieldset className="grid gap-2"><legend className="text-sm text-[#adb0b0]">แร่และจำนวนเป้าหมาย</legend>{ores.map(([type, label]) => <label key={type} className="grid grid-cols-[1fr_7rem] items-center gap-3 text-sm"><span className="flex items-center gap-2"><input type="checkbox" checked={form.oreTypes.includes(type)} onChange={(e) => set("oreTypes", e.target.checked ? [...form.oreTypes, type] : form.oreTypes.filter((item) => item !== type))} className="accent-[#a9b08d]" />{label}</span>{form.oreTypes.includes(type) && <input className={field} type="number" min="1" required value={form.oreTargets[type] ?? ""} onChange={(e) => set("oreTargets", { ...form.oreTargets, [type]: e.target.value })} />}</label>)}</fieldset>}
        {form.services.includes("oculus_farm") && <fieldset className="grid gap-2"><legend className="text-sm text-[#adb0b0]">คูลัสและจำนวนเป้าหมาย</legend>{oculi.map(([type, label]) => <label key={type} className="grid grid-cols-[1fr_7rem] items-center gap-3 text-sm"><span className="flex items-center gap-2"><input type="checkbox" checked={form.oculusTypes.includes(type)} onChange={(e) => set("oculusTypes", e.target.checked ? [...form.oculusTypes, type] : form.oculusTypes.filter((item) => item !== type))} className="accent-[#a9b08d]" />{label}</span>{form.oculusTypes.includes(type) && <input className={field} type="number" min="1" required value={form.oculusTargets[type] ?? ""} onChange={(e) => set("oculusTargets", { ...form.oculusTargets, [type]: e.target.value })} />}</label>)}</fieldset>}
        {form.services.includes("account_care") && input("ระยะเวลางาน (วัน)", "durationDays", { type: "number", min: 1, step: 1, required: true })}
        {formError && <p role="alert" className="text-xs text-[#dfa197]">{formError}</p>}
        <div className="grid grid-cols-2 gap-3">
          <label className="text-sm text-[#adb0b0]">
            สถานะ
            <select
              className={field}
              value={form.status}
              onChange={(e) => set("status", e.target.value)}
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
            className="rounded-lg bg-[#a9b08d] px-4 py-2 text-sm font-semibold text-[#11130e] disabled:opacity-60"
          >
            {busy ? "กำลังบันทึก…" : "บันทึกงาน"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function UpdateModal({ job, close, save, busy }) {
  const last = job.updates.at(-1);
  const [values, setValues] = useState({
    currencyStart: last?.currencyEnd || 0,
    rollsStart: last?.rollsEnd || 0,
    currencyEnd: "",
    rollsEnd: "",
    questsCompleted: "",
    note: "",
    date: today(),
  });
  const [checks, setChecks] = useState(() => checklistChecksFor(job, job.game, today()));
  const set = (key, value) => setValues((prev) => ({ ...prev, [key]: value }));
  const selectedServices = servicesOf(job);
  const gem = selectedServices.includes("gem_farm");
  const oreFarm = selectedServices.includes("ore_farm");
  const oculusFarm = selectedServices.includes("oculus_farm");
  const questFarm = selectedServices.some((service) => ["world_quest", "story_quest"].includes(service));
  const oreValues = Object.fromEntries(job.oreTypes.map((type) => {
    const previous = [...job.updates].reverse().find((entry) => entry.oreLogs?.some((log) => log.oreType === type));
    return [type, { start: previous?.oreLogs?.find((log) => log.oreType === type)?.end ?? 0, end: "" }];
  }));
  const [oreCounts, setOreCounts] = useState(oreValues);
  const oculusValues = Object.fromEntries(job.oculusTypes.map((type) => {
    const previous = [...job.updates].reverse().find((entry) => entry.oculusLogs?.some((log) => log.oculusType === type));
    return [type, { start: previous?.oculusLogs?.find((log) => log.oculusType === type)?.end ?? 0, end: "" }];
  }));
  const [oculusCounts, setOculusCounts] = useState(oculusValues);
  return (
    <Modal
      title={selectedServices.length > 1 ? "บันทึกความคืบหน้ารายวัน" : gem ? "บันทึกยอดฟาร์มรายวัน" : oreFarm ? "บันทึกจำนวนแร่รายวัน" : oculusFarm ? "บันทึกจำนวนคูลัสรายวัน" : questFarm ? "บันทึกจำนวนเควสรายวัน" : "เช็กลิสต์ดูแลไอดีรายวัน"}
      close={close}
    >
      <form
        className="grid gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          const entry = { date: values.date, note: values.note.trim() };
          if (gem) {
            const start = Number(values.currencyStart), end = Number(values.currencyEnd), rollsStart = Number(values.rollsStart), rollsEnd = Number(values.rollsEnd);
            if ([start, end, rollsStart, rollsEnd].some((value) => !Number.isInteger(value) || value < 0)) return;
            Object.assign(entry, { currencyStart: start, currencyEnd: end, rollsStart, rollsEnd, gemsEarned: end - start + (rollsEnd - rollsStart) * 160, rollsEarned: rollsEnd - rollsStart });
          }
          if (oreFarm) {
            const oreLogs = job.oreTypes.map((oreType) => { const start = Number(oreCounts[oreType]?.start), end = Number(oreCounts[oreType]?.end); return { oreType, start, end, earned: end - start }; });
            if (oreLogs.some(({ start, end }) => !Number.isInteger(start) || !Number.isInteger(end) || start < 0 || end < start)) return;
            entry.oreLogs = oreLogs;
          }
          if (oculusFarm) {
            const oculusLogs = job.oculusTypes.map((oculusType) => { const start = Number(oculusCounts[oculusType]?.start), end = Number(oculusCounts[oculusType]?.end); return { oculusType, start, end, earned: end - start }; });
            if (oculusLogs.some(({ start, end }) => !Number.isInteger(start) || !Number.isInteger(end) || start < 0 || end < start)) return;
            entry.oculusLogs = oculusLogs;
          }
          if (questFarm) { const count = Number(values.questsCompleted); if (!Number.isInteger(count) || count < 1) return; entry.questsCompleted = count; }
          if (selectedServices.includes("account_care")) entry.checklist = tasksFor(job.game).map((task, i) => {
            if (typeof task === "string") return { label: task, done: Boolean(checks[i]) };
            if (!task.groups) return { label: task.label, done: Boolean(checks[i]) };
            const groups = task.groups.map((label, groupIndex) => ({
              label,
              done: task.subtasks?.length
                ? task.subtasks.every((_, subtaskIndex) => Boolean(checks[`${i}:${groupIndex}:${subtaskIndex}`]))
                : Boolean(checks[`${i}:${groupIndex}`]),
              ...(task.subtasks?.length ? { subtasks: task.subtasks.map((subtask, subtaskIndex) => ({ label: subtask, done: Boolean(checks[`${i}:${groupIndex}:${subtaskIndex}`]) })) } : {}),
            }));
            return { label: task.label, done: groups.every((group) => group.done), groups };
          });
          save(entry);
        }}
      >
        {gem && <div className="grid grid-cols-2 gap-3">{[["currencyStart", `${currency[job.game]} เริ่มต้น`], ["rollsStart", "โรลเริ่มต้น"], ["currencyEnd", `${currency[job.game]} สิ้นวัน`], ["rollsEnd", "โรลสิ้นวัน"]].map(([key, label]) => <label key={key} className="text-sm text-[#adb0b0]">{label}<input className={field} type="number" min="0" step="1" required value={values[key]} onChange={(e) => set(key, e.target.value)} /></label>)}</div>}
        {oreFarm && <div className="grid gap-3">{job.oreTypes.map((type) => <fieldset key={type} className="grid grid-cols-2 gap-3 rounded-lg border border-[#2c3032] p-3"><legend className="px-1 text-sm">{ores.find(([value]) => value === type)?.[1] || type}</legend>{[["start", "Start"], ["end", "End"]].map(([key, label]) => <label key={key} className="text-sm">{label}<input className={field} type="number" min={key === "end" ? oreCounts[type].start : 0} required value={oreCounts[type][key]} onChange={(e) => setOreCounts((prev) => ({ ...prev, [type]: { ...prev[type], [key]: e.target.value } }))} /></label>)}</fieldset>)}</div>}
        {oculusFarm && <div className="grid gap-3">{job.oculusTypes.map((type) => <fieldset key={type} className="grid grid-cols-2 gap-3 rounded-lg border border-[#2c3032] p-3"><legend className="px-1 text-sm">{oculi.find(([value]) => value === type)?.[1] || type}</legend>{[["start", "Start"], ["end", "End"]].map(([key, label]) => <label key={key} className="text-sm">{label}<input className={field} type="number" min={key === "end" ? oculusCounts[type].start : 0} required value={oculusCounts[type][key]} onChange={(e) => setOculusCounts((prev) => ({ ...prev, [type]: { ...prev[type], [key]: e.target.value } }))} /></label>)}</fieldset>)}</div>}
        {questFarm && <label className="text-sm text-[#adb0b0]">จำนวนเควสที่ทำวันนี้ (เป้าหมาย {job.targetQuests} เควส)<input className={field} type="number" min="1" step="1" required value={values.questsCompleted} onChange={(e) => set("questsCompleted", e.target.value)} /></label>}
        {selectedServices.includes("account_care") && <div className="rounded-xl border border-[#2c3032] bg-[#181a1c] p-4"><p className="mb-3 text-sm text-[#adb0b0]">เช็กลิสต์วันนี้</p>{tasksFor(job.game).map((task, i) => typeof task === "string" || !task.groups ? <label key={typeof task === "string" ? task : task.label} className="flex items-center gap-3 border-t border-[#292c2f] py-2.5 text-sm"><input type="checkbox" checked={Boolean(checks[i])} onChange={(e) => setChecks((prev) => ({ ...prev, [i]: e.target.checked }))} className="accent-[#a9b08d]" />{typeof task === "string" ? task : task.label}</label> : <fieldset key={task.label} className="border-t border-[#292c2f] py-2.5"><legend className="text-sm text-[#deded9]">{task.label}</legend><div className="grid gap-2 sm:grid-cols-2">{task.groups.map((group, groupIndex) => <div key={group} className="rounded-lg border border-[#34383a] p-2.5"><p className="mb-1 text-xs text-[#a1a5a6]">{group}</p>{task.subtasks ? task.subtasks.map((subtask, subtaskIndex) => { const key = `${i}:${groupIndex}:${subtaskIndex}`; return <label key={subtask} className="flex items-center gap-2 py-1 text-sm"><input type="checkbox" checked={Boolean(checks[key])} onChange={(e) => setChecks((prev) => ({ ...prev, [key]: e.target.checked }))} className="accent-[#a9b08d]" />{subtask}</label>; }) : <label className="flex items-center gap-2 py-1 text-sm"><input type="checkbox" checked={Boolean(checks[`${i}:${groupIndex}`])} onChange={(e) => setChecks((prev) => ({ ...prev, [`${i}:${groupIndex}`]: e.target.checked }))} className="accent-[#a9b08d]" />ทำแล้ว</label>}</div>)}</div></fieldset>)}</div>}
        <label className="text-sm text-[#adb0b0]">
          รายละเอียดเพิ่มเติม
          <input
            className={field}
            maxLength="120"
            value={values.note}
            onChange={(e) => set("note", e.target.value)}
            placeholder="บันทึกเพิ่มเติม (ถ้ามี)"
          />
        </label>
        <label className="text-sm text-[#adb0b0]">
          วันที่
          <input
            className={field}
            type="date"
            required
            value={values.date}
            onChange={(e) => {
              set("date", e.target.value);
              setChecks(checklistChecksFor(job, job.game, e.target.value));
            }}
          />
        </label>
        <div className="flex justify-end gap-2">
          <button type="button" className={btn} onClick={close}>
            ยกเลิก
          </button>
          <button
            disabled={busy}
            className="rounded-lg bg-[#a9b08d] px-4 py-2 text-sm font-semibold text-[#11130e]"
          >
            {busy ? "กำลังบันทึก…" : "บันทึก"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function DetailModal({
  job,
  readOnly = false,
  close,
  onEdit,
  onUpdate,
  onDelete,
  calendarMonth,
  setCalendarMonth,
  careDate,
  setCareDate,
}) {
  const selectedServices = servicesOf(job);
  const gem = selectedServices.includes("gem_farm");
  const oreFarm = selectedServices.includes("ore_farm");
  const oculusFarm = selectedServices.includes("oculus_farm");
  const questFarm = selectedServices.some((service) => ["world_quest", "story_quest"].includes(service));
  const reportedDays = new Set(job.updates.map((entry) => entry.date).filter(Boolean)).size;
  const gems = job.updates.reduce(
    (sum, entry) => sum + (Number(entry.gemsEarned) || 0),
    0,
  );
  const oreTotals = job.updates.reduce((totals, entry) => {
    for (const log of entry.oreLogs || []) totals[log.oreType] = (totals[log.oreType] || 0) + (Number(log.earned) || 0);
    return totals;
  }, {});
  const oculusTotals = job.updates.reduce((totals, entry) => {
    for (const log of entry.oculusLogs || []) totals[log.oculusType] = (totals[log.oculusType] || 0) + (Number(log.earned) || 0);
    return totals;
  }, {});
  const completedQuests = job.updates.reduce(
    (sum, entry) => sum + (Number(entry.questsCompleted) || 0),
    0,
  );
  const days = new Date(`${calendarMonth}-01T00:00:00`),
    monthEntries = job.updates.filter((entry) =>
      entry.date?.startsWith(calendarMonth),
    );
  const entries = monthEntries.reduce(
    (map, entry) => ((map[entry.date] ||= []).push(entry), map),
    {},
  );
  const startOffset = days.getDay(),
    count = new Date(days.getFullYear(), days.getMonth() + 1, 0).getDate();
  const moveMonth = (amount) => {
    const next = new Date(days.getFullYear(), days.getMonth() + amount, 1);
    setCalendarMonth(
      `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, "0")}`,
    );
  };
  const selectedEntries = entries[careDate] || [];
  const progressDetails = [];
  if (gem) progressDetails.push(`ฟาร์มแล้ว ${gems.toLocaleString("th-TH")} / ${job.targetGems.toLocaleString("th-TH")} ${currency[job.game]}`);
  if (oreFarm) progressDetails.push(`แร่ครบ ${job.oreTypes.filter((type) => Number(job.oreTargets?.[type]) > 0 && (oreTotals[type] || 0) >= Number(job.oreTargets[type])).length}/${job.oreTypes.length} ชนิด`);
  if (oculusFarm) progressDetails.push(`คูลัสครบ ${job.oculusTypes.filter((type) => Number(job.oculusTargets?.[type]) > 0 && (oculusTotals[type] || 0) >= Number(job.oculusTargets[type])).length}/${job.oculusTypes.length} ประเภท`);
  if (questFarm) progressDetails.push(`ทำเควสแล้ว ${completedQuests.toLocaleString("th-TH")} / ${job.targetQuests.toLocaleString("th-TH")}`);
  if (selectedServices.includes("account_care")) progressDetails.push(`ดูแลแล้ว ${reportedDays} / ${job.durationDays} วัน`);
  return (
    <Modal title={job.title} close={close} wide>
      <p className="-mt-3 mb-4 text-sm text-[#a1a5a6]">
        {games[job.game]}{!readOnly ? " / " + (job.client || "-") : ""} /{" "}
        {job.status === "completed" ? "เสร็จแล้ว" : "กำลังทำ"}
      </p>
      {!readOnly && <>
      <div className="rounded-xl border border-[#34383a] bg-[#191b1d] p-4">
        <p className="text-xs text-[#a1a5a6]">
          {job.status === "completed" ? "รายได้ที่นับแล้ว" : "รายได้หลังปิดงาน"}
        </p>
        <strong className="mt-1 block text-2xl text-[#d0d6c3]">
          {money(job.status === "completed" ? job.agreedAmount : 0)}
        </strong>
      </div>
      <p className="mt-3 text-sm text-[#a1a5a6]">
        ค่าจ้างที่ตกลง: {money(job.agreedAmount)}
      </p>
      </>}
      {!readOnly && (
      <section className="mt-4 rounded-xl border border-[#2c3032] bg-[#181a1c] p-4">
        <h3 className="text-xs font-medium text-[#a1a5a6]">เงื่อนไขของลูกค้า</h3>
        <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6 text-[#deded9]">
          {job.customerConditions?.trim() || "ไม่มีเงื่อนไขเพิ่มเติม"}
        </p>
      </section>
      )}
      <p className="mt-1 text-sm text-[#a1a5a6]">
        {progressDetails.join(" · ")}
      </p>
      <h3 className="mb-3 mt-5 font-semibold">
        {selectedServices.length > 1 ? "ประวัติความคืบหน้ารายวัน" : gem ? "ประวัติยอดฟาร์มรายวัน" : oreFarm ? "ประวัติฟาร์มแร่รายวัน" : oculusFarm ? "ประวัติเก็บคูลัสรายวัน" : questFarm ? "ประวัติการทำเควส" : "ปฏิทินเช็กลิสต์รายวัน"}
      </h3>
      {gem && (!selectedServices.includes("account_care") || selectedServices.length === 1) ? (
        <div className="max-h-64 space-y-2 overflow-auto">
          {[...job.updates]
            .sort((a, b) => b.date.localeCompare(a.date))
            .map((entry, i) => (
              <div
                key={`${entry.date}-${i}`}
                className="rounded-lg border border-[#2c3032] p-3 text-sm"
              >
                <strong>
                  {dateText(entry.date)} · +
                  {Number(entry.gemsEarned || 0).toLocaleString("th-TH")}{" "}
                  {currency[job.game]} · +{Number(entry.rollsEarned || 0)} โรล
                </strong>
                <p className="mt-1 text-xs text-[#a1a5a6]">
                  {entry.currencyStart} → {entry.currencyEnd}{" "}
                  {currency[job.game]} · {entry.rollsStart} → {entry.rollsEnd}{" "}
                  โรล {entry.note && `· ${entry.note}`}
                </p>
              </div>
            ))}
          {!job.updates.length && (
            <p className="text-sm text-[#a1a5a6]">ยังไม่มีรายการบันทึก</p>
          )}
        </div>
      ) : oreFarm && (!selectedServices.includes("account_care") || selectedServices.length === 1) ? (
        <div className="grid gap-3">
          <ul className="grid gap-1 rounded-lg border border-[#2c3032] p-3 text-xs text-[#a1a5a6] sm:grid-cols-2">
            {job.oreTypes.map((type) => (
              <li key={type}>
                {ores.find(([value]) => value === type)?.[1] || type}: {(oreTotals[type] || 0).toLocaleString("th-TH")} / {Number(job.oreTargets?.[type] || 0).toLocaleString("th-TH")}
              </li>
            ))}
          </ul>
          <div className="max-h-64 space-y-2 overflow-auto">
            {[...job.updates].sort((a, b) => b.date.localeCompare(a.date)).map((entry, i) => (
            <div key={`${entry.date}-${i}`} className="rounded-lg border border-[#2c3032] p-3 text-sm">
              <strong>{dateText(entry.date)}</strong>
              <ul className="mt-2 grid gap-1 text-xs text-[#a1a5a6] sm:grid-cols-2">
                {(entry.oreLogs || []).map((log) => (
                  <li key={log.oreType}>{ores.find(([value]) => value === log.oreType)?.[1] || log.oreType}: {log.start} → {log.end} · +{log.earned}</li>
                ))}
              </ul>
              {entry.note && <p className="mt-2 text-xs text-[#a1a5a6]">{entry.note}</p>}
            </div>
          ))}
          {!job.updates.length && <p className="text-sm text-[#a1a5a6]">ยังไม่มีรายการบันทึก</p>}
          </div>
        </div>
      ) : oculusFarm && (!selectedServices.includes("account_care") || selectedServices.length === 1) ? (
        <div className="grid gap-3">
          <ul className="grid gap-1 rounded-lg border border-[#2c3032] p-3 text-xs text-[#a1a5a6] sm:grid-cols-2">
            {job.oculusTypes.map((type) => (
              <li key={type}>
                {oculi.find(([value]) => value === type)?.[1] || type}: {(oculusTotals[type] || 0).toLocaleString("th-TH")} / {Number(job.oculusTargets?.[type] || 0).toLocaleString("th-TH")}
              </li>
            ))}
          </ul>
          <div className="max-h-64 space-y-2 overflow-auto">
            {[...job.updates].sort((a, b) => b.date.localeCompare(a.date)).map((entry, i) => (
              <div key={`${entry.date}-${i}`} className="rounded-lg border border-[#2c3032] p-3 text-sm">
                <strong>{dateText(entry.date)}</strong>
                <ul className="mt-2 grid gap-1 text-xs text-[#a1a5a6] sm:grid-cols-2">
                  {(entry.oculusLogs || []).map((log) => (
                    <li key={log.oculusType}>{oculi.find(([value]) => value === log.oculusType)?.[1] || log.oculusType}: {log.start} → {log.end} · +{log.earned}</li>
                  ))}
                </ul>
                {entry.note && <p className="mt-2 text-xs text-[#a1a5a6]">{entry.note}</p>}
              </div>
            ))}
            {!job.updates.length && <p className="text-sm text-[#a1a5a6]">ยังไม่มีรายการบันทึก</p>}
          </div>
        </div>
      ) : questFarm && (!selectedServices.includes("account_care") || selectedServices.length === 1) ? (
        <div className="max-h-64 space-y-2 overflow-auto">
          {[...job.updates].sort((a, b) => b.date.localeCompare(a.date)).map((entry, i) => (
            <div key={`${entry.date}-${i}`} className="rounded-lg border border-[#2c3032] p-3 text-sm">
              <strong>{dateText(entry.date)} · +{Number(entry.questsCompleted || 0).toLocaleString("th-TH")} เควส</strong>
              {entry.note && <p className="mt-1 text-xs text-[#a1a5a6]">{entry.note}</p>}
            </div>
          ))}
          {!job.updates.length && <p className="text-sm text-[#a1a5a6]">ยังไม่มีรายการบันทึก</p>}
        </div>
      ) : (
        <>
          <div className="rounded-xl border border-[#2c3032] p-3">
            <div className="mb-3 flex items-center justify-between">
              <button
                className={btn}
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
                className={btn}
                aria-label="เดือนถัดไป"
                onClick={() => moveMonth(1)}
              >
                ›
              </button>
            </div>
            <div className="grid grid-cols-7 gap-1 text-center text-[10px] text-[#a1a5a6]">
              {["อา", "จ", "อ", "พ", "พฤ", "ศ", "ส"].map((x) => (
                <span key={x}>{x}</span>
              ))}
            </div>
            <div className="mt-1 grid grid-cols-7 gap-1">
              {Array.from({ length: startOffset }, (_, i) => (
                <span key={`empty-${i}`} />
              ))}
              {Array.from({ length: count }, (_, i) => {
                const date = `${calendarMonth}-${String(i + 1).padStart(2, "0")}`,
                  records = entries[date] || [],
                  { done, total } = checklistProgress(records.flatMap((record) => record.checklist || []));
                return (
                  <button
                    key={date}
                    aria-pressed={careDate === date}
                    onClick={() => setCareDate(date)}
                    className={`flex min-h-10 flex-col items-center justify-center rounded-md text-xs ${careDate === date ? "bg-[#343a2a] text-[#e1e6d1]" : records.length ? "border border-[#3b4033] bg-[#191b1d]" : "text-[#deded9] hover:bg-[#222526]"}`}
                  >
                    {i + 1}
                    {records.length > 0 && (
                      <small className="text-[9px] text-[#c5cdb0]">
                        {done}/{total}
                      </small>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
          <div className="mt-3 max-h-52 overflow-auto rounded-lg border border-[#2c3032] p-3">
            <strong className="text-sm">{dateText(careDate)}</strong>
            {selectedEntries.length ? (
              selectedEntries.map((entry, i) => (
                <div key={i} className="mt-2">
                  {(() => { const { done, total } = checklistProgress(entry.checklist || []); return <p className="text-xs text-[#c5cdb0]">{done}/{total} รายการ</p>; })()}
                  {entry.note && (
                    <p className="text-xs text-[#a1a5a6]">{entry.note}</p>
                  )}
                  <ul className="mt-2 grid grid-cols-2 gap-1">
                    {(entry.checklist || []).map((item) => (
                      <li
                        key={item.label}
                        className={`text-xs ${item.done ? "text-[#d0d6c3]" : "text-[#929697]"}`}
                      >
                        {item.done ? "✓" : "·"} {item.label}
                        {item.groups?.map((group) => <ul key={group.label} className="ml-3 mt-1 text-[#a1a5a6]">
                          <li>{group.done ? "✓" : "·"} {group.label}</li>
                          {group.subtasks?.map((subtask) => <li key={subtask.label} className="ml-3">{subtask.done ? "✓" : "·"} {subtask.label}</li>)}
                        </ul>)}
                      </li>
                    ))}
                  </ul>
                </div>
              ))
            ) : (
              <p className="mt-2 text-xs text-[#a1a5a6]">ไม่มีบันทึกในวันนี้</p>
            )}
          </div>
        </>
      )}
      {selectedServices.length > 1 && <section className="mt-4 max-h-64 space-y-2 overflow-auto" aria-label="ประวัติรวมทุกหมวด">
        {[...job.updates].sort((a, b) => b.date.localeCompare(a.date)).map((entry, index) => <article key={`${entry.date}-${index}`} className="rounded-lg border border-[#2c3032] p-3 text-sm">
          <strong>{dateText(entry.date)}</strong>
          {gem && entry.gemsEarned != null && <p className="mt-1 text-xs text-[#a1a5a6]">เจม +{Number(entry.gemsEarned).toLocaleString("th-TH")}</p>}
          {(entry.oreLogs || []).length > 0 && <p className="mt-1 text-xs text-[#a1a5a6]">{entry.oreLogs.map((log) => `${ores.find(([type]) => type === log.oreType)?.[1] || log.oreType} +${log.earned}`).join(" · ")}</p>}
          {(entry.oculusLogs || []).length > 0 && <p className="mt-1 text-xs text-[#a1a5a6]">{entry.oculusLogs.map((log) => `${oculi.find(([type]) => type === log.oculusType)?.[1] || log.oculusType} +${log.earned}`).join(" · ")}</p>}
          {entry.questsCompleted != null && <p className="mt-1 text-xs text-[#a1a5a6]">เควส +{entry.questsCompleted}</p>}
          {entry.checklist?.length > 0 && <p className="mt-1 text-xs text-[#a1a5a6]">เช็กลิสต์ {checklistProgress(entry.checklist).done}/{checklistProgress(entry.checklist).total}</p>}
        </article>)}
      </section>}
      {!readOnly && <div className="mt-5 flex flex-wrap justify-end gap-2">
        <button
          className="rounded-lg border border-[#57352f] bg-[#251918] px-3 py-2 text-sm text-[#dfa197]"
          onClick={onDelete}
        >
          ลบงาน
        </button>
        <button className={btn} onClick={onEdit}>
          แก้ไขงาน
        </button>
        <button
          className="rounded-lg bg-[#a9b08d] px-3 py-2 text-sm font-semibold text-[#11130e]"
          onClick={onUpdate}
        >
          {selectedServices.length > 1 ? "บันทึกวันนี้" : gem ? "บันทึกยอดวันนี้" : oreFarm ? "บันทึกจำนวนแร่วันนี้" : oculusFarm ? "บันทึกจำนวนคูลัสวันนี้" : questFarm ? "บันทึกจำนวนเควสวันนี้" : "เช็กลิสต์วันนี้"}
        </button>
      </div>}
    </Modal>
  );
}

function Auth({ client, message, setMessage, rememberSession, close }) {
  const [busy, setBusy] = useState(false);
  const [credentials, setCredentials] = useState({ email: "", password: "" });
  const rememberControl = useRef(null);
  useEffect(() => {
    const checkbox = rememberControl.current;
    if (!checkbox) return;
    const onChange = () => { rememberSession.current = checkbox.checked; };
    checkbox.addEventListener("change", onChange);
    return () => checkbox.removeEventListener("change", onChange);
  }, [rememberSession]);
  return (
    <Modal title="เข้าสู่ระบบสำหรับเจ้าของ" close={close}>
      <p className="text-sm text-[#a1a5a6]">ผู้ชมสามารถดูงานได้โดยไม่ต้องเข้าสู่ระบบ</p>
      <form className="mt-5 grid gap-4" onSubmit={async (e) => {
        e.preventDefault();
        if (!client) return;
        rememberSession.current = new FormData(e.currentTarget).has("remember");
        setBusy(true);
        const result = await client.auth.signInWithPassword(credentials);
        setBusy(false);
        setMessage(result.error?.message || "");
        if (!result.error) close();
      }}>
        <label className="text-sm text-[#adb0b0]">อีเมล<input className={field} type="email" autoComplete="email" required value={credentials.email} onChange={(e) => setCredentials({ ...credentials, email: e.target.value })} /></label>
        <label className="text-sm text-[#adb0b0]">รหัสผ่าน<input className={field} type="password" minLength="8" autoComplete="current-password" required value={credentials.password} onChange={(e) => setCredentials({ ...credentials, password: e.target.value })} /></label>
        <sakuga-checkbox ref={rememberControl} name="remember" className="mt-1">Remember me</sakuga-checkbox>
        <button disabled={busy || !client} className="rounded-lg bg-[#a9b08d] py-3 text-sm font-semibold text-[#11130e] disabled:opacity-60">{busy ? "\u0e01\u0e33\u0e25\u0e31\u0e07\u0e40\u0e02\u0e49\u0e32\u0e2a\u0e39\u0e48\u0e23\u0e30\u0e1a\u0e1a..." : "\u0e40\u0e02\u0e49\u0e32\u0e2a\u0e39\u0e48\u0e23\u0e30\u0e1a\u0e1a"}</button>
        <p role="status" className="min-h-5 text-center text-sm text-[#deded9]">{message}</p>
      </form>
    </Modal>
  );
}
function BrandAuth() {
  return (
    <a href="#" className="flex items-center gap-3 text-lg font-bold">
      <span>
        Farmnote
        <small className="block text-[9px] font-medium tracking-[.13em] text-[#929697]">
          บันทึกงานฟาร์ม
        </small>
      </span>
    </a>
  );
}

export default App;
