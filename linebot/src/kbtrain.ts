import { gas, GasError, type KbAs, type KbSubmitResult } from "./gas.js";

/**
 * 知識投稿（訓練機器人）：同事在 LINE 或網站客服視窗把資料丟進機器人的知識庫。
 *   ・先到網站「系統 → 知識投稿」產生綁定碼，在這裡傳「綁定 綁定碼」綁到自己的網站帳號
 *   ・綁好之後傳 PDF / Word / 文字檔，或「投稿 + 內容」，就會切段放進知識庫（記投稿人）
 *   ・「解除綁定」「投稿說明」
 * 實際能不能投由管理系統決定（帳號有沒有「可投稿」）；2026-12-21 起投稿一律要系統管理員核准才生效。
 *   ・文字投稿可以指定給誰用：「投稿 對外 內容…」「投稿 內部 內容…」「投稿 內外 內容…」；沒寫用後台的預設對象
 */

export const BIND_RE = /^綁定\s*([A-Za-z0-9]{4})[\s-]?([A-Za-z0-9]{4})$/;
export const UNBIND_RE = /^(解除綁定|取消綁定)$/;
export const KB_HELP_RE = /^(投稿說明|怎麼投稿|訓練機器人)$/;
export const KB_TEXT_RE = /^投稿[：:\s]\s*([\s\S]+)$/;
const KB_TEXT_MIN = 20;
/** 「投稿 對外／內部／內外 內容…」：開頭指定給誰用 */
const KB_AUD_RE = /^(對外|內部|內外)[：:\s]\s*([\s\S]+)$/;
const KB_AUD: Record<string, string[]> = { 對外: ["cs"], 內部: ["staff"], 內外: ["cs", "staff"] };

const HOW = "到網站「系統 → 知識投稿」按「產生綁定碼」，再傳「綁定 綁定碼」給我。";

const errText = (error: unknown): string => `⚠️ ${error instanceof GasError || error instanceof Error ? error.message : String(error)}`;

export function kbResultText(r: KbSubmitResult): string {
  const aud = r.audience.map((a) => (a === "cs" ? "對外客服" : "員工助理")).join("、");
  return `✅ 已投稿「${r.title}」：切成 ${r.chunks} 段（${r.chars.toLocaleString()} 字），給${aud}使用。${r.status === "pending" ? "\n要等系統管理員核准後才會生效。" : "\n已經生效，機器人現在就會參考。"}`;
}

/**
 * 文字指令：綁定 / 解除綁定 / 投稿說明 / 投稿 + 內容。不是這些指令回 null（照一般對話處理）。
 * label = 綁定時記下的名稱（LINE 顯示名稱等）。
 */
export async function kbCommand(uid: string, text: string, as: KbAs, label = ""): Promise<string | null> {
  const t = text.trim();
  const bind = BIND_RE.exec(t);
  try {
    if (bind) {
      const r = await gas.kbBind(uid, bind[1] + bind[2], label, as);
      return `✅ 已綁定到「${r.name}」的網站帳號。\n之後直接傳 PDF、Word、文字檔給我就會投稿進機器人的知識庫；也可以傳「投稿 內容…」投稿一段文字。\n不用了請傳「解除綁定」。`;
    }
    if (UNBIND_RE.test(t)) {
      const r = await gas.kbUnbind(uid, as);
      return r.unbound ? "已解除綁定，這裡不能再投稿了。" : "這裡本來就沒有綁定。";
    }
    if (KB_HELP_RE.test(t)) {
      const s = await gas.kbStatus(uid, as);
      return s.bound
        ? `📚 你已經綁定到「${s.name}」的帳號。\n・傳 PDF、Word、文字檔 → 自動投稿\n・傳「投稿 內容…」→ 投稿一段文字\n・指定給誰用：「投稿 內部 內容…」只給員工助理、「投稿 對外 內容…」給對外客服、「投稿 內外 內容…」兩邊都給\n・傳「解除綁定」→ 停止\n投稿要等系統管理員核准後才會生效。`
        : `📚 想把資料丟給機器人學習：${HOW}`;
    }
    const m = KB_TEXT_RE.exec(t);
    if (m) {
      let body = m[1].trim();
      const aud = KB_AUD_RE.exec(body);
      const audience = aud ? KB_AUD[aud[1]] : undefined;
      if (aud) body = aud[2].trim();
      if (body.length < KB_TEXT_MIN) return `投稿內容太少了（至少 ${KB_TEXT_MIN} 個字）。`;
      const firstLine = body.split("\n")[0].trim();
      return kbResultText(await gas.kbSubmit(uid, { text: body, title: firstLine.length <= 40 ? firstLine : "", ...(audience ? { audience } : {}) }, as));
    }
  } catch (error) {
    return errText(error);
  }
  return null;
}

/** 檔案投稿（LINE 檔案訊息、網站視窗 📎）。沒綁定時 quietIfUnbound = true 回 null（對外客服帳號不打擾一般客人）。 */
export async function kbSubmitFile(uid: string, file: { data: string; name: string; mime?: string }, as: KbAs, quietIfUnbound = false): Promise<string | null> {
  try {
    if (quietIfUnbound && !(await gas.kbStatus(uid, as)).bound) return null;
    return kbResultText(await gas.kbSubmit(uid, { fileBase64: file.data, fileName: file.name, mimeType: file.mime || "" }, as));
  } catch (error) {
    const msg = errText(error);
    return /還沒有綁定/.test(msg) ? `📚 想把檔案投稿給機器人學習：${HOW}` : msg;
  }
}
