import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import * as chat from "../api/widget/chat.js";
import { knowledgeRefs, resetKnowledgeCache } from "../src/cs.js";
import { BIND_RE, kbCommand, kbResultText, kbSubmitFile } from "../src/kbtrain.js";
import { resetWidgetCache, visitorUserId } from "../src/web.js";

process.env.GAS_URL = "https://script.example/exec";
process.env.BOT_CS_SECRET = "cs-secret";
process.env.BOT_STAFF_SECRET = "staff-secret";

/** 假的管理系統：記下每次呼叫（op、用哪把金鑰、內容），綁定狀態放記憶體 */
const calls: Record<string, unknown>[] = [];
let bound: Record<string, string> = {};
let failSubmit = "";
const realFetch = globalThis.fetch;

beforeEach(() => {
  calls.length = 0;
  bound = {};
  failSubmit = "";
  resetWidgetCache();
  resetKnowledgeCache();
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    if (url !== process.env.GAS_URL) return realFetch(input, init);
    const body = JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>;
    calls.push(body);
    const ok = (data: unknown) => new Response(JSON.stringify({ success: true, data }));
    const fail = (message: string) => new Response(JSON.stringify({ success: false, message }));
    const uid = String(body.lineUserId ?? "");
    switch (body.op) {
      case "csWidget":
        return ok({ enabled: true, title: "線上客服", subtitle: "", color: "#2c5aa0", position: "right", autoOpen: false, allowedOrigins: "https://www.cetus.tw", welcome: "您好", buttons: [], replyDelay: 0 });
      case "kbBind":
        if (body.code !== "ABCD2345") return fail("綁定碼不正確或已過期");
        bound[uid] = "王小明";
        return ok({ bound: true, name: "王小明" });
      case "kbUnbind": {
        const had = bound[uid] ? 1 : 0;
        delete bound[uid];
        return ok({ unbound: had });
      }
      case "kbStatus":
        return ok(bound[uid] ? { bound: true, name: bound[uid], canUpload: true, review: false } : { bound: false });
      case "kbSubmit":
        if (failSubmit) return fail(failSubmit);
        if (!bound[uid]) return fail("這裡還沒有綁定網站帳號");
        return ok({ id: "S1", title: String(body.title || body.fileName || "投稿"), status: "active", statusText: "生效中", chunks: 3, chars: 1234, embedded: 3, audience: ["staff"] });
      default:
        return ok(true);
    }
  }) as typeof fetch;
});

const U = "U" + "a".repeat(32);

test("綁定碼格式：8 碼可加空白或連字號，其他字不算", () => {
  assert.ok(BIND_RE.test("綁定 ABCD2345"));
  assert.ok(BIND_RE.test("綁定ABCD-2345"));
  assert.ok(BIND_RE.test("綁定 abcd 2345"));
  assert.ok(!BIND_RE.test("綁定 ABC"));
  assert.ok(!BIND_RE.test("我想綁定 ABCD2345"));
});

test("kbCommand：綁定 → 用指定的金鑰、碼去掉分隔；錯碼回錯誤訊息", async () => {
  const r = await kbCommand(U, "綁定 ABCD-2345", "staff", "小明");
  assert.match(r ?? "", /已綁定到「王小明」/);
  const call = calls.find((c) => c.op === "kbBind")!;
  assert.equal(call.secret, "staff-secret");
  assert.equal(call.code, "ABCD2345");
  assert.equal(call.label, "小明");
  assert.ok(!("_as" in call), "_as 不可送到管理系統");
  assert.match((await kbCommand(U, "綁定 ZZZZ9999", "cs")) ?? "", /^⚠️ 綁定碼不正確/);
  assert.equal(calls.at(-1)!.secret, "cs-secret");
});

test("kbCommand：一般對話回 null（不打管理系統）；說明、投稿文字、解除綁定", async () => {
  assert.equal(await kbCommand(U, "有光源嗎？", "cs"), null);
  assert.equal(calls.length, 0);
  assert.match((await kbCommand(U, "投稿說明", "cs")) ?? "", /產生綁定碼/);
  await kbCommand(U, "綁定 ABCD2345", "cs");
  assert.match((await kbCommand(U, "投稿說明", "cs")) ?? "", /已經綁定到「王小明」/);
  assert.match((await kbCommand(U, "投稿 太短", "cs")) ?? "", /太少/);
  const r = await kbCommand(U, "投稿：線掃相機的行頻上限\n一般 8K 線掃相機行頻可到 80kHz，要看曝光時間。", "cs");
  assert.match(r ?? "", /已投稿「線掃相機的行頻上限」：切成 3 段/);
  assert.equal(calls.filter((c) => c.op === "kbSubmit").at(-1)!.audience, undefined, "沒指定對象就不送，用後台預設");
  for (const [word, aud] of [["對外", ["cs"]], ["內部", ["staff"]], ["內外", ["cs", "staff"]]] as const) {
    assert.match((await kbCommand(U, `投稿 ${word} 線掃相機的行頻上限：一般 8K 線掃相機行頻可到 80kHz。`, "cs")) ?? "", /已投稿/);
    const sub = calls.filter((c) => c.op === "kbSubmit").at(-1)!;
    assert.deepEqual(sub.audience, aud, word);
    assert.ok(!String(sub.text).startsWith(word), "對象字不可留在內容裡");
  }
  assert.match((await kbCommand(U, "投稿說明", "cs")) ?? "", /投稿 內部 內容/);
  assert.equal(await kbCommand(U, "解除綁定", "cs"), "已解除綁定，這裡不能再投稿了。");
  assert.equal(await kbCommand(U, "解除綁定", "cs"), "這裡本來就沒有綁定。");
});

test("kbSubmitFile：對外客服沒綁定不回話；員工助理沒綁定提示怎麼綁；失敗訊息照轉", async () => {
  const file = { data: Buffer.from("hello world 這是測試").toString("base64"), name: "a.txt" };
  assert.equal(await kbSubmitFile(U, file, "cs", true), null);
  assert.ok(!calls.some((c) => c.op === "kbSubmit"), "沒綁定不可送投稿");
  assert.match((await kbSubmitFile(U, file, "staff")) ?? "", /想把檔案投稿/);
  bound[U] = "王小明";
  assert.match((await kbSubmitFile(U, file, "cs", true)) ?? "", /已投稿「a.txt」/);
  const sub = calls.filter((c) => c.op === "kbSubmit").at(-1)!;
  assert.equal(sub.fileName, "a.txt");
  assert.equal(sub.fileBase64, file.data);
  failSubmit = "一小時內投稿太多次";
  assert.equal(await kbSubmitFile(U, file, "cs", true), "⚠️ 一小時內投稿太多次");
});

test("kbResultText：待審核要講清楚", () => {
  const t = kbResultText({ id: 1, title: "x", status: "pending", statusText: "待審核", chunks: 2, chars: 50, audience: ["cs", "staff"] });
  assert.match(t, /對外客服、員工助理/);
  assert.match(t, /系統管理員核准後才會生效/);
});

test("knowledgeRefs：只留知識庫段落（k + 數字），去重、最多 12 個", () => {
  const hit = (id: string) => ({ chunk: { id, source: "", title: "", text: "" }, score: 1 }) as unknown as Parameters<typeof knowledgeRefs>[0][number];
  const hits = [hit("k1"), hit("k1"), hit("p3"), hit("cat-x"), ...Array.from({ length: 20 }, (_, i) => hit("k" + (i + 2)))];
  const refs = knowledgeRefs(hits);
  assert.equal(refs[0], "k1");
  assert.equal(refs.length, 12);
  assert.ok(refs.every((r) => /^k\d+$/.test(r)));
});

// ---- 網站客服視窗 ----
const vid = (n: number) => `visitor-${String(n).padStart(16, "0")}`;
const headers = { origin: "https://www.cetus.tw", "x-real-ip": "3.3.3.3", "content-type": "application/json" };
const say = (body: Record<string, unknown>) => chat.POST(new Request("https://bot.example/api/widget/chat", { method: "POST", headers, body: JSON.stringify(body) }));

test("網站視窗：綁定回 kb=bound；重新整理換了訪客編號，帶 kbVisitorId 仍是同一個綁定", async () => {
  const r1 = (await (await say({ visitorId: vid(1), text: "綁定 ABCD2345" })).json()) as { reply: { text: string }; kb: string | null };
  assert.equal(r1.kb, "bound");
  assert.match(r1.reply.text, /已綁定/);
  assert.equal(calls.find((c) => c.op === "kbBind")!.lineUserId, visitorUserId(vid(1)));
  assert.equal(calls.find((c) => c.op === "kbBind")!.label, "網站視窗");

  const r2 = (await (await say({ visitorId: vid(2), kbVisitorId: vid(1), text: "投稿說明" })).json()) as { reply: { text: string } };
  assert.match(r2.reply.text, /已經綁定/);
  assert.equal(calls.at(-1)!.lineUserId, visitorUserId(vid(1)));

  const r3 = (await (await say({ visitorId: vid(2), kbVisitorId: vid(1), text: "解除綁定" })).json()) as { kb: string | null };
  assert.equal(r3.kb, "unbound");
});

test("網站視窗 📎：沒綁定提示、綁定後投稿、超過 3MB 擋下", async () => {
  const send = (body: Record<string, unknown>) => chat.POST(new Request("https://bot.example/api/widget/chat", { method: "POST", headers, body: JSON.stringify(body) }));
  const data = Buffer.from("PDF 內容").toString("base64");
  let r = (await (await send({ visitorId: vid(5), fileBase64: data, fileName: "spec.pdf" })).json()) as { reply: string };
  assert.match(r.reply, /想把檔案投稿/);
  bound[visitorUserId(vid(5))] = "王小明";
  r = (await (await send({ visitorId: vid(5), fileBase64: "data:application/pdf;base64," + data, fileName: "spec.pdf" })).json()) as { reply: string };
  assert.match(r.reply, /已投稿「spec.pdf」/);
  assert.equal(calls.filter((c) => c.op === "kbSubmit").at(-1)!.fileBase64, data, "data URL 前綴要去掉");
  const big = await send({ visitorId: vid(5), fileBase64: "A".repeat(Math.ceil((chat.MAX_KB_FILE_BYTES * 4) / 3) + 8), fileName: "big.pdf" });
  assert.equal(big.status, 413);
  const bad = await send({ visitorId: "x", fileBase64: data, fileName: "a.pdf" });
  assert.equal(bad.status, 400);
});
