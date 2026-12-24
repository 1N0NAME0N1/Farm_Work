import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import genshinIcon from "../assets/genshin-icon.jpg";
import wuwaIcon from "../assets/wuwa-icon.jpg";
import AuthModal from "./components/AuthModal.jsx";
import CustomerMessageModal from "./components/CustomerMessageModal.jsx";
import DetailModal from "./components/DetailModal.jsx";
import JobCard from "./components/JobCard.jsx";
import JobModal from "./components/JobModal.jsx";
import UpdateModal from "./components/UpdateModal.jsx";
import {
  Brand,
  btn,
  btnPrimary,
  ConfirmModal,
  Empty,
  field,
  Metric,
  NavButton,
  Status,
} from "./components/ui.jsx";
import {
  allowsSameDayRepeat,
  dateText,
  fromRow,
  games,
  money,
  serviceOptions,
  servicesOf,
  sortUpdatesChronologically,
  stripInternalEntry,
  today,
} from "./constants/farming.js";
import { hasJobReachedCompletion } from "./jobCompletion.js";
import {
  buildCustomerMessage,
  copyTextToClipboard,
  supportsCustomerMessage,
} from "./lib/customerMessage.js";
import { formatSupabaseError } from "./lib/errors.js";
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

function parseHash() {
  const hash = window.location.hash.replace(/^#/, "");
  if (hash.startsWith("job=")) {
    return { page: "dashboard", jobId: hash.slice(4) };
  }
  return {
    page: VALID_PAGES.has(hash) ? hash : "dashboard",
    jobId: null,
  };
}

function App() {
  const client = useMemo(() => createSupabaseClient(), []);
  const [user, setUser] = useState(null);
  const [jobs, setJobs] = useState([]);
  const [ready, setReady] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [loginOpen, setLoginOpen] = useState(false);
  const isOwner = user?.id === OWNER_ID;

  const [page, setPage] = useState(() => parseHash().page);
  const [deepLinkJobId, setDeepLinkJobId] = useState(() => parseHash().jobId);
  const [statusFilter, setStatusFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [serviceFilter, setServiceFilter] = useState("all");
  const [showAllDashboard, setShowAllDashboard] = useState(false);
  const [month, setMonth] = useState(() => today().slice(0, 7));
  const [gameMonth, setGameMonth] = useState(() => today().slice(0, 7));
  const [modal, setModal] = useState("");
  const [returnToDetail, setReturnToDetail] = useState(false);
  const [selected, setSelected] = useState(null);
  const [editing, setEditing] = useState(false);
  const [editingEntry, setEditingEntry] = useState(null);
  const [messageEntry, setMessageEntry] = useState(null);
  const [backdating, setBackdating] = useState(false);
  const [confirmAction, setConfirmAction] = useState(null);
  const [toast, setToast] = useState(null);
  const [busy, setBusy] = useState(false);
  const [authMessage, setAuthMessage] = useState("");
  const [calendarMonth, setCalendarMonth] = useState(() => today().slice(0, 7));
  const [careDate, setCareDate] = useState(today);
  const toastTimer = useRef(null);

  const navigate = useCallback((nextPage, resetFilter = false) => {
    setPage(nextPage);
    setDeepLinkJobId(null);
    if (resetFilter) setStatusFilter("all");
    if (window.location.hash !== `#${nextPage}`) {
      window.location.hash = nextPage;
    }
  }, []);

  useEffect(() => {
    const onHashChange = () => {
      const parsed = parseHash();
      if (parsed.jobId) {
        setDeepLinkJobId(parsed.jobId);
      } else {
        setDeepLinkJobId(null);
        setPage(parsed.page);
      }
    };
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  const notify = useCallback((message, action = null) => {
    setToast({ message, action });
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(
      () => setToast(null),
      action ? 7000 : 3200,
    );
  }, []);

  const loadJobs = useCallback(async () => {
    if (!client) return;
    setLoadError("");
    const { data, error } = await client
      .from("farm_jobs")
      .select(
        "id, game, title, status, service, services, duration_days, target_gems, target_quests, ore_types, ore_targets, oculus_types, oculus_targets, shrine_types, shrine_targets, material_types, material_targets, monster_types, monster_targets, completed_at, job_date, updated_at, farm_job_private(client, customer_conditions, agreed_amount), farm_job_updates(job_id, sequence, report_date, entry)",
      )
      .order("job_date", { ascending: false });
    if (error) {
      const message = formatSupabaseError(error, "โหลดข้อมูลงานไม่สำเร็จ");
      setLoadError(message);
      notify(`โหลดข้อมูลงานไม่สำเร็จ: ${message}`);
      return;
    }
    const loadedJobs = (data || []).map(fromRow);
    setJobs(loadedJobs);
    return loadedJobs;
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

  const todayDate = today();
  const wasReportedToday = (job) =>
    job.updates.some((entry) => entry.date === todayDate);

  const openDetail = useCallback(
    (job) => {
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
    },
    [todayDate],
  );

  // เปิดหน้ารายละเอียดอัตโนมัติเมื่อเปิดลิงก์ #job=<id>
  useEffect(() => {
    if (!ready || !deepLinkJobId) return;
    const match = jobs.find((item) => item.id === deepLinkJobId);
    if (match) {
      openDetail(match);
      setDeepLinkJobId(null);
    } else if (!loadError) {
      notify("ไม่พบงานที่ระบุในลิงก์");
      setDeepLinkJobId(null);
    }
  }, [ready, deepLinkJobId, jobs, loadError, openDetail, notify]);

  const closeDetail = () => {
    setModal("");
    if (window.location.hash.startsWith("#job=")) {
      window.location.hash = page;
    }
  };

  const copyJobLink = async (job) => {
    const shareUrl = `${window.location.origin}${window.location.pathname}#job=${job.id}`;
    try {
      await copyTextToClipboard(shareUrl);
      notify("คัดลอกลิงก์สำหรับส่งลูกค้าแล้ว");
    } catch {
      window.location.hash = `job=${job.id}`;
      notify("อัปเดตลิงก์ในแถบที่อยู่แล้ว สามารถคัดลอกจาก URL ได้เลย");
    }
  };

  const openMessage = (job, entry = null) => {
    if (!isOwner || !supportsCustomerMessage(job)) return;
    setReturnToDetail(modal === "detail");
    setSelected(job);
    setMessageEntry(entry);
    setModal("message");
  };

  const copyCustomerMessage = async (job, entry = null) => {
    if (!supportsCustomerMessage(job)) return false;
    const text = buildCustomerMessage(job, { entry });
    try {
      await copyTextToClipboard(text);
      notify("คัดลอกข้อความส่งลูกค้าแล้ว");
      return true;
    } catch {
      openMessage(job, entry);
      return false;
    }
  };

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
      shrine_types: job.shrineTypes,
      shrine_targets: job.shrineTargets,
      material_types: job.materialTypes,
      material_targets: job.materialTargets,
      monster_types: job.monsterTypes,
      monster_targets: job.monsterTargets,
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

  const requestDeleteDailyUpdate = (job, entry) => {
    if (!isOwner || entry._sequence == null) return;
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
    const willReopen = job.status === "completed" && nextJob.status === "active";

    setConfirmAction({
      title: "ลบรายงานรายวัน",
      message: willReopen
        ? `ลบรายงานวันที่ ${dateText(entry.date)} ใช่ไหม? การลบรายการนี้จะเปลี่ยนสถานะงานกลับเป็น “กำลังทำ” และหักออกจากรายได้เดือนนี้ชั่วคราว`
        : `ลบรายงานวันที่ ${dateText(entry.date)} ใช่ไหม?`,
      confirmLabel: "ลบรายงาน",
      onConfirm: async () => {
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
          setConfirmAction(null);
          notify(
            willReopen
              ? "ลบรายงานแล้ว และปรับสถานะงานกลับเป็นกำลังทำ"
              : "ลบรายงานรายวันแล้ว",
          );
        } catch (error) {
          notify(`ลบรายงานไม่สำเร็จ: ${formatSupabaseError(error)}`);
        } finally {
          setBusy(false);
        }
      },
    });
  };

  const requestDeleteJob = (job) => {
    if (!isOwner || !job) return;
    setConfirmAction({
      title: "ลบงานทั้งหมด",
      message: `ยืนยันลบงาน “${job.title}” และประวัติการรายงานทั้งหมดใช่ไหม? การลบนี้ไม่สามารถกู้คืนได้`,
      confirmLabel: "ลบงานนี้",
      onConfirm: async () => {
        setBusy(true);
        try {
          const { error } = await client
            .from("farm_jobs")
            .delete()
            .eq("id", job.id);
          if (error) throw error;
          setJobs((items) => items.filter((item) => item.id !== job.id));
          setConfirmAction(null);
          setModal("");
          if (window.location.hash.startsWith("#job=")) {
            window.location.hash = page;
          }
          notify("ลบงานแล้ว");
        } catch (error) {
          notify(`ลบงานไม่สำเร็จ: ${formatSupabaseError(error)}`);
        } finally {
          setBusy(false);
        }
      },
    });
  };

  const openJob = (job = null) => {
    if (!isOwner) return;
    setReturnToDetail(modal === "detail");
    setSelected(job);
    setEditing(Boolean(job));
    setModal("job");
  };

  const openUpdate = (job) => {
    if (!isOwner) return;
    if (job.status === "completed") {
      notify("งานนี้ปิดแล้ว ไม่สามารถบันทึกรายวันเพิ่มได้");
      return;
    }
    if (wasReportedToday(job) && !allowsSameDayRepeat(job)) {
      notify("งานดูแลไอดีบันทึกรายงานของวันนี้ไปแล้ว");
      return;
    }
    setReturnToDetail(modal === "detail");
    setSelected(job);
    setEditingEntry(null);
    setBackdating(false);
    setModal("update");
  };

  const openBackdate = (job) => {
    if (!isOwner || job.status === "completed") return;
    setReturnToDetail(modal === "detail");
    setSelected(job);
    setEditingEntry(null);
    setBackdating(true);
    setModal("update");
  };

  const openEditEntry = (job, entry) => {
    if (!isOwner || entry._sequence == null) return;
    setReturnToDetail(modal === "detail");
    setSelected(job);
    setEditingEntry(entry);
    setBackdating(false);
    setModal("update");
  };

  const closeSubModal = (nextSelected = null) => {
    setEditingEntry(null);
    setMessageEntry(null);
    setBackdating(false);
    if (nextSelected) setSelected(nextSelected);
    if (returnToDetail) {
      setReturnToDetail(false);
      setModal("detail");
    } else {
      setModal("");
    }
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
  const activeJobs = sorted.filter((job) => job.status === "active");

  const filteredDashboardJobs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return sorted.filter((job) => {
      if (serviceFilter !== "all") {
        const list = servicesOf(job);
        if (serviceFilter === "quest") {
          if (!list.some((s) => s === "world_quest" || s === "story_quest")) {
            return false;
          }
        } else if (!list.includes(serviceFilter)) {
          return false;
        }
      }
      if (!q) return true;
      const haystack = [
        job.title,
        games[job.game],
        isOwner ? job.client : "",
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [sorted, searchQuery, serviceFilter, isOwner]);

  const dashboardTableRows =
    searchQuery.trim() || serviceFilter !== "all" || showAllDashboard
      ? filteredDashboardJobs
      : filteredDashboardJobs.slice(0, 10);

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
      <aside className="fixed inset-x-0 bottom-0 z-20 flex h-[68px] items-center justify-around border-t border-[#2a2d30] bg-[#0e0f10] px-1 md:sticky md:top-0 md:h-screen md:w-60 md:shrink-0 md:self-start md:flex-col md:items-stretch md:justify-start md:overflow-y-auto md:border-r md:border-t-0 md:px-5 md:py-7">
        <Brand onNavigate={() => navigate("dashboard", true)} />
        <p className="hidden px-3 pb-2 pt-8 text-xs font-semibold tracking-[.1em] text-[#a1a5a6] md:block">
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
          <span className="truncate md:ml-1">ภาพรวม</span>
        </NavButton>
        <NavButton
          active={page === "today"}
          label="งานที่ต้องทำวันนี้"
          onClick={() => navigate("today")}
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 20 20"
            className="h-4 w-4 shrink-0 md:hidden"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
          >
            <circle cx="10" cy="10" r="7" />
            <path d="M10 6.5V10l2.5 1.5" strokeLinecap="round" />
          </svg>
          <span className="hidden md:ml-1 md:inline">งานที่ต้องทำวันนี้</span>
          <span className="truncate md:hidden">วันนี้</span>
          <span className="hidden md:ml-auto md:block tabular-nums">
            {todayJobs.length}
          </span>
        </NavButton>
        <NavButton
          active={page === "reported-today"}
          label="งานที่ทำแล้ววันนี้"
          onClick={() => navigate("reported-today")}
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 20 20"
            className="h-4 w-4 shrink-0 md:hidden"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
          >
            <circle cx="10" cy="10" r="7" />
            <path d="m7 10.2 2 2 4-4.2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <span className="hidden md:ml-1 md:inline">งานที่ทำแล้ววันนี้</span>
          <span className="truncate md:hidden">ทำแล้ว</span>
          <span className="hidden md:ml-auto md:block tabular-nums">
            {reportedTodayJobs.length}
          </span>
        </NavButton>
        <p className="hidden px-3 pb-2 pt-8 text-xs font-semibold tracking-[.1em] text-[#a1a5a6] md:block">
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
              className="h-4 w-4 rounded object-cover md:h-5 md:w-5 md:rounded-md"
              src={key === "genshin" ? genshinIcon : wuwaIcon}
              alt=""
            />
            <span className="hidden md:ml-1 md:inline">{name}</span>
            <span className="truncate md:hidden">
              {key === "genshin" ? "Genshin" : "WuWa"}
            </span>
            <span className="hidden md:ml-auto md:block tabular-nums">
              {jobs.filter((job) => job.game === key).length}
            </span>
          </NavButton>
        ))}
        <div className="mt-auto hidden pt-8 md:block">
          <div className="border-t border-[#2a2d30] pt-4 text-xs text-[#a1a5a6]">
            {client
              ? isOwner
                ? "สถานะ: เจ้าของระบบ"
                : "สถานะ: โหมดผู้ชม"
              : "ไม่ได้เชื่อมต่อฐานข้อมูล"}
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
            งานของฉัน <span className="px-2 text-[#a1a5a6]">/</span>{" "}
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
            <span className="hidden max-w-44 truncate lg:block">
              {isOwner ? user.email : "โหมดผู้ชม"}
            </span>
            {isOwner ? (
              <button
                className={`${btn} min-h-11 px-3 py-2 md:hidden`}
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
                className={`${btn} min-h-11 px-3 py-2 md:hidden`}
                onClick={() => setLoginOpen(true)}
              >
                เข้าสู่ระบบ
              </button>
            )}
          </div>
        </header>

        {!client && (
          <div
            role="alert"
            className="mt-4 rounded-xl border border-[#57352f] bg-[#251918] px-4 py-3 text-sm text-[#dfa197]"
          >
            ไม่พบการตั้งค่าการเชื่อมต่อฐานข้อมูล (`config.js`) จึงไม่สามารถโหลดข้อมูลงานได้
          </div>
        )}

        {loadError && (
          <div
            role="alert"
            className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#57352f] bg-[#251918] px-4 py-3 text-sm text-[#dfa197]"
          >
            <span>โหลดข้อมูลงานไม่สำเร็จ: {loadError}</span>
            <button type="button" onClick={loadJobs} className={btn}>
              ลองโหลดใหม่
            </button>
          </div>
        )}

        {page === "today" || page === "reported-today" ? (
          <section className="mx-auto max-w-7xl py-6 md:py-10">
            <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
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
                  ·{" "}
                  {page === "today"
                    ? todayJobs.length
                    : reportedTodayJobs.length}{" "}
                  งาน
                </p>
              </div>
              {isOwner && (
                <button className={btnPrimary} onClick={() => openJob()}>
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
                      onCopyMessage={
                        isOwner ? () => copyCustomerMessage(job) : undefined
                      }
                      onEdit={isOwner ? () => openJob(job) : undefined}
                      onUpdate={isOwner ? () => openUpdate(job) : undefined}
                    />
                  ),
                )}
              </div>
            ) : (
              <div className="rounded-xl border border-[#2a2d30] px-5 py-12 text-center">
                <h2 className="font-semibold text-[#e9e9e4]">
                  {page === "today"
                    ? "วันนี้ไม่มีงานที่รอบันทึก"
                    : "ยังไม่มีการบันทึกงานวันนี้"}
                </h2>
                <p className="mt-2 text-sm text-[#a1a5a6]">
                  {page === "today"
                    ? "งานที่ยังไม่ได้บันทึกในวันนี้จะแสดงที่นี่"
                    : "งานที่บันทึกแล้วในวันนี้จะแสดงที่นี่"}
                </p>
                {page === "today" && reportedTodayJobs.length > 0 && (
                  <button
                    type="button"
                    className={`${btn} mt-4`}
                    onClick={() => navigate("reported-today")}
                  >
                    ดูงานที่ทำแล้ววันนี้ ({reportedTodayJobs.length})
                  </button>
                )}
              </div>
            )}
          </section>
        ) : page === "dashboard" ? (
          <section className="mx-auto max-w-7xl py-6 md:py-10">
            <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
              <div>
                <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">
                  ภาพรวมงาน
                </h1>
                <p className="mt-1 text-sm text-[#a1a5a6]">
                  {isOwner
                    ? "บันทึกความคืบหน้าประจำวันและติดตามรายได้ที่ปิดงานแล้ว"
                    : "ติดตามความคืบหน้างานฟาร์มแบบเรียลไทม์"}
                </p>
              </div>
              {isOwner && (
                <button className={btnPrimary} onClick={() => openJob()}>
                  เพิ่มงาน
                </button>
              )}
            </div>

            {!isOwner && (
              <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#2a2d30] bg-[#141618] px-4 py-3 text-xs text-[#a1a5a6]">
                <span>
                  กำลังแสดงผลใน<strong className="text-[#deded9]">โหมดผู้ชม</strong>{" "}
                  — ดูความคืบหน้ารายวันและปฏิทินงานได้ทันที (ข้อมูลลูกค้าและค่าจ้างถูกซ่อนไว้)
                </span>
                <button
                  type="button"
                  onClick={() => setLoginOpen(true)}
                  className="text-xs font-medium text-[#d0d6c3] underline underline-offset-4 hover:text-[#e9e9e4]"
                >
                  เข้าสู่ระบบเจ้าของ
                </button>
              </div>
            )}

            {/* แถบสรุปสถานะและรายได้ */}
            <div className="grid grid-cols-2 items-stretch gap-3 border-t border-[#2a2d30] md:grid-cols-3 md:gap-4">
              {isOwner && (
                <div className="col-span-2 flex min-w-0 flex-col gap-2 pt-3 md:col-span-1">
                  <select
                    aria-label="เลือกเดือนสรุปรายได้"
                    value={activeMonth}
                    onChange={(event) => setMonth(event.target.value)}
                    className="min-h-11 rounded-lg border border-[#34383a] bg-[#1b1e20] px-3 py-2 text-xs text-[#e9e9e4]"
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
                title={isOwner ? "งานรอทำวันนี้" : "กำลังดำเนินการ"}
                value={isOwner ? todayJobs.length : activeJobs.length}
                change={
                  isOwner
                    ? `ทำแล้ว ${reportedTodayJobs.length}`
                    : `ทำวันนี้ ${reportedTodayJobs.length}`
                }
                detail={
                  isOwner
                    ? `กำลังทำทั้งหมด ${activeJobs.length} งาน`
                    : "งานที่เปิดรับและกำลังอัปเดต"
                }
              />
              <Metric
                title="งานทั้งหมด"
                value={jobs.length}
                change={`ปิดแล้ว ${jobs.filter((j) => j.status === "completed").length}`}
                detail="รวม Genshin Impact และ Wuthering Waves"
              />
            </div>

            {/* พระเอกของ Daily Contact Sheet: งานที่ต้องทำวันนี้ (หรือกำลังทำสำหรับผู้ชม) */}
            <section className="mt-8">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-semibold text-[#e9e9e4]">
                    {isOwner ? "งานที่ต้องทำวันนี้" : "งานที่กำลังดำเนินการ"}
                  </h2>
                  <p className="mt-0.5 text-xs text-[#a1a5a6]">
                    {isOwner
                      ? "งานที่กำลังทำและยังไม่ได้บันทึกรายงานของวันนี้"
                      : "กดดูรายละเอียดเพื่อเช็กประวัติรายวันหรือปฏิทิน"}
                  </p>
                </div>
                <button
                  type="button"
                  className="text-xs font-medium text-[#d0d6c3] hover:underline"
                  onClick={() => navigate(isOwner ? "today" : "genshin", true)}
                >
                  {isOwner
                    ? `ดูคิววันนี้ทั้งหมด (${todayJobs.length})`
                    : "ดูแยกตามเกม"}
                </button>
              </div>

              {(isOwner ? todayJobs : activeJobs).length ? (
                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                  {(isOwner ? todayJobs : activeJobs).slice(0, 6).map((job) => (
                    <JobCard
                      key={job.id}
                      job={job}
                      readOnly={!isOwner}
                      reportedToday={wasReportedToday(job)}
                      onDetail={() => openDetail(job)}
                      onCopyMessage={
                        isOwner ? () => copyCustomerMessage(job) : undefined
                      }
                      onEdit={isOwner ? () => openJob(job) : undefined}
                      onUpdate={isOwner ? () => openUpdate(job) : undefined}
                    />
                  ))}
                </div>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#2a2d30] bg-[#141618] px-4 py-4 text-sm">
                  <span className="text-[#d0d6c3]">
                    {isOwner
                      ? reportedTodayJobs.length
                        ? `วันนี้บันทึกครบทั้ง ${reportedTodayJobs.length} งานแล้ว`
                        : "ยังไม่มีงานที่กำลังทำ"
                      : "ยังไม่มีงานที่กำลังดำเนินการ"}
                  </span>
                  {isOwner && reportedTodayJobs.length > 0 && (
                    <button
                      type="button"
                      className={btn}
                      onClick={() => navigate("reported-today")}
                    >
                      ดูงานที่ทำแล้ววันนี้
                    </button>
                  )}
                </div>
              )}
            </section>

            {/* รายการงานทั้งหมดพร้อมค้นหา กรอง และปุ่มบันทึกเร็ว */}
            <section className="mt-10 overflow-hidden border-y border-[#2a2d30]">
              <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[#2a2d30] px-1 py-4">
                <div>
                  <h2 className="font-semibold text-[#e9e9e4]">
                    รายการงานล่าสุด ({filteredDashboardJobs.length})
                  </h2>
                  <p className="mt-1 text-xs text-[#a1a5a6]">
                    เรียงตามวันที่เริ่มงานล่าสุด · กดที่ชื่องานเพื่อดูประวัติหรือคัดลอกลิงก์
                  </p>
                </div>
                <div className="flex w-full flex-wrap gap-2 sm:w-auto">
                  <input
                    type="search"
                    aria-label="ค้นหางาน"
                    value={searchQuery}
                    onChange={(event) => setSearchQuery(event.target.value)}
                    placeholder={
                      isOwner ? "ค้นหาชื่องาน / ลูกค้า…" : "ค้นหาชื่องาน…"
                    }
                    className="min-h-11 flex-1 rounded-lg border border-[#34383a] bg-[#141618] px-3 py-2 text-xs text-[#e9e9e4] outline-none focus:border-[#a9b08d] sm:w-52"
                  />
                  <select
                    aria-label="กรองตามหมวดงาน"
                    value={serviceFilter}
                    onChange={(event) => setServiceFilter(event.target.value)}
                    className="min-h-11 rounded-lg border border-[#34383a] bg-[#141618] px-3 py-2 text-xs text-[#e9e9e4] outline-none focus:border-[#a9b08d]"
                  >
                    <option value="all">ทุกหมวดงาน</option>
                    <option value="gem_farm">ฟาร์มเจม</option>
                    <option value="ore_farm">ฟาร์มแร่</option>
                    <option value="oculus_farm">ฟาร์มคูลัส</option>
                    <option value="shrine_upgrade">อัปจุดบูชา</option>
                    <option value="quest">เควส</option>
                    <option value="account_care">ดูแลไอดี</option>
                  </select>
                </div>
              </div>

              {dashboardTableRows.length ? (
                <>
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
                            "จัดการ",
                          ]
                            .filter(
                              (_, index) =>
                                isOwner || (index !== 2 && index !== 6),
                            )
                            .map((header) => (
                              <th
                                key={header}
                                className={`px-2 py-3 font-medium sm:px-3 lg:px-4 ${
                                  header === "เกม" ||
                                  header === "ลูกค้า" ||
                                  header === "วันที่เริ่ม" ||
                                  header === "รายงานล่าสุด"
                                    ? "hidden lg:table-cell"
                                    : ""
                                } ${
                                  header === "รายได้" || header === "จัดการ"
                                    ? "text-right"
                                    : ""
                                }`}
                              >
                                {header}
                              </th>
                            ))}
                        </tr>
                      </thead>
                      <tbody>
                        {dashboardTableRows.map((job) => {
                          const reported = wasReportedToday(job);
                          const canQuickUpdate =
                            isOwner &&
                            job.status === "active" &&
                            (!reported || allowsSameDayRepeat(job));
                          return (
                            <tr
                              key={job.id}
                              className="border-t border-[#2a2d30] transition-colors hover:bg-white/[.025]"
                            >
                              <td className="px-2 py-3 sm:px-3 lg:px-4">
                                <button
                                  type="button"
                                  className="text-left font-medium text-[#e9e9e4] hover:text-[#cad2b2]"
                                  onClick={() => openDetail(job)}
                                >
                                  {job.title}
                                </button>
                                <span className="mt-1 block text-xs text-[#a1a5a6] lg:hidden">
                                  {games[job.game]}
                                  {isOwner ? ` · ${job.client || "-"}` : ""} · เริ่ม{" "}
                                  {dateText(job.date)}
                                </span>
                                <span className="block text-xs text-[#a1a5a6] lg:hidden">
                                  รายงานล่าสุด{" "}
                                  {job.updates.at(-1)?.date
                                    ? dateText(job.updates.at(-1).date)
                                    : "ยังไม่มี"}
                                </span>
                              </td>
                              <td className="hidden px-4 py-3 text-[#a1a5a6] lg:table-cell">
                                {games[job.game]}
                              </td>
                              {isOwner && (
                                <td className="hidden px-4 py-3 text-[#a1a5a6] lg:table-cell">
                                  {job.client || "-"}
                                </td>
                              )}
                              <td className="hidden px-4 py-3 text-[#a1a5a6] tabular-nums lg:table-cell">
                                {dateText(job.date)}
                              </td>
                              <td className="px-2 py-3 sm:px-3 lg:px-4">
                                <Status status={job.status} />
                              </td>
                              <td className="hidden px-4 py-3 text-[#a1a5a6] tabular-nums lg:table-cell">
                                {job.updates.at(-1)?.date
                                  ? dateText(job.updates.at(-1).date)
                                  : "ยังไม่มี"}
                              </td>
                              {isOwner && (
                                <td className="px-2 py-3 text-right tabular-nums sm:px-3 lg:px-4">
                                  {money(
                                    job.status === "completed"
                                      ? job.agreedAmount
                                      : 0,
                                  )}
                                </td>
                              )}
                              <td className="px-2 py-3 text-right sm:px-3 lg:px-4">
                                <div className="inline-flex items-center gap-1.5">
                                  {canQuickUpdate && (
                                    <button
                                      type="button"
                                      onClick={() => openUpdate(job)}
                                      className="min-h-9 rounded-md bg-[#a9b08d] px-2.5 py-1.5 text-xs font-semibold text-[#11130e] transition hover:bg-[#bcc59f]"
                                    >
                                      {reported ? "บันทึกเพิ่ม" : "บันทึก"}
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => openDetail(job)}
                                    className="min-h-9 rounded-md border border-[#34383a] bg-[#1b1e20] px-2.5 py-1.5 text-xs text-[#deded9] hover:border-[#585b47] hover:bg-[#222526]"
                                  >
                                    ดู
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                  {!searchQuery.trim() &&
                    serviceFilter === "all" &&
                    filteredDashboardJobs.length > 10 && (
                      <div className="border-t border-[#2a2d30] py-3 text-center">
                        <button
                          type="button"
                          onClick={() =>
                            setShowAllDashboard((prev) => !prev)
                          }
                          className="text-xs font-medium text-[#d0d6c3] hover:underline"
                        >
                          {showAllDashboard
                            ? "แสดงเฉพาะ 10 งานล่าสุด"
                            : `แสดงทั้งหมด (${filteredDashboardJobs.length} งาน)`}
                        </button>
                      </div>
                    )}
                </>
              ) : sorted.length ? (
                <div className="px-5 py-10 text-center text-sm text-[#a1a5a6]">
                  ไม่พบงานที่ตรงกับคำค้นหาหรือหมวดที่เลือก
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
            <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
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
                <button className={btnPrimary} onClick={() => openJob()}>
                  เพิ่มงาน
                </button>
              )}
            </div>

            <label className="mb-5 block max-w-xs text-xs text-[#a1a5a6]">
              เลือกเดือน
              <select
                className={`${field} mt-2 min-h-11`}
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

            <div className="mb-5 flex flex-wrap gap-2">
              {[
                ["all", "ทั้งหมด"],
                ["active", "กำลังทำ"],
                ["completed", "เสร็จแล้ว"],
              ].map(([key, label]) => (
                <button
                  key={key}
                  onClick={() => setStatusFilter(key)}
                  className={`min-h-11 rounded-lg border px-3.5 py-2 text-sm transition ${
                    statusFilter === key
                      ? "border-[#80896b] bg-[#212523] text-[#d0d6c3]"
                      : "border-[#2c3032] text-[#a1a5a6] hover:bg-[#181a1c]"
                  }`}
                >
                  {label}{" "}
                  <span className="ml-1 text-xs tabular-nums">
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
                    onCopyMessage={
                      isOwner ? () => copyCustomerMessage(job) : undefined
                    }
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

        <footer className="border-t border-[#2a2d30] py-5 text-xs text-[#a1a5a6]">
          Farmnote · บันทึกงานส่วนตัว
        </footer>
      </main>

      {isOwner && modal === "job" && (
        <JobModal
          job={selected}
          editing={editing}
          close={() => closeSubModal()}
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
              closeSubModal(job);
              notify(
                autoCompleted
                  ? "ครบเงื่อนไขแล้ว ปิดงานเรียบร้อย"
                  : old
                    ? "อัปเดตงานแล้ว"
                    : "เพิ่มงานแล้ว",
              );
            } catch (error) {
              notify(`บันทึกไม่สำเร็จ: ${formatSupabaseError(error)}`);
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
          close={() => closeSubModal()}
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

            let refreshedNext = next;
            setBusy(true);
            try {
              if (isEdit) {
                await editDailyUpdate(next, entry);
                setJobs((items) =>
                  items.map((item) => (item.id === next.id ? next : item)),
                );
                closeSubModal(next);
              } else {
                await addDailyUpdate(next, entry);
                const loaded = await loadJobs();
                refreshedNext =
                  loaded?.find((item) => item.id === next.id) || next;
                closeSubModal(refreshedNext);
              }
              notify(
                refreshedNext.status === "completed" &&
                  old.status === "active"
                  ? "ครบเงื่อนไขแล้ว ปิดงานเรียบร้อย"
                  : isEdit
                    ? "แก้ไขรายงานรายวันแล้ว"
                    : "บันทึกความคืบหน้าแล้ว",
                supportsCustomerMessage(refreshedNext)
                  ? {
                      label: "คัดลอกข้อความ",
                      onClick: () =>
                        copyCustomerMessage(
                          refreshedNext,
                          isEdit ? entry : null,
                        ),
                    }
                  : null,
              );
            } catch (error) {
              notify(`บันทึกไม่สำเร็จ: ${formatSupabaseError(error)}`);
            } finally {
              setBusy(false);
            }
          }}
        />
      )}

      {isOwner && modal === "message" && selected && (
        <CustomerMessageModal
          job={jobs.find((job) => job.id === selected.id) || selected}
          initialEntry={messageEntry}
          close={() => closeSubModal()}
          notify={notify}
        />
      )}

      {modal === "detail" && selected && (
        <DetailModal
          job={jobs.find((job) => job.id === selected.id) || selected}
          readOnly={!isOwner}
          busy={busy}
          reportedToday={wasReportedToday(
            jobs.find((job) => job.id === selected.id) || selected,
          )}
          close={closeDetail}
          onCopyLink={copyJobLink}
          onOpenMessage={openMessage}
          onCopyMessage={copyCustomerMessage}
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
            requestDeleteDailyUpdate(
              jobs.find((job) => job.id === selected.id) || selected,
              entry,
            )
          }
          onDelete={() =>
            requestDeleteJob(
              jobs.find((item) => item.id === selected.id) || selected,
            )
          }
          calendarMonth={calendarMonth}
          setCalendarMonth={setCalendarMonth}
          careDate={careDate}
          setCareDate={setCareDate}
        />
      )}

      {confirmAction && (
        <ConfirmModal
          title={confirmAction.title}
          message={confirmAction.message}
          confirmLabel={confirmAction.confirmLabel}
          busy={busy}
          onConfirm={confirmAction.onConfirm}
          onCancel={() => !busy && setConfirmAction(null)}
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
          className="fixed bottom-20 left-1/2 z-50 flex max-w-[calc(100vw-2rem)] -translate-x-1/2 items-center gap-3 rounded-lg border border-[#34383a] bg-[#deded9] px-4 py-2.5 text-sm text-[#0e0f10] md:bottom-6"
        >
          <span>{toast.message}</span>
          {toast.action && (
            <button
              type="button"
              onClick={() => {
                const action = toast.action;
                setToast(null);
                if (toastTimer.current) {
                  window.clearTimeout(toastTimer.current);
                }
                action.onClick();
              }}
              className="shrink-0 rounded-md bg-[#11130e] px-2.5 py-1 text-xs font-semibold text-[#d0d6c3] hover:bg-[#222526]"
            >
              {toast.action.label}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export default App;
