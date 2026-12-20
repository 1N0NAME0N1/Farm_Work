export function formatSupabaseError(error, fallback = "เกิดข้อผิดพลาด กรุณาลองใหม่อีกครั้ง") {
  const raw = typeof error === "string" ? error : error?.message || "";
  if (!raw) return fallback;

  const lower = raw.toLowerCase();
  if (lower.includes("invalid login credentials")) {
    return "อีเมลหรือรหัสผ่านไม่ถูกต้อง";
  }
  if (lower.includes("email not confirmed")) {
    return "บัญชีนี้ยังไม่ได้ยืนยันอีเมล";
  }
  if (lower.includes("too many requests") || lower.includes("rate limit")) {
    return "ส่งคำขอบ่อยเกินไป กรุณารอสักครู่แล้วลองใหม่";
  }
  if (lower.includes("failed to fetch") || lower.includes("networkerror") || lower.includes("fetch")) {
    return "เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ กรุณาตรวจสอบอินเทอร์เน็ตแล้วลองใหม่";
  }
  if (lower.includes("agreed job payment cannot be changed")) {
    return "ไม่สามารถแก้ไขค่าจ้างหลังจากสร้างงานแล้ว";
  }
  if (lower.includes("row-level security") || lower.includes("permission denied")) {
    return "ไม่มีสิทธิ์ดำเนินการ กรุณาเข้าสู่ระบบบัญชีเจ้าของอีกครั้ง";
  }
  if (lower.includes("jwt") || lower.includes("token") || lower.includes("session")) {
    return "เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่";
  }
  return raw;
}
