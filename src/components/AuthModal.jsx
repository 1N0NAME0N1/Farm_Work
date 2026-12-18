import { useState } from "react";
import { getRememberPreference, setRememberPreference } from "../lib/supabase.js";
import { field, Modal } from "./ui.jsx";

export default function AuthModal({ client, message, setMessage, close }) {
  const [busy, setBusy] = useState(false);
  const [credentials, setCredentials] = useState({ email: "", password: "" });
  const [remember, setRemember] = useState(() => getRememberPreference());

  return (
    <Modal title="เข้าสู่ระบบสำหรับเจ้าของ" close={close}>
      <p className="text-sm text-[#a1a5a6]">
        ผู้ชมและลูกค้าสามารถดูความคืบหน้างานได้โดยไม่ต้องเข้าสู่ระบบ
      </p>
      <form
        className="mt-5 grid gap-4"
        onSubmit={async (event) => {
          event.preventDefault();
          if (!client) return;
          setRememberPreference(remember);
          setBusy(true);
          const result = await client.auth.signInWithPassword(credentials);
          setBusy(false);
          setMessage(result.error?.message || "");
          if (!result.error) close();
        }}
      >
        <label className="text-sm text-[#adb0b0]">
          อีเมล
          <input
            className={field}
            type="email"
            autoComplete="email"
            required
            value={credentials.email}
            onChange={(event) =>
              setCredentials({ ...credentials, email: event.target.value })
            }
          />
        </label>
        <label className="text-sm text-[#adb0b0]">
          รหัสผ่าน
          <input
            className={field}
            type="password"
            minLength="8"
            autoComplete="current-password"
            required
            value={credentials.password}
            onChange={(event) =>
              setCredentials({ ...credentials, password: event.target.value })
            }
          />
        </label>
        <label className="mt-1 flex cursor-pointer items-center gap-2.5 text-sm text-[#deded9]">
          <input
            type="checkbox"
            checked={remember}
            onChange={(event) => setRemember(event.target.checked)}
          />
          <span>จำการเข้าสู่ระบบ</span>
        </label>
        <button
          disabled={busy || !client}
          className="rounded-lg bg-[#a9b08d] py-3 text-sm font-semibold text-[#11130e] transition hover:bg-[#bcc59f] disabled:opacity-60"
        >
          {busy ? "กำลังเข้าสู่ระบบ..." : "เข้าสู่ระบบ"}
        </button>
        <p role="status" className="min-h-5 text-center text-sm text-[#deded9]">
          {message}
        </p>
      </form>
    </Modal>
  );
}
