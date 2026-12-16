import { kbSubmitFile } from "../../src/kbtrain.js";
import { checkOrigin, corsHeaders, enforceRequestLimit, errorResponse, loadWidget, VISITOR_ID, visitorUserId, WidgetError } from "../../src/web.js";

/**
 * 網站客服視窗的 📎 知識投稿：POST /api/widget/kb { visitorId, fileBase64, fileName }
 * 只有在這個視窗傳過「綁定 綁定碼」的同事能投（沒綁定回提示）；Vercel 請求上限約 4.5MB，檔案限 3MB。
 */
export const MAX_KB_FILE_BYTES = 3 * 1024 * 1024;

export async function OPTIONS(request: Request): Promise<Response> {
  try {
    return new Response(null, { status: 204, headers: corsHeaders(checkOrigin(request, await loadWidget())) });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request): Promise<Response> {
  let cors: Record<string, string> = {};
  try {
    const widget = await loadWidget();
    cors = corsHeaders(checkOrigin(request, widget));
    enforceRequestLimit(request, widget);
    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    const visitorId = typeof body?.visitorId === "string" ? body.visitorId : "";
    const data = typeof body?.fileBase64 === "string" ? body.fileBase64.replace(/^data:[^,]*,/, "") : "";
    const name = typeof body?.fileName === "string" ? body.fileName.trim().slice(0, 120) : "";
    if (!VISITOR_ID.test(visitorId)) throw new WidgetError("訪客編號不正確", 400);
    if (!data || !name) throw new WidgetError("沒有收到檔案", 400);
    if (Math.floor((data.length * 3) / 4) > MAX_KB_FILE_BYTES) throw new WidgetError("檔案太大了（網站視窗上限 3MB，大檔請到網站「知識投稿」頁上傳）", 413);
    const reply = await kbSubmitFile(visitorUserId(visitorId), { data, name }, "cs");
    return Response.json({ reply }, { headers: cors });
  } catch (error) {
    return errorResponse(error, cors);
  }
}
