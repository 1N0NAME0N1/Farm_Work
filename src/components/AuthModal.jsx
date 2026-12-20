import { useState } from "react";
import { formatSupabaseError } from "../lib/errors.js";
import { getRememberPreference, setRememberPreference } from "../lib/supabase.js";
import { btnPrimary, field, Modal } from "./ui.jsx";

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
          if (!client) {
            setMessage("ยังไม่ได้ตั้งค่าการเชื่อมต่อฐานข้อมูล");
            return;
          }
          setRememberPreference(remember);
          setMessage("");
          setBusy(true);
          const result = await client.auth.signInWithPassword(credentials);
          setBusy(false);
          if (result.error) {
            setMessage(formatSupabaseError(result.error, "เข้าสู่ระบบไม่สำเร็จ"));
            return;
          }
          setMessage("");
          close();
        }}
      >
        <label className="text-sm text-[#adb0b0]">
          อีเมล
          <input
            className={field}
            type="email"
            autoComplete="email"
            required
            aria-invalid={Boolean(message) || undefined}
            aria-describedby={message ? "auth-error" : undefined}
            value={credentials.email}
            onChange={(event) => {
              setMessage("");
              setCredentials({ ...credentials, email: event.target.value });
            }}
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
            aria-invalid={Boolean(message) || undefined}
            aria-describedby={message ? "auth-error" : undefined}
            value={credentials.password}
            onChange={(event) => {
              setMessage("");
              setCredentials({ ...credentials, password: event.target.value });
            }}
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
        {message && (
          <p
            id="auth-error"
            role="alert"
            className="rounded-lg border border-[#57352f] bg-[#251918] px-3 py-2 text-xs text-[#dfa197]"
          >
            {message}
          </p>
        )}
        <button
          disabled={busy || !client}
          className={`${btnPrimary} w-full py-3`}
        >
          {busy ? "กำลังเข้าสู่ระบบ..." : "เข้าสู่ระบบ"}
        </button>
      </form>
    </Modal>
  );
}
