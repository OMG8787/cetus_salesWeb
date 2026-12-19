import { waitUntil } from "@vercel/functions";
import { csConverse } from "../../src/cs.js";
import { humanPause } from "../../src/human.js";
import { BIND_RE, kbCommand, kbSubmitFile, UNBIND_RE } from "../../src/kbtrain.js";
import { checkOrigin, corsHeaders, enforceRequestLimit, errorResponse, loadWidget, MAX_TEXT, VISITOR_ID, visitorUserId, WidgetError } from "../../src/web.js";

/**
 * 網站客服視窗送出一則訊息：POST /api/widget/chat { visitorId, text }
 * 📎 知識投稿也走這裡：POST /api/widget/chat { visitorId, fileBase64, fileName }
 *   （Vercel 免費版最多 12 支 API，所以不另開端點）只有在這個視窗傳過「綁定 綁定碼」的同事能投（沒綁定回提示）；Vercel 請求上限約 4.5MB，檔案限 3MB。
 */
export const MAX_KB_FILE_BYTES = 3 * 1024 * 1024;

/** 📎 知識投稿：回 { reply: 文字 } */
async function kbFile(body: Record<string, unknown>, cors: Record<string, string>): Promise<Response> {
  const visitorId = typeof body.visitorId === "string" ? body.visitorId : "";
  const data = typeof body.fileBase64 === "string" ? body.fileBase64.replace(/^data:[^,]*,/, "") : "";
  const name = typeof body.fileName === "string" ? body.fileName.trim().slice(0, 120) : "";
  if (!VISITOR_ID.test(visitorId)) throw new WidgetError("訪客編號不正確", 400);
  if (!data || !name) throw new WidgetError("沒有收到檔案", 400);
  if (Math.floor((data.length * 3) / 4) > MAX_KB_FILE_BYTES) throw new WidgetError("檔案太大了（網站視窗上限 3MB，大檔請到網站「知識投稿」頁上傳）", 413);
  const reply = await kbSubmitFile(visitorUserId(visitorId), { data, name }, "cs");
  return Response.json({ reply }, { headers: cors });
}
export async function OPTIONS(request: Request): Promise<Response> {
  try {
    return new Response(null, { status: 204, headers: corsHeaders(checkOrigin(request, await loadWidget())) });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request): Promise<Response> {
  const receivedAt = Date.now();
  let cors: Record<string, string> = {};
  try {
    const widget = await loadWidget();
    cors = corsHeaders(checkOrigin(request, widget));
    const ip = enforceRequestLimit(request, widget);

    const body = (await request.json().catch(() => null)) as { visitorId?: unknown; text?: unknown; human?: unknown; kbVisitorId?: unknown; fileBase64?: unknown } | null;
    if (body && body.fileBase64 !== undefined) return await kbFile(body, cors);
    const human = body?.human === true; // 客人按了回覆下方的「轉真人」按鈕
    const visitorId = typeof body?.visitorId === "string" ? body.visitorId : "";
    const text = typeof body?.text === "string" ? body.text.trim() : "";
    if (!VISITOR_ID.test(visitorId)) throw new WidgetError("訪客編號不正確", 400);
    if (!text && !human) throw new WidgetError("請輸入訊息", 400);
    if (text.length > MAX_TEXT) throw new WidgetError(`訊息太長了（上限 ${MAX_TEXT} 字）`, 400);

    // 同事在網站視窗綁定知識投稿 / 投稿文字（不是這些指令就照一般客服對話）
    if (text && !human) {
      // 綁定過的同事：視窗重新整理會換訪客編號，知識投稿沿用綁定時的編號（瀏覽器記著）
      const kbVisitor = typeof body?.kbVisitorId === "string" && VISITOR_ID.test(body.kbVisitorId) && !BIND_RE.test(text) ? body.kbVisitorId : visitorId;
      const kb = await kbCommand(visitorUserId(kbVisitor), text, "cs", "網站視窗");
      if (kb !== null) {
        const bound = BIND_RE.test(text) && kb.startsWith("✅") ? "bound" : UNBIND_RE.test(text) ? "unbound" : null;
        return Response.json({ reply: { id: 0, text: kb, choices: [], images: [], handoffButton: false, quickActions: false, seeMore: false }, paused: false, askContact: false, gate: null, kb: bound }, { headers: cors });
      }
    }
    const result = await csConverse(visitorUserId(visitorId), text, { channel: "web", displayName: async () => "網站訪客", human, defer: waitUntil, ip });
    // 像真人一樣不要秒回
    if (!result.silent) await humanPause(receivedAt, result.info.replyDelay);
    return Response.json(
      {
        reply: result.silent || !result.reply ? null : { id: 0, text: result.reply, choices: result.choices, images: result.images, handoffButton: result.handoffButton, quickActions: result.quickActions, seeMore: result.seeMore === true },
        paused: result.paused,
        askContact: result.askContact,
        gate: result.gate ?? null,
      },
      { headers: cors },
    );
  } catch (error) {
    return errorResponse(error, cors);
  }
}
