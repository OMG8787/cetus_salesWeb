# 導覽列同步：每一頁的 <nav> 是各自寫在 HTML 裡的，新增選單時用這支一次補到全部頁面（可以重跑，已經有的不會重複加）。
# 用法：py -3 tools/sync-nav.py
import pathlib
import re

ROOT = pathlib.Path(__file__).resolve().parent.parent / 'frontend'
# (插在哪一行之後的關鍵字, 要加的按鈕 HTML, 判斷已經加過的關鍵字)
ADDS = [
    ("location.href='cases.html'\">案件管理</button>", '<button class="tab-btn" data-block="casebank" onclick="location.href=\'casebank.html\'">案例分享</button>', "casebank.html"),
    ("location.href='copy.html'\">文案製作</button>", '<button class="tab-btn" data-block="posts" onclick="location.href=\'posts.html\'">發文管理</button>', "posts.html"),
    ("location.href='api.html'\">🔌 API 手冊</button>", '<button class="tab-btn" onclick="location.href=\'apilog.html\'">📜 API 紀錄</button>', "apilog.html'\">"),
    ("location.href='train.html'\">知識投稿（訓練機器人）</button>", '<button class="tab-btn" onclick="location.href=\'manual.html\'">📘 操作手冊</button>\n      <button class="tab-btn" onclick="location.href=\'api.html\'">🔌 API 手冊</button>', "manual.html"),
]
changed = []
for f in sorted(ROOT.glob('*.html')):
    s = f.read_text(encoding='utf-8')
    if '<nav class="tabs' not in s:
        continue
    o = s
    # 開發名單庫改用自己的權限區塊（沒設定過的帳號沿用客戶區塊）
    s = s.replace('data-block="customers" onclick="location.href=\'prospects.html\'"', 'data-block="prospects" onclick="location.href=\'prospects.html\'"')
    # 只給能用的人看（common.js 的 canNeed）：知識投稿 = 可投稿或有 BOT 設定（審核）；API 手冊、API 紀錄 = 有開放 API
    s = s.replace('<button class="tab-btn" onclick="location.href=\'train.html\'">', '<button class="tab-btn" data-need="kbUpload bot" onclick="location.href=\'train.html\'">')
    s = s.replace('<button class="tab-btn" onclick="location.href=\'api.html\'">', '<button class="tab-btn" data-need="api" onclick="location.href=\'api.html\'">')
    s = s.replace('<button class="tab-btn" onclick="location.href=\'apilog.html\'">', '<button class="tab-btn" data-need="api" onclick="location.href=\'apilog.html\'">')
    for anchor, btn, done in ADDS:
        if done in s:
            continue
        m = re.search(r'([ \t]*)<button class="tab-btn[^"]*"[^>]*' + re.escape(anchor), s)
        if not m:
            continue
        line_end = s.index('\n', m.start())
        indent = m.group(1)
        s = s[:line_end + 1] + indent + btn.replace('\n      ', '\n' + indent) + '\n' + s[line_end + 1:]
    if s != o:
        f.write_text(s, encoding='utf-8', newline='\n')
        changed.append(f.name)
print('changed:', len(changed), changed)
