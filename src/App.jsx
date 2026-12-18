import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import genshinIcon from "../assets/genshin-icon.jpg";
import wuwaIcon from "../assets/wuwa-icon.jpg";
import AuthModal from "./components/AuthModal.jsx";
import DetailModal from "./components/DetailModal.jsx";
import JobCard from "./components/JobCard.jsx";
import JobModal from "./components/JobModal.jsx";
import UpdateModal from "./components/UpdateModal.jsx";
import {
  Brand,
  btn,
  Empty,
  field,
  Metric,
  NavButton,
  Status,
} from "./components/ui.jsx";
import {
  dateText,
  fromRow,
  games,
  money,
  servicesOf,
  sortUpdatesChronologically,
  stripInternalEntry,
  today,
} from "./constants/farming.js";
import { hasJobReachedCompletion } from "./jobCompletion.js";
import {
  createSupabaseClient,
  OWNER_ID,
  setRememberPreference,
} from "./lib/supabase.js";

const VALID_PAGES = new Set([
  "dashboard",
  "today",
  "reported-today",
  "genshin",
  "wuwa",
]);

function readPageFromHash() {
  const hash = window.location.hash.replace(/^#/, "");
  return VALID_PAGES.has(hash) ? hash : "dashboard";
}

function App() {
  const client = useMemo(() => createSupabaseClient(), []);
  const [user, setUser] = useState(null);
  const [jobs, setJobs] = useState([]);
  const [ready, setReady] = useState(false);
  const [loginOpen, setLoginOpen] = useState(false);
  const isOwner = user?.id === OWNER_ID;

  const [page, setPage] = useState(readPageFromHash);
  const [statusFilter, setStatusFilter] = useState("all");
  const [month, setMonth] = useState(() => today().slice(0, 7));
  const [gameMonth, setGameMonth] = useState(() => today().slice(0, 7));
  const [modal, setModal] = useState("");
  const [selected, setSelected] = useState(null);
  const [editing, setEditing] = useState(false);
  const [editingEntry, setEditingEntry] = useState(null);
  const [backdating, setBackdating] = useState(false);
  const [toast, setToast] = useState("");
  const [busy, setBusy] = useState(false);
  const [authMessage, setAuthMessage] = useState("");
  const [calendarMonth, setCalendarMonth] = useState(() => today().slice(0, 7));
  const [careDate, setCareDate] = useState(today);
  const toastTimer = useRef(null);

  const navigate = useCallback((nextPage, resetFilter = false) => {
    setPage(nextPage);
    if (resetFilter) setStatusFilter("all");
    if (window.location.hash !== `#${nextPage}`) {
      window.location.hash = nextPage;
    }
  }, []);

  useEffect(() => {
    const onHashChange = () => setPage(readPageFromHash());
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  const notify = useCallback((message) => {
    setToast(message);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(""), 2800);
  }, []);

  const loadJobs = useCallback(async () => {
    if (!client) return;
    const { data, error } = await client
      .from("farm_jobs")
      .select(
        "id, game, title, status, service, services, duration_days, target_gems, target_quests, ore_types, ore_targets, oculus_types, oculus_targets, completed_at, job_date, updated_at, farm_job_private(client, customer_conditions, agreed_amount), farm_job_updates(job_id, sequence, report_date, entry)",
      )
      .order("job_date", { ascending: false });
    if (error) {
      notify(`โหลดข้อมูลงานไม่สำเร็จ: ${error.message}`);
      return;
    }
    setJobs((data || []).map(fromRow));
  }, [client, notify]);

  useEffect(() => {
    if (!client) {
      setReady(true);
      return;
    }
    let active = true;
    let initialDone = false;
    let lastUserId;

    const {
      data: { subscription },
    } = client.auth.onAuthStateChange((event, session) => {
      if (!active) return;
      const nextUser = session?.user || null;
      const nextUserId = nextUser?.id ?? null;
      setUser(nextUser);

      // โหลดข้อมูลครั้งแรกครั้งเดียว และโหลดใหม่เฉพาะเมื่อสถานะผู้ใช้เปลี่ยน
      if (!initialDone || nextUserId !== lastUserId) {
        initialDone = true;
        lastUserId = nextUserId;
        queueMicrotask(() => {
          if (!active) return;
          loadJobs().finally(() => {
            if (active) setReady(true);
          });
        });
      } else if (event === "INITIAL_SESSION") {
        setReady(true);
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [client, loadJobs]);

  const handleSignOut = async () => {
    setRememberPreference(false);
    await client.auth.signOut();
  };

  const saveJob = async (job, isNew) => {
    const { error } = await client.from("farm_jobs").upsert({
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

    const { error: privateError } = await client
      .from("farm_job_private")
      .upsert(
        {
          job_id: job.id,
          client: job.client,
          customer_conditions: job.customerConditions,
          agreed_amount: job.agreedAmount,
        },
        { onConflict: "job_id" },
      );

    if (privateError) {
      if (isNew) {
        await client.from("farm_jobs").delete().eq("id", job.id);
      }
      throw privateError;
    }
  };

  const addDailyUpdate = async (job, entry) => {
    const { error } = await client.rpc("record_farm_job_update", {
      p_job_id: job.id,
      p_entry: stripInternalEntry(entry),
      p_status: job.status,
      p_completed_at: job.completedAt,
    });
    if (error) throw error;
  };

  const editDailyUpdate = async (job, entry) => {
    const { error: updateError } = await client
      .from("farm_job_updates")
      .update({
        report_date: entry.date,
        entry: stripInternalEntry(entry),
      })
      .eq("job_id", job.id)
      .eq("sequence", entry._sequence);
    if (updateError) throw updateError;

    const { error: jobError } = await client
      .from("farm_jobs")
      .update({
        status: job.status,
        completed_at: job.completedAt,
        updated_at: new Date().toISOString(),
      })
      .eq("id", job.id);
    if (jobError) throw jobError;
  };

  const deleteDailyUpdate = async (job, entry) => {
    if (
      !isOwner ||
      entry._sequence == null ||
      !window.confirm(`ลบรายงานวันที่ ${dateText(entry.date)} ใช่ไหม?`)
    ) {
      return;
    }

    const nextUpdates = sortUpdatesChronologically(
      job.updates.filter((item) => item._sequence !== entry._sequence),
    );
    const nextJob = {
      ...job,
      updates: nextUpdates,
      updatedAt: new Date().toISOString(),
    };
    const reached = hasJobReachedCompletion(nextJob);
    if (reached) {
      nextJob.status = "completed";
      nextJob.completedAt = job.completedAt || new Date().toISOString();
    } else if (job.status === "completed") {
      nextJob.status = "active";
      nextJob.completedAt = null;
    }

    setBusy(true);
    try {
      const { error: deleteError } = await client
        .from("farm_job_updates")
        .delete()
        .eq("job_id", job.id)
        .eq("sequence", entry._sequence);
      if (deleteError) throw deleteError;

      const { error: jobError } = await client
        .from("farm_jobs")
        .update({
          status: nextJob.status,
          completed_at: nextJob.completedAt,
          updated_at: nextJob.updatedAt,
        })
        .eq("id", job.id);
      if (jobError) throw jobError;

      setJobs((items) =>
        items.map((item) => (item.id === nextJob.id ? nextJob : item)),
      );
      setSelected(nextJob);
      notify("ลบรายงานรายวันแล้ว");
    } catch (error) {
      notify(`ลบรายงานไม่สำเร็จ: ${error.message}`);
    } finally {
      setBusy(false);
    }
  };

  const todayDate = today();
  const wasReportedToday = (job) =>
    job.updates.some((entry) => entry.date === todayDate);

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
      const initialMonth = dates.at(-1)?.slice(0, 7) || todayDate.slice(0, 7);
      setCalendarMonth(initialMonth);
      setCareDate(dates.at(-1) || todayDate);
    }
    setModal("detail");
  };

  const openUpdate = (job) => {
    if (!isOwner) return;
    if (job.status === "completed") {
      notify("งานนี้ปิดแล้ว ไม่สามารถบันทึกรายวันเพิ่มได้");
      return;
    }
    if (wasReportedToday(job)) {
      notify("งานนี้บันทึกรายงานของวันนี้ไปแล้ว");
      return;
    }
    setSelected(job);
    setEditingEntry(null);
    setBackdating(false);
    setModal("update");
  };

  const openBackdate = (job) => {
    if (!isOwner || job.status === "completed") return;
    setSelected(job);
    setEditingEntry(null);
    setBackdating(true);
    setModal("update");
  };

  const openEditEntry = (job, entry) => {
    if (!isOwner || entry._sequence == null) return;
    setSelected(job);
    setEditingEntry(entry);
    setBackdating(false);
    setModal("update");
  };

  const months = useMemo(
    () =>
      [
        ...new Set([
          todayDate.slice(0, 7),
          ...jobs
            .filter((job) => job.status === "completed")
            .map((job) => job.date?.slice(0, 7))
            .filter((key) => /^\d{4}-\d{2}$/.test(key)),
        ]),
      ]
        .sort()
        .reverse(),
    [jobs, todayDate],
  );

  // นับรายได้รายเดือนตามเดือนของวันที่เริ่มงาน (job_date) ของงานที่ปิดแล้ว
  const activeMonth = months.includes(month) ? month : months[0];
  const completedJobsInMonth = jobs.filter(
    (job) => job.status === "completed" && job.date?.slice(0, 7) === activeMonth,
  );
  const monthIncome = completedJobsInMonth.reduce(
    (sum, job) => sum + job.agreedAmount,
    0,
  );

  // เรียงงานตามวันที่เริ่มงานล่าสุดก่อน
  const sorted = useMemo(
    () =>
      [...jobs].sort(
        (a, b) =>
          (b.date || "").localeCompare(a.date || "") ||
          (b.updatedAt || "").localeCompare(a.updatedAt || ""),
      ),
    [jobs],
  );

  const todayJobs = sorted.filter(
    (job) => job.status === "active" && !wasReportedToday(job),
  );
  const reportedTodayJobs = sorted.filter(wasReportedToday);

  const gameJobs = sorted.filter((job) => job.game === page);
  const gameMonths = [
    ...new Set([
      todayDate.slice(0, 7),
      ...gameJobs
        .map((job) => job.date?.slice(0, 7))
        .filter((key) => /^\d{4}-\d{2}$/.test(key)),
    ]),
  ]
    .sort()
    .reverse();
  const selectedGameMonth = gameMonths.includes(gameMonth)
    ? gameMonth
    : gameMonths[0];

  // แสดงงานที่เริ่มในเดือนที่เลือก รวมกับงานที่ยังไม่เสร็จซึ่งเริ่มจากเดือนก่อนหน้า
  const gameMonthJobs = gameJobs.filter((job) => {
    const jobMonthKey = job.date?.slice(0, 7);
    if (jobMonthKey === selectedGameMonth) return true;
    return (
      job.status === "active" &&
      Boolean(jobMonthKey) &&
      jobMonthKey < selectedGameMonth
    );
  });
  const completedGameMonthJobs = gameMonthJobs.filter(
    (job) => job.status === "completed",
  );
  const visibleJobs =
    statusFilter === "all"
      ? gameMonthJobs
      : gameMonthJobs.filter((job) => job.status === statusFilter);

  if (!ready) {
    return (
      <div className="grid min-h-screen place-items-center text-sm text-[#a1a5a6]">
        กำลังเชื่อมต่อ…
      </div>
    );
  }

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
        <Brand onNavigate={() => navigate("dashboard", true)} />
        <p className="hidden px-3 pb-2 pt-8 text-[10px] font-semibold uppercase tracking-[.16em] text-[#929697] md:block">
          เมนูหลัก
        </p>
        <NavButton
          active={page === "dashboard"}
          label="ภาพรวม"
          onClick={() => navigate("dashboard", true)}
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 20 20"
            className="h-4 w-4 shrink-0"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
          >
            <rect x="3" y="3" width="5" height="5" rx="1" />
            <rect x="12" y="3" width="5" height="5" rx="1" />
            <rect x="3" y="12" width="5" height="5" rx="1" />
            <rect x="12" y="12" width="5" height="5" rx="1" />
          </svg>
          <span className="max-sm:hidden md:ml-1">ภาพรวม</span>
        </NavButton>
        <NavButton
          active={page === "today"}
          label="งานที่ต้องทำวันนี้"
          onClick={() => navigate("today")}
        >
          <span className="hidden md:ml-1 md:inline">งานที่ต้องทำวันนี้</span>
          <span className="md:hidden">วันนี้</span>
          <span className="hidden md:ml-auto md:block">{todayJobs.length}</span>
        </NavButton>
        <NavButton
          active={page === "reported-today"}
          label="งานที่ทำแล้ววันนี้"
          onClick={() => navigate("reported-today")}
        >
          <span className="hidden md:ml-1 md:inline">งานที่ทำแล้ววันนี้</span>
          <span className="md:hidden">ทำแล้ว</span>
          <span className="hidden md:ml-auto md:block">
            {reportedTodayJobs.length}
          </span>
        </NavButton>
        <p className="hidden px-3 pb-2 pt-8 text-[10px] font-semibold uppercase tracking-[.16em] text-[#929697] md:block">
          เกมของฉัน
        </p>
        {Object.entries(games).map(([key, name]) => (
          <NavButton
            key={key}
            active={page === key}
            label={name}
            onClick={() => navigate(key, true)}
          >
            <img
              className="h-6 w-6 rounded-md object-cover md:h-5 md:w-5"
              src={key === "genshin" ? genshinIcon : wuwaIcon}
              alt=""
            />
            <span className="hidden md:ml-1 md:inline">{name}</span>
            <span className="hidden md:ml-auto md:block">
              {jobs.filter((job) => job.game === key).length}
            </span>
          </NavButton>
        ))}
        <div className="mt-auto hidden pt-8 md:block">
          <div className="rounded-lg border border-[#2c3032] px-3 py-2 text-xs text-[#a1a5a6]">
            บันทึกบน Supabase
          </div>
          {isOwner ? (
            <button className={`${btn} mt-3 w-full`} onClick={handleSignOut}>
              ออกจากระบบ
            </button>
          ) : (
            <button
              className={`${btn} mt-3 w-full`}
              onClick={() => setLoginOpen(true)}
            >
              เข้าสู่ระบบสำหรับเจ้าของ
            </button>
          )}
        </div>
      </aside>

      <main className="mx-auto min-h-screen w-full min-w-0 max-w-[1500px] px-4 pb-24 md:ml-0 md:flex-1 md:px-10 md:pb-8 xl:px-14">
        <header className="flex h-14 items-center justify-between border-b border-[#2a2d30] md:h-[70px]">
          <div className="text-xs text-[#a1a5a6]">
            งานของฉัน <span className="px-2 text-[#686d70]">/</span>{" "}
            <strong className="font-medium text-[#deded9]">
              {page === "dashboard"
                ? "ภาพรวม"
                : page === "today"
                  ? "งานที่ต้องทำวันนี้"
                  : page === "reported-today"
                    ? "งานที่ทำแล้ววันนี้"
                    : games[page]}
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
            {isOwner ? (
              <button
                className={`${btn} px-2 py-1 md:hidden`}
                onClick={handleSignOut}
                aria-label="ออกจากระบบ"
              >
                <svg
                  aria-hidden="true"
                  viewBox="0 0 20 20"
                  className="h-4 w-4"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.6"
                >
                  <path d="M8 4H4.8A1.8 1.8 0 0 0 3 5.8v8.4A1.8 1.8 0 0 0 4.8 16H8" />
                  <path d="M10 13l3-3-3-3M6 10h7" />
                </svg>
              </button>
            ) : (
              <button
                className={`${btn} px-2 py-1 md:hidden`}
                onClick={() => setLoginOpen(true)}
              >
                เข้าสู่ระบบ
              </button>
            )}
          </div>
        </header>

        {page === "today" || page === "reported-today" ? (
          <section className="mx-auto max-w-7xl py-6 md:py-10">
            <div className="mb-6 flex items-end justify-between gap-3">
              <div>
                <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">
                  {page === "today"
                    ? "งานที่ต้องทำวันนี้"
                    : "งานที่ทำแล้ววันนี้"}
                </h1>
                <p className="mt-1 text-sm text-[#a1a5a6]">
                  {new Intl.DateTimeFormat("th-TH", {
                    day: "numeric",
                    month: "long",
                    year: "numeric",
                  }).format(new Date(`${todayDate}T00:00:00`))}{" "}
                  · {page === "today" ? todayJobs.length : reportedTodayJobs.length}{" "}
                  งาน
                </p>
              </div>
              {isOwner && (
                <button
                  className="rounded-lg bg-[#a9b08d] px-4 py-2.5 text-sm font-semibold text-[#11130e] transition hover:bg-[#bcc59f]"
                  onClick={() => openJob()}
                >
                  เพิ่มงาน
                </button>
              )}
            </div>

            {(page === "today" ? todayJobs : reportedTodayJobs).length ? (
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {(page === "today" ? todayJobs : reportedTodayJobs).map(
                  (job) => (
                    <JobCard
                      key={job.id}
                      job={job}
                      readOnly={!isOwner}
                      reportedToday={wasReportedToday(job)}
                      onDetail={() => openDetail(job)}
                      onEdit={isOwner ? () => openJob(job) : undefined}
                      onUpdate={
                        isOwner && page === "today"
                          ? () => openUpdate(job)
                          : undefined
                      }
                    />
                  ),
                )}
              </div>
            ) : (
              <div className="rounded-xl border border-[#2a2d30] px-5 py-12 text-center">
                <h2 className="font-medium">
                  {page === "today"
                    ? "วันนี้ไม่มีงานที่รอบันทึก"
                    : "ยังไม่มีการบันทึกงานวันนี้"}
                </h2>
                <p className="mt-2 text-sm text-[#a1a5a6]">
                  {page === "today"
                    ? "งานที่ยังไม่ได้บันทึกจะแสดงที่นี่"
                    : "งานที่บันทึกแล้วในวันนี้จะแสดงที่นี่"}
                </p>
              </div>
            )}
          </section>
        ) : page === "dashboard" ? (
          <section className="mx-auto max-w-7xl py-6 md:py-10">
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
                  className="rounded-lg bg-[#a9b08d] px-4 py-2.5 text-sm font-semibold text-[#11130e] transition hover:bg-[#bcc59f]"
                  onClick={() => openJob()}
                >
                  เพิ่มงาน
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 items-stretch gap-3 md:grid-cols-3 md:gap-4">
              {isOwner && (
                <div className="col-span-2 flex min-w-0 flex-col gap-2 md:col-span-1">
                  <select
                    aria-label="เลือกเดือน"
                    value={activeMonth}
                    onChange={(event) => setMonth(event.target.value)}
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
                  <Metric
                    title="รายได้เดือนที่เลือก"
                    value={money(monthIncome)}
                    change={`${completedJobsInMonth.length} งาน`}
                    detail="นับเฉพาะงานที่ปิดแล้ว (ตามเดือนเริ่มงาน)"
                    className="flex-1"
                  />
                </div>
              )}
              <Metric
                title="กำลังทำ"
                value={jobs.filter((job) => job.status === "active").length}
                detail="งานที่ยังไม่ปิด"
              />
              <Metric
                title="งานทั้งหมด"
                value={jobs.length}
                detail={`รอทำวันนี้ ${todayJobs.length} งาน`}
              />
            </div>

            <section className="mt-8 overflow-hidden border-y border-[#2a2d30]">
              <div className="flex items-center justify-between border-b border-[#2a2d30] px-1 py-4">
                <div>
                  <h2 className="font-semibold">งานล่าสุด</h2>
                  <p className="mt-1 text-xs text-[#a1a5a6]">
                    เรียงตามวันที่เริ่มงานล่าสุด · รายได้นับเมื่อปิดงานแล้วเท่านั้น
                  </p>
                </div>
                <button
                  className="text-sm text-[#cad2b2] hover:underline"
                  onClick={() => navigate("genshin", true)}
                >
                  ดูเกม
                </button>
              </div>
              {sorted.length ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs sm:text-sm">
                    <thead className="text-xs text-[#a1a5a6]">
                      <tr>
                        {[
                          "ชื่องาน",
                          "เกม",
                          "ลูกค้า",
                          "วันที่เริ่ม",
                          "สถานะ",
                          "รายงานล่าสุด",
                          "รายได้",
                        ]
                          .filter(
                            (_, index) =>
                              isOwner || (index !== 2 && index !== 6),
                          )
                          .map((header) => (
                            <th
                              key={header}
                              className={`px-2 py-3 font-medium sm:px-3 lg:px-5 ${
                                header === "เกม" ||
                                header === "ลูกค้า" ||
                                header === "วันที่เริ่ม" ||
                                header === "รายงานล่าสุด"
                                  ? "hidden lg:table-cell"
                                  : ""
                              } ${header === "รายได้" ? "text-right" : ""}`}
                            >
                              {header}
                            </th>
                          ))}
                      </tr>
                    </thead>
                    <tbody>
                      {sorted.slice(0, 8).map((job) => (
                        <tr
                          key={job.id}
                          className="border-t border-[#2a2d30] transition-colors hover:bg-white/[.025]"
                        >
                          <td className="px-2 py-3 sm:px-3 lg:px-5">
                            <button
                              className="text-left font-medium hover:text-[#cad2b2]"
                              onClick={() => openDetail(job)}
                            >
                              {job.title}
                            </button>
                            <span className="mt-1 block text-[10px] text-[#a1a5a6] lg:hidden">
                              {games[job.game]}
                              {isOwner ? ` / ${job.client || "-"}` : ""} · เริ่ม{" "}
                              {dateText(job.date)}
                            </span>
                            <span className="block text-[10px] text-[#848889] lg:hidden">
                              รายงานล่าสุด{" "}
                              {job.updates.at(-1)?.date
                                ? dateText(job.updates.at(-1).date)
                                : "ยังไม่มี"}
                            </span>
                          </td>
                          <td className="hidden px-5 py-3 text-[#a1a5a6] lg:table-cell">
                            {games[job.game]}
                          </td>
                          {isOwner && (
                            <td className="hidden px-5 py-3 text-[#a1a5a6] lg:table-cell">
                              {job.client || "-"}
                            </td>
                          )}
                          <td className="hidden px-5 py-3 text-[#a1a5a6] tabular-nums lg:table-cell">
                            {dateText(job.date)}
                          </td>
                          <td className="px-2 py-3 sm:px-3 lg:px-5">
                            <Status status={job.status} />
                          </td>
                          <td className="hidden px-5 py-3 text-[#a1a5a6] lg:table-cell">
                            {job.updates.at(-1)?.date
                              ? dateText(job.updates.at(-1).date)
                              : "ยังไม่มี"}
                          </td>
                          {isOwner && (
                            <td className="px-2 py-3 text-right tabular-nums sm:px-3 lg:px-5">
                              {money(
                                job.status === "completed"
                                  ? job.agreedAmount
                                  : 0,
                              )}
                            </td>
                          )}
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
          <section className="mx-auto max-w-7xl py-6 md:py-10">
            <div className="mb-6 flex items-end justify-between gap-3">
              <div>
                <h1 className="text-2xl font-semibold md:text-3xl">
                  {games[page]}
                </h1>
                <p className="mt-1 text-sm text-[#a1a5a6]">
                  {new Intl.DateTimeFormat("th-TH", {
                    month: "long",
                    year: "numeric",
                  }).format(new Date(`${selectedGameMonth}-01T00:00:00`))}{" "}
                  · เสร็จแล้ว {completedGameMonthJobs.length} / แสดง{" "}
                  {gameMonthJobs.length} งาน (รวมงานค้างที่ยังไม่เสร็จ)
                </p>
              </div>
              {isOwner && (
                <button
                  className="rounded-lg bg-[#a9b08d] px-4 py-2.5 text-sm font-semibold text-[#11130e] transition hover:bg-[#bcc59f]"
                  onClick={() => openJob()}
                >
                  เพิ่มงาน
                </button>
              )}
            </div>

            <label className="mb-5 block max-w-xs text-xs text-[#a1a5a6]">
              เลือกเดือน
              <select
                className={`${field} mt-2`}
                value={selectedGameMonth}
                onChange={(event) => setGameMonth(event.target.value)}
              >
                {gameMonths.map((key) => (
                  <option key={key} value={key}>
                    {new Intl.DateTimeFormat("th-TH", {
                      month: "long",
                      year: "numeric",
                    }).format(new Date(`${key}-01T00:00:00`))}
                  </option>
                ))}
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
                  className={`rounded-lg border px-3 py-2 text-sm transition ${
                    statusFilter === key
                      ? "border-[#80896b] bg-[#212523] text-[#d0d6c3]"
                      : "border-[#2c3032] text-[#a1a5a6] hover:bg-[#181a1c]"
                  }`}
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
                    reportedToday={wasReportedToday(job)}
                    carriedOver={
                      job.status === "active" &&
                      Boolean(job.date) &&
                      job.date.slice(0, 7) < selectedGameMonth
                    }
                    onDetail={() => openDetail(job)}
                    onEdit={isOwner ? () => openJob(job) : undefined}
                    onUpdate={isOwner ? () => openUpdate(job) : undefined}
                  />
                ))}
              </div>
            ) : (
              <Empty
                title="ยังไม่มีงานในหมวดนี้"
                action={isOwner ? () => openJob() : undefined}
              />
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
          busy={busy}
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

            const autoCompleted =
              job.status === "active" && hasJobReachedCompletion(job);
            if (autoCompleted) {
              job.status = "completed";
              job.completedAt = new Date().toISOString();
            }

            try {
              await saveJob(job, !old);
              setJobs((items) =>
                old
                  ? items.map((item) => (item.id === job.id ? job : item))
                  : [job, ...items],
              );
              setModal("");
              notify(
                autoCompleted
                  ? "ครบเงื่อนไขแล้ว ปิดงานเรียบร้อย"
                  : old
                    ? "อัปเดตงานแล้ว"
                    : "เพิ่มงานแล้ว",
              );
            } catch (error) {
              notify(`บันทึกไม่สำเร็จ: ${error.message}`);
            } finally {
              setBusy(false);
            }
          }}
        />
      )}

      {isOwner && modal === "update" && selected && (
        <UpdateModal
          job={selected}
          editingEntry={editingEntry}
          backdate={backdating}
          close={() => {
            setEditingEntry(null);
            setBackdating(false);
            setModal("");
          }}
          busy={busy}
          save={async (entry) => {
            const old =
              jobs.find((item) => item.id === selected.id) || selected;
            const isEdit = editingEntry != null;
            const nextUpdates = sortUpdatesChronologically(
              isEdit
                ? old.updates.map((item) =>
                    item._sequence === editingEntry._sequence ? entry : item,
                  )
                : [...old.updates, entry],
            );
            const next = {
              ...old,
              updates: nextUpdates,
              updatedAt: new Date().toISOString(),
            };

            const reached = hasJobReachedCompletion(next);
            if (reached && next.status === "active") {
              next.status = "completed";
              next.completedAt = next.completedAt || new Date().toISOString();
            } else if (isEdit && !reached && old.status === "completed") {
              next.status = "active";
              next.completedAt = null;
            }

            setBusy(true);
            try {
              if (isEdit) {
                await editDailyUpdate(next, entry);
                setJobs((items) =>
                  items.map((item) => (item.id === next.id ? next : item)),
                );
                setSelected(next);
              } else {
                await addDailyUpdate(next, entry);
                await loadJobs();
              }
              setEditingEntry(null);
              setBackdating(false);
              setModal("");
              notify(
                next.status === "completed" && old.status === "active"
                  ? "ครบเงื่อนไขแล้ว ปิดงานเรียบร้อย"
                  : isEdit
                    ? "แก้ไขรายงานรายวันแล้ว"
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
          readOnly={!isOwner}
          reportedToday={wasReportedToday(
            jobs.find((job) => job.id === selected.id) || selected,
          )}
          close={() => setModal("")}
          onEdit={() =>
            openJob(jobs.find((job) => job.id === selected.id) || selected)
          }
          onUpdate={() =>
            openUpdate(jobs.find((job) => job.id === selected.id) || selected)
          }
          onBackdate={() =>
            openBackdate(jobs.find((job) => job.id === selected.id) || selected)
          }
          onEditEntry={(entry) =>
            openEditEntry(
              jobs.find((job) => job.id === selected.id) || selected,
              entry,
            )
          }
          onDeleteEntry={(entry) =>
            deleteDailyUpdate(
              jobs.find((job) => job.id === selected.id) || selected,
              entry,
            )
          }
          onDelete={async () => {
            if (!isOwner) return;
            const job = jobs.find((item) => item.id === selected.id);
            if (
              !job ||
              !window.confirm(`ลบงาน “${job.title}” และประวัติทั้งหมดใช่ไหม?`)
            ) {
              return;
            }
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

      {!isOwner && loginOpen && (
        <AuthModal
          client={client}
          message={authMessage}
          setMessage={setAuthMessage}
          close={() => setLoginOpen(false)}
        />
      )}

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

export default App;
