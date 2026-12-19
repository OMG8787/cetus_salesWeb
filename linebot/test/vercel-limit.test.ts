import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

// Vercel 免費版（Hobby）一次部署最多 12 支 Serverless Functions（api/ 底下每個 .ts 一支），超過會部署失敗。
// 新功能請併進既有端點（例如 📎 知識投稿併在 widget/chat.ts、流量回報併在 widget/messages.ts）。
const MAX_FUNCTIONS = 12;

function countTs(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? countTs(join(dir, e.name)) : e.name.endsWith(".ts") ? [join(dir, e.name)] : [],
  );
}

test(`api/ 底下最多 ${MAX_FUNCTIONS} 支（Vercel Hobby 上限）`, () => {
  const files = countTs(join(import.meta.dirname, "..", "api"));
  assert.ok(files.length <= MAX_FUNCTIONS, `api/ 有 ${files.length} 支，超過 ${MAX_FUNCTIONS}：\n${files.join("\n")}`);
});
