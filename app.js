"use strict";
const $ = (s) => document.querySelector(s),
  $$ = (s) => Array.from(document.querySelectorAll(s));
const role = new URLSearchParams(location.search).get("view") === "teacher" ? "teacher" : "student",
  T = role === "teacher";
const root = $("#app"),
  dlg = $("dialog");
const kind = {
  mixed: "综合练习",
  dict: "单词听写",
  quiz: "阅读与语法",
  read: "课文听读",
  video: "视频微课",
  voice: "朗读录音",
  message: "师生留言",
};
const paths = {
  home: "M3 10 12 3l9 7v10H15v-7H9v7H3Z",
  book: "M12 6C10 4 5 4 2 5v15c3-1 8-1 10 1 2-2 7-2 10-1V5c-3-1-8-1-10 1v15",
  group:
    "M13 21v-2a5 5 0 0 0-5-5H6a5 5 0 0 0-5 5v2m7-10a4 4 0 1 0 0-8 4 4 0 1 0 0 8m8-8a4 4 0 0 1 0 8m2 3q5 1 5 7",
  task: "M9 4H5v17h14V4h-4M9 2h6v5H9zM8 13l3 3 5-6",
  chart: "M3 3v18h18M8 16v-4m5 4V5m5 11V9",
  logout: "M10 4H4v16h6M9 12h12m-5-5 5 5-5 5",
  next: "m9 6 6 6-6 6",
  arrow: "M3 12h18m-7-7 7 7-7 7",
  plus: "M4 12h16M12 4v16",
  check: "M4 12l5 5 11-11",
  refresh: "M20 11a8 8 0 1 0-1 6M20 4v7h-7",
  sound: "M3 9h4l5-5v16l-5-5H3ZM15 9q3 3 0 6m3-10q7 7 0 14",
  clock: "M12 3a9 9 0 1 0 .1 0ZM12 7v5l3 2",
  write: "M4 15 16 3l5 5L9 20l-6 1ZM14 5l5 5",
  play: "M6 4v16l13-8Z",
  star: "M12 2l3 7 7 1-5 5 1 7-6-4-6 4 1-7-5-5 7-1Z",
  mic: "M8 5a4 4 0 0 1 8 0v6a4 4 0 0 1-8 0ZM5 10v1a7 7 0 0 0 14 0v-1m-7 8v4m-4 0h8",
  close: "M5 5l14 14M19 5 5 19",
  mail: "M2 5h20v14H2zM2 6l10 8L22 6",
  flag: "M5 22V4q5-3 8 0t8 0v10q-5 3-8 0t-8 0",
};
const icon = (n) =>
  `<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24"><path d="${paths[n] || paths.task}" stroke="currentColor" fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.85"/></svg>`;
const ico = {
  mixed: "task",
  dict: "sound",
  quiz: "write",
  read: "book",
  video: "play",
  voice: "mic",
  message: "mail",
};
const esc = (s) =>
  String(s ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const button = (txt, action, data = "", cls = "primary", ico = "") =>
  `<button type="button" class="${cls}" data-act="${action}" data-id="${esc(data)}">${ico ? icon(ico) : ""}${esc(txt)}</button>`;
const empty = (s) => `<div class="empty">${esc(s)}</div>`,
  tag = (s, cls = "") => `<span class="tag ${cls}">${esc(s)}</span>`;
const date = (s) =>
  s
    ? new Date(s).toLocaleString("zh-CN", {
        month: "numeric",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      })
    : "不限时间";
const avatar = (s) =>
  `<span class="avatar a${s.id % 4}">${esc(Array.from(s.name)[0])}</span>`;
const done = (t) => t.status === "done",
  wrong = (t) => (t.answers || []).filter((a) => !a.correct);
const pct = (a, b) => (b ? Math.round((100 * a) / b) + "%" : "—");
const score = (t) =>
  t.answers?.length
    ? `${t.answers.length - wrong(t).length} / ${t.answers.length}`
    : done(t)
      ? "已提交"
      : "未提交";
const overdue = (t) => !done(t) && t.dueAt && Date.parse(t.dueAt) < Date.now();
const badge = (t) =>
  t.comment
    ? tag("已点评")
    : done(t)
      ? tag("已提交", "blue")
      : overdue(t)
        ? tag("已逾期", "orange")
        : tag("待完成", "muted");
const rate = (rows) => pct(rows.filter((r) => r.correct).length, rows.length);
let whaleTimer,
  state,
  section = "home",
  cid,
  lesson,
  activeKid,
  taskFilter = "all",
  timer,
  playing,
  rec,
  clip,
  recTimer,
  saveTimer,
  activeTask,
  queue = Promise.resolve(),
  page = 0;
const students = () => state.students.filter((s) => !T || s.classId === cid);
const student = (id) => state.students.find((s) => s.id === Number(id));
const task = (id) => state.tasks.find((t) => t.id === Number(id));
const lessonBy = (id) => state.lessons.find((l) => l.id === id);
const tasks = () =>
  state.tasks
    .filter((t) => students().some((s) => s.id === t.studentId))
    .sort((a, b) => b.id - a.id);
const mine = (id) => tasks().filter((t) => t.studentId === id);
const catalog = (l) => [...l.words, ...l.questions, ...l.lines];
const item = (t, i) =>
  catalog(state.history?.[t.contentVersion] || lessonBy(t.lessonId)).find(
    (q) => q.id === i,
  ) || {};
const metric = (ts, review, word) =>
  ts
    .filter((t) => done(t) && !!t.sourceId === review)
    .flatMap((t) =>
      (t.answers || []).filter(
        (a) => word === undefined || !!item(t, a.itemId).word === word,
      ),
    );
function errors(ts) {
  const result = new Map();
  for (const t of ts
    .filter(done)
    .sort(
      (a, b) =>
        Date.parse(b.submittedAt) - Date.parse(a.submittedAt) || b.id - a.id,
    ))
    for (const a of t.answers || []) {
      const key = [t.studentId, t.contentVersion, t.lessonId, a.itemId].join(
        "/",
      );
      if (!result.has(key)) result.set(key, { t, a, n: 0 });
      if (!a.correct) result.get(key).n++;
    }
  return Array.from(result.values()).filter((x) => !x.a.correct);
}
function notice(text) {
  (dlg.open ? dlg : document.body).appendChild($("#notice"));
  $("#notice").textContent = text;
  $("#notice").hidden = false;
  clearTimeout(timer);
  timer = setTimeout(() => ($("#notice").hidden = true), 4000);
}
async function api(path, body = undefined) {
  const blob = body instanceof Blob;
  const r = await fetch("/api/" + path, {
    method: body ? "POST" : "GET",
    headers: {
      "x-studio-role": role,
      ...(body && !blob ? { "Content-Type": "application/json" } : {}),
    },
    body: blob ? body : JSON.stringify(body),
  });
  let data = await r.json().catch(() => ({}));
  if (!r.ok) {
    if (r.status === 401 && path !== "login") login();
    throw Error(data.error || "连接失败，请刷新重试");
  }
  return data;
}
async function refresh() {
  const data = await api("state");
  if (data.user.role !== role) {
    login();
    return;
  }
  state = data;
  if (!state.classes.some((c) => c.id === cid)) cid = state.classes[0]?.id;
  lesson = lessonBy(lesson?.id) || state.lessons[0];
  render();
}
function stop() {
  quiet();
  clearTimeout(recTimer);
  if (rec?.state === "recording") rec.stop();
  rec?.stream.getTracks().forEach((t) => t.stop());
  rec = null;
  if (clip) URL.revokeObjectURL(clip);
  clip = null;
}
function close() {
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  if (activeTask) saveProgress();
  activeTask = null;
  clearTimeout(saveTimer);
  stop();
  document.body.appendChild($("#notice"));
  dlg.close();
  dlg.innerHTML = "";
}
dlg.oncancel = (e) => {
  e.preventDefault();
  close();
};
function modal(title, content, wide = false) {
  stop();
  document.body.appendChild($("#notice"));
  dlg.className = wide ? "wide" : "";
  dlg.innerHTML = `<div class="modalHead"><h2>${esc(title)}</h2><button data-act="close" class="icon" aria-label="关闭">${icon("close")}</button></div><div class="body">${content}</div>`;
  if (!dlg.open) dlg.showModal();
  dlg.scrollTop = 0;
}
function brand() {
  return studioLogo();
}
function login() {
  close();
  state = null;
  section = "home";
  cid = null;
  activeKid = null;
  lesson = null;
  root.innerHTML = `<main class="gate"><div class="intro">${brand()}<div><h1>${T ? "小岛备课室" : "欢迎登上英语小岛！"}</h1><p>${T ? "从一节课开始，看看每个孩子还想再练什么。" : "和小狐船长一起读故事、拼单词、看电影。"}</p></div><img src="./island.webp" alt="有树屋、风车和灯塔的英语小岛"></div>
 <form id="login"><h2>${T ? "教师登录" : "学员登录"}</h2><p>选择下方角色即可试玩，无需注册。操作记录保存在当前浏览器。</p>
 <div class="rule">选择演示角色</div><div class="row">${(T ? ["teacher"] : ["emma", "leo", "lily"]).map((n) => button(T ? "体验教师端" : n[0].toUpperCase() + n.slice(1), "demo", n, "soft")).join("")}</div>
 <a href="${T ? "./" : "?view=teacher"}">切换到${T ? "学员" : "教师"}登录 →</a></form></main>`;
}
function render() {
  document.title = (T ? "教师备课室" : "英语小岛") + " · English Studio AI";
  const nav = T
    ? {
        home: "教学工作台",
        group: "班级与学员",
        task: "作业中心",
        chart: "学情分析",
        book: "教材资源库",
      }
    : {
        home: "今日学习",
        book: "我的教材",
        task: "我的作业",
        star: "成长记录",
      };
  const group = state.classes.find((c) => c.id === cid);
  root.innerHTML = `<div class="shell ${T ? "teacher" : "child"} screen-${section}"><aside>${brand()}<nav>${Object.entries(
    nav,
  )
    .map(([k, n]) =>
      button(n, "nav", k, section === k ? "selected" : "plain", k),
    )
    .join("")}</nav>
 <div class="foot"><button data-act="refresh" class="icon childSync" aria-label="同步作业">${icon("refresh")}</button><a class="switch" href="${T ? "./" : "?view=teacher"}" target="_blank" rel="noopener">${T ? "打开学员端 ↗" : "教师登录 ↗"}</a><div class="row">${avatar(state.user)}<div class="grow"><b>${esc(state.user.name)}</b><small>${T ? "教师" : "学员"} · 公开演示</small></div><button class="icon" data-act="out" aria-label="退出登录">${icon("logout")}</button></div></div></aside>
 <main class="desk"><header><div class="row"><h1>${nav[section]}</h1>${T ? `<select id="class" aria-label="当前班级">${state.classes.map((c) => `<option value="${c.id}" ${c.id === cid ? "selected" : ""}>${esc(c.name)}</option>`).join("")}</select>` : tag(group?.name || "我的班级")}</div><div class="row"><button data-act="refresh" class="icon" aria-label="刷新数据">${icon("refresh")}</button>${T ? button("发布任务", "publish", "", "primary", "plus") : ""}<button class="icon mobile" data-act="out" aria-label="退出登录">${icon("logout")}</button></div></header>
 ${!lesson ? empty("未导入教材，请先检查课程数据。") : section === "home" ? (T ? teacherHome() : childHome()) : section === "group" ? roster() : section === "task" ? center() : section === "book" ? library() : analysisPage()}
 <footer>English Studio AI　·　V0.1.1　·　原创样课 · 虚构学员 · 记录仅在当前浏览器</footer></main></div>`;
}
function hero() {
  return `<section class="hero"><div class="coverText"><div class="eyebrow">${esc(lesson.book)} ${esc(lesson.level)}　·　${esc(lesson.unit)}　 /　原创样课</div><h2>${esc(lesson.title)}</h2>
 <p>${esc(lesson.goal)}</p>
 <div class="row">${T ? button("进入课堂", "room", "", "dark", "play") + (section === "home" ? button("查看教材", "nav", "book", "white") : button("单词风车", "spell", "", "white", "star")) : button("单词风车", "spell", "", "dark", "star")}</div></div>
 <img src="./fox.webp" class="heroFox" alt="拿着地图的小狐船长"></section>`;
}
function stats(ts) {
  let submitted = ts.filter(done).length,
    dict = metric(ts, false, true),
    quiz = metric(ts, false, false),
    ret = metric(ts, true, undefined);
  const count = T
    ? students().filter(
        (s) => errors(ts.filter((t) => t.studentId === s.id)).length,
      ).length
    : errors(ts).length;
  return `<div class="stats">${[
    [
      "作业完成率",
      pct(submitted, ts.length),
      submitted + " / " + ts.length + " 份已交",
      "task",
    ],
    ["首次听写正确率", rate(dict), dict.length + " 个词次", "sound"],
    ["首次练习正确率", rate(quiz), quiz.length + " 道题", "write"],
    [
      T ? "待巩固学员" : "待巩固项目",
      count + (T ? " 人" : " 项"),
      ret.length ? "复测正确率 " + rate(ret) : "尚无复测记录",
      "flag",
    ],
  ]
    .map(
      ([n, v, t, i], j) =>
        `<article class="stat"><div class="row">${tagIcon(i, j)}${n}</div><strong>${v}</strong><small>${t}</small></article>`,
    )
    .join("")}</div>`;
}
const tagIcon = (i, j = 0) => `<span class="tile a${j % 4}">${icon(i)}</span>`;
const head = (title, extra = "") =>
  `<div class="between"><h2>${title}</h2>${extra}</div>`;
function teacherHome() {
  const ts = tasks(),
    help = students()
      .map((s) => ({
        s,
        weak: errors(mine(s.id)),
        late: mine(s.id).filter(overdue).length,
      }))
      .filter((x) => x.weak.length || x.late);
  const pending = ts.filter((t) => done(t) && !t.comment);
  return (
    hero() +
    stats(ts) +
    `<div class="split"><section>${head("需要跟进", button("全部学员 →", "nav", "group", "link"))}
 ${help.map(({ s, weak, late }) => `<div class="line">${avatar(s)}<div class="grow"><b>${esc(s.name)}</b><small>${weak.length ? esc(weak.map(labelError).join("、")) : late + " 份已逾期"}</small></div>${button(weak.length ? "查看错项" : "查看档案", "student", s.id, "soft")}</div>`).join("") || empty("暂无错项或逾期作业")}
 </section><section>${head("待点评 " + tag(pending.length + " 份", "blue"), button("作业中心 →", "nav", "task", "link"))}
 ${
   pending
     .slice(0, 3)
     .map((t) => line(t))
     .join("") || empty("没有待点评的提交")
 }</section></div><section>${head("最近发布", button("查看全部 →", "nav", "task", "link"))}${
   ts
     .slice(0, 4)
     .map((t) => line(t))
     .join("") || empty("点击右上角发布第一份作业。")
 }</section>`
  );
}
function labelError({ t, a }) {
  const q = item(t, a.itemId);
  return q.word || q.skill || a.itemId;
}
function line(t) {
  const s = student(t.studentId),
    sub = done(t);
  return `<div class="line">${tagIcon(ico[t.kind], Object.keys(kind).indexOf(t.kind))}<div class="grow"><b>${T ? esc(s?.name) + " · " : ""}${esc(t.title)}</b>
 <small>${t.sourceId ? "专项复习 · " : ""}${kind[t.kind]}　${sub ? date(t.submittedAt) + " 提交" : t.dueAt ? date(t.dueAt) + " 截止" : "不限时间"}</small></div>
 <div class="row">${T || sub ? badge(t) : ""}${t.answers?.length ? `<b>${score(t)}</b>` : ""}
 ${button(T ? "详情" : sub ? "查看" : t.draft?.answers?.length ? "继续" : "开始", T || sub ? "detail" : "do", t.id, T || sub ? "link" : "primary")}</div></div>`;
}
function studioLogo() {
  return `<b class="brand"><svg aria-hidden="true" viewBox="0 0 56 51" width="49" height="45"><path fill="#e96a2e" d="M4 4q10-1 17 8 7-3 14 0 8-8 17-9l-3 18 6 12q-29 32-54 0l6-12Z"/><path fill="#fff7d7" d="M3 32q10-8 25 3 15-11 25-3-25 30-50 0"/><g fill="none" stroke="#253d51" stroke-width="2.3"><circle cx="16" cy="26" r="8"/><circle cx="40" cy="26" r="8"/><path d="M24 26q4-4 8 0"/></g><g fill="#243c51"><circle cx="17" cy="27" r="2.2"/><circle cx="39" cy="27" r="2.2"/><path d="M23 35q4-3 10 0-5 9-10 0"/></g></svg>English Studio</b>`;
}
function starsArt() {
  return `<svg class="starsArt" aria-hidden="true" viewBox="0 0 92 72"><path fill="#ffbe39" d="M34 4q0 22 23 24-18 3-24 23Q30 32 8 29 30 25 34 4"/><path fill="#f77742" d="M71 26q0 17 16 19-15 3-17 18-2-14-16-17 16-4 17-20"/><path stroke="#23716d" stroke-width="4" stroke-linecap="round" d="M59 15l6-8M20 54l-6 9"/></svg>`;
}
function island() {
  const nodes = [
    ["read", "树屋听读", "book"],
    ["spell", "单词风车", "star"],
    ["video", "灯塔影院", "play"],
  ];
  return `<div class="mapPanel"><div class="island">
 <img class="islandArt" src="./island.webp" alt="海上英语小岛，从树屋出发，经过风车和灯塔，到码头找小狐狸。">
 ${nodes.map(([a, n, i]) => `<button type="button" data-act="${a}" class="stop ${a}" aria-label="${n}"><span>${icon(i)}${n}</span></button>`).join("")}
 <button type="button" data-act="${T ? "cards" : "passport"}" class="boat" aria-label="${T ? "翻开小狐狸的单词卡" : "找船上的小狐狸，打开探索手册"}">${icon("star")}</button>
 <button type="button" data-act="whale" class="whale" aria-label="听鲸鱼送来的单词"><span aria-live="polite"></span></button><i class="glint"></i><i class="glint g2"></i><i class="glint g3"></i>
 </div>
 <div class="mapKey"><span>${icon("book")} ${esc(lesson.book)} ${esc(lesson.level)} · ${esc(lesson.unit)}　${esc(lesson.title)}</span>${button("翻单词卡", "cards", "", "link", "star")}</div></div>`;
}
function childHome() {
  const ts = tasks(),
    todo = ts
      .filter((t) => !done(t))
      .sort(
        (a, b) =>
          Number(!!b.draft?.answers?.length) -
            Number(!!a.draft?.answers?.length) ||
          Number(!!b.sourceId) - Number(!!a.sourceId),
      );
  const completed = ts.length - todo.length,
    notes = ts.filter((t) => t.comment);
  return `<div class="voyage">
 <div class="welcome"><div><h1 lang="en">Hello, <em>${esc(state.user.name)}!</em>${starsArt()}</h1><p>${todo.length ? "点点岛上的小屋，或从老师的任务开始。" : "任务完成啦！和小狐狸一起去岛上玩吧。"}</p></div>
 <button class="passport" data-act="passport"><span>${icon("star")}</span> 探索手册</button></div>
 <div class="board">${island()}
 <section class="logbook">
 <div class="between"><h2>我的任务</h2><strong>${completed} <span>/ ${ts.length}</span></strong></div>
 <div class="tracks" aria-label="${completed} 份已完成，共 ${ts.length} 份">${ts.length ? Array.from({ length: Math.min(20, ts.length) }, (_, i) => `<i class="${i < Math.floor((completed * Math.min(20, ts.length)) / ts.length) ? "filled" : ""}"></i>`).join("") : ""}</div>
 <div class="todoList">${todo.map((t) => line(t)).join("") || empty(ts.length ? "全部完成！去看看你的探索手册吧。" : "老师还没布置任务，先上岛玩一会儿吧。")}</div>
 <div class="bottomLink">${button("查看全部作业 →", "nav", "task", "link")}</div>
 </section></div>
 <div class="postcard"><button data-act="greet" class="guide" aria-label="和小狐狸打招呼"><img src="./fox.webp" alt=""></button><div class="grow"><h2>${notes.length ? "老师的来信" : "小狐船长的悄悄话"}</h2><p id="foxLine">${notes.length ? esc(notes[0].comment) : "风车把字母吹散了，来帮我把它们拼回去吧！"}</p></div>
 ${notes.length ? button("看点评", "detail", notes[0].id, "outline", "mail") : button("去拼单词", "spell", "", "outline", "arrow")}</div>
 ${notes
   .slice(1, 3)
   .map(
     (t) =>
       `<div class="line"><span class="grow">${esc(t.comment)}</span>${button(t.title + " →", "detail", t.id, "link")}</div>`,
   )
   .join("")}
 </div>`;
}
function passport() {
  const entries = tasks().filter(done);
  const earned = [
    [
      "sound",
      "听力海螺",
      "听完一句示范",
      state.events.some((e) => e.kind === "listen"),
    ],
    [
      "book",
      "树屋书签",
      "标记一次自读",
      state.events.some((e) => e.kind === "read"),
    ],
    ["flag", "启航小旗", "交一份作业", entries.length > 0],
    ["star", "勇气星", "交一次专项复习", entries.some((t) => t.sourceId)],
  ];
  modal(
    "我的探索手册",
    `<div class="passportTitle"><img src="./fox.webp" alt=""><div><h2>${esc(state.user.name)} 的小岛印章</h2><p>收集了 ${earned.filter((x) => x[3]).length} / 4 枚</p></div></div>
 <div class="seals">${earned.map(([i, n, desc, on], j) => `<div class="seal color${j} ${on ? "won" : ""}"><div>${icon(i)}</div><b>${n}</b><small>${on ? "已获得 · " : ""}${desc}</small></div>`).join("")}</div>
 <p>按自己的节奏探索，印章会一直留在这里。</p>`,
  );
}
let spelling,
  foxMessage = 0;
function miniMill() {
  return `<svg class="miniMill" viewBox="0 0 100 110" aria-hidden="true">
 <path fill="#9cce89" d="M3 98Q34 73 96 94Q80 110 3 98"/>
 <path fill="#ffda7d" stroke="#c77a34" stroke-width="2" d="M36 39h28l9 56H27Z"/>
 <path fill="#77462a" d="M43 95V81a7 7 0 0 1 14 0v14Z"/>
 <path fill="#d9562c" d="M24 46Q32 25 50 18Q69 27 76 46Z"/>
 <g class="sails">${[0, 90, 180, 270].map((angle) => `<g transform="rotate(${angle} 50 47)"><path d="M50 47L39 5l18 1-5 41Z" stroke="#a95c30" stroke-width="2" fill="#fffbdd"/><path stroke="#cd954c" d="M42 13h14m-12 8h10m-8 8h7"/></g>`).join("")}</g><circle cx="50" cy="47" r="6" fill="#ffbb42" stroke="#9a451e" stroke-width="2"/>
 </svg>`;
}
function spellingStart(index = 0) {
  const q = lesson.words[index];
  if (!q) return notice("本课还没有可以练习的单词");
  const letters = Array.from(q.word.toLowerCase());
  for (let i = letters.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [letters[i], letters[j]] = [letters[j], letters[i]];
  }
  if (letters.join("") === q.word) letters.push(letters.shift());
  spelling = { index, q, letters, picks: [], won: false };
  modal(
    "单词风车",
    `<div class="spelling">
 <div class="between"><b>自由练习 · ${index + 1} / ${lesson.words.length}</b>${button("看词卡", "cards", String(index), "link", "book")}</div>
 <div class="clue"><img src="./fox.webp" alt=""><div><small>听一听，拼一拼</small><h2>${esc(q.meaning)}</h2>${button("听发音", "play", q.id, "soft", "sound")}</div>${miniMill()}</div>
 <div class="slots"></div><div id="clueLine" role="status">按顺序点字母，也可以用键盘。</div>
 <div class="tiles">${letters.map((l, i) => `<button data-act="letter" data-id="${i}" aria-label="字母 ${esc(l)}">${esc(l)}</button>`).join("")}</div>
 <div class="row spellingActions">${button("退一格", "undoLetter", "", "outline") + button("给我提示", "hintLetter", "", "outline") + button(index + 1 === lesson.words.length ? "完成练习" : "下一个", "nextWord", "", "primary")}</div>
 <small>这里只是热身，不会提交作业。</small></div>`,
  );
  drawLetters();
  play(q.id);
}
function drawLetters() {
  const { picks, letters, q } = spelling;
  const word = picks.map((i) => letters[i]).join("");
  const won = (spelling.won = word === q.word.toLowerCase());
  const full = picks.length === letters.length;
  $(".slots").innerHTML = letters
    .map(
      (_, i) =>
        `<b class="${won ? "win" : full && word[i] !== q.word[i] ? "miss" : ""}">${esc(word[i] || "")}</b>`,
    )
    .join("");
  $$(".tiles button").forEach((e, i) => (e.disabled = picks.includes(i)));
  $("#clueLine").textContent = won
    ? "拼对啦！ " + word + " · " + q.meaning
    : full
      ? "再听一遍，橙色的字母可以换个位置。"
      : "按顺序点字母，也可以用键盘。";
  $(".spelling").classList.toggle("won", won);
  for (const a of ["hintLetter", "undoLetter"])
    $("[data-act=" + a + "]").disabled =
      won || (a === "undoLetter" && !picks.length);
  $("[data-act=nextWord]").disabled = !won;
  if (won) {
    play(q.id);
    $("[data-act=nextWord]").focus();
  }
}
function typeTile(i) {
  if (i < 0 || spelling.won || spelling.picks.includes(i)) return;
  spelling.picks.push(i);
  drawLetters();
}
function hintLetter() {
  const { picks, letters, q } = spelling;
  let i = 0;
  while (i < picks.length && letters[picks[i]] === q.word[i]) i++;
  picks.splice(i);
  drawLetters();
  $("#clueLine").textContent =
    "第 " + (i + 1) + " 个字母是 " + q.word[i] + "，找一找它在哪里。";
}
document.addEventListener("keydown", (e) => {
  if (
    !dlg.open ||
    !$(".spelling") ||
    e.altKey ||
    e.metaKey ||
    e.ctrlKey ||
    spelling.won
  )
    return;
  if (e.key === "Backspace") {
    e.preventDefault();
    spelling.picks.pop();
    drawLetters();
  }
  if (/^[a-z]$/i.test(e.key)) {
    e.preventDefault();
    typeTile(
      spelling.letters.findIndex(
        (v, i) => v === e.key.toLowerCase() && !spelling.picks.includes(i),
      ),
    );
  }
});
function center() {
  const ts = tasks(),
    filters = {
      all: "全部",
      open: "待提交",
      done: "已提交",
      review: "专项复习",
      late: "已逾期",
      pending: "待点评",
    };
  const arr = ts.filter(
    (t) =>
      ({
        all: true,
        open: !done(t),
        done: done(t),
        review: !!t.sourceId,
        late: overdue(t),
        pending: done(t) && !t.comment,
      })[taskFilter],
  );
  return `<section><div class="row filters">${Object.entries(filters)
    .map(([v, n]) =>
      button(n, "filter", v, taskFilter === v ? "soft" : "plain"),
    )
    .join("")}</div>
 ${arr.map((t) => line(t)).join("") || empty("这里还没有任务。")}</section>`;
}
function roster() {
  return `<section>${head("班级成员 " + tag(students().length + " 人"), `<div class="row">${button("新建班级", "createClass", "", "outline") + button("添加学员", "add", "", "soft", "plus")}</div>`)}
 ${
   students()
     .map(
       (s) =>
         `<div class="line">${avatar(s)}<div class="grow"><b>${esc(s.name)}　${tag(s.grade || "年级待填", "muted")}</b><small>账号 ${esc(s.username)}　·　${esc(s.goal || "未填学习目标")}</small></div><span>已交 ${mine(s.id).filter(done).length} / ${mine(s.id).length}</span>${button("学习档案", "student", s.id, "soft")}</div>`,
     )
     .join("") || empty("这个班还没有学员，请先添加一个虚构账号。")
 }</section>`;
}
function analysisPage() {
  const ts = tasks();
  return (
    stats(ts) +
    `<p>${T ? "当前班级" : "本人"}全部已发布任务，含未到期。首次作答按非复习任务有效题次计算，复测单列。无样本显示 —。</p>${(T ? students() : [state.user]).map((s) => `<section>${head(esc(s.name), T ? button("学习档案 →", "student", s.id, "link") : tag("只对自己可见"))}${summary(s.id)}</section>`).join("") || empty("暂无学员")}`
  );
}
function summary(id) {
  const ts = mine(id),
    events = state.events.filter(
      (e) => e.studentId === id && e.lessonId === lesson.id,
    ),
    weak = errors(ts);
  const lines = new Set(
    events.filter((e) => e.kind === "read").map((e) => e.itemId),
  ).size;
  const listen = events.filter((e) => e.kind === "listen").length,
    played = Math.max(
      0,
      ...events.filter((e) => e.kind === "video").map((e) => e.seconds || 0),
    );
  const ret = ts.filter((t) => t.sourceId && done(t)),
    history = ts
      .filter((t) => done(t) && t.answers?.length)
      .sort((a, b) => Date.parse(a.submittedAt) - Date.parse(b.submittedAt));
  return `<p>已交 ${ts.filter(done).length}/${ts.length} 份　·　首次听写 ${rate(metric(ts, false, true))}　·　首次练习 ${rate(metric(ts, false, false))}　·　复测 ${rate(metric(ts, true, undefined))}</p>
 <div class="hint">本课自读标记 ${lines}/${lesson.lines.length} 句　·　示范听完 ${listen} 次　·　微课最远播至 ${Math.floor(played)} 秒<small>记录来自学习操作，无法据此判断理解程度。</small></div>
 <h3>作答轨迹</h3><div class="row">${
   history
     .slice(-6)
     .map((t) =>
       button(
         (t.sourceId ? "复测" : "首次") + " " + score(t),
         "detail",
         t.id,
         "soft",
       ),
     )
     .join("") || "暂无客观题记录"
 }</div>
 <h3>仍需巩固</h3>${weak.map((x) => `<div class="line"><div class="grow"><b>${esc(labelError(x))}</b><small>上次回答 ${esc(x.a.value)} · 累计错 ${x.n} 次</small></div>${button("查看原题", "detail", x.t.id, "link")}</div>`).join("") || empty("暂无最近仍答错的题目")}
 ${ret.length ? "<h3>复测对照</h3>" + ret.map((t) => `<div class="line"><div class="grow">${esc(t.title)}<small>来源 #${t.sourceId}　·　同一组错题从 0 / ${t.answers.length} 到 ${score(t)}</small></div>${button("查看对照", "detail", t.id, "link")}</div>`).join("") : ""}`;
}

function studentView(id) {
  activeKid = Number(id);
  const s = student(id);
  modal(
    s.name + " · 学习档案",
    `<div class="between"><div><b>${esc(s.grade)} · ${esc(lesson.book)} ${esc(lesson.level)}</b><small>目标　${esc(s.goal || "待补充")}</small></div>${button("编辑资料", "edit", id, "outline")}</div>
 <p>教师备注（仅教师可见）　${esc(s.note || "暂无沟通或干预记录")}</p>
 <div class="row">${button("单独布置", "publish", id)}${button("发留言", "message", id, "soft", "mail")}</div>
 ${summary(s.id)}<h3>全部任务</h3>${
   mine(s.id)
     .map((t) => line(t))
     .join("") || empty("暂无任务")
 }`,
    true,
  );
}
function editor(id) {
  const s = student(id);
  modal(
    s ? "编辑学员资料" : "添加学员",
    `<form id="profile" data-id="${id || ""}">${s ? "" : "<p>请使用虚构身份，仅供本机试课。</p>"}
 <div class="fields"><label>昵称<input required name="name" maxlength="30" value="${esc(s?.name)}"></label><label>年级<input required name="grade" maxlength="12" value="${esc(s?.grade || "三年级")}"></label></div>
 ${s ? "" : '<div class="fields"><label>学员账号<input name="username" required minlength="2" maxlength="50" pattern="[a-z0-9._@\\-]+" placeholder="小写字母或数字"></label><label>登录密码<input type="password" autocomplete="new-password" name="password" required minlength="6" placeholder="至少 6 位"></label></div>'}
 <label>学习目标<input name="goal" maxlength="160" value="${esc(s?.goal)}"></label><label>教师备注 · 可记录沟通日期和后续观察<textarea name="note" maxlength="450">${esc(s?.note)}</textarea></label><button class="primary">保存学员</button></form>`,
  );
}
function dueInput() {
  return `<label>截止时间（可选）<input type="datetime-local" name="dueAt"></label>`;
}
function publish(id = 0, mode = "mixed") {
  if (!students().length) {
    notice("请先在班级与学员中添加学员。");
    return;
  }
  const key = "teacher-" + state.user.id + "-" + cid;
  const draft =
    !id && sessionStorage.getItem(key)
      ? JSON.parse(sessionStorage.getItem(key))
      : null;
  if (draft) mode = draft.kind;
  modal(
    mode === "message" ? "请学员回复" : "发布学习任务",
    `<form id="publish"><div class="hint">${esc(lesson.book)} ${esc(lesson.level)} · ${esc(lesson.unit)} · ${esc(lesson.title)}（原创样课）</div>
 <label>任务类型<select name="kind" id="type">${Object.keys(kind).filter(k => k !== "voice").map(
     (k) =>
       `<option value="${k}" ${mode === k ? "selected" : ""}>${kind[k]}</option>`,
   )
   .join("")}</select></label>
 <label>${mode === "message" ? "留言内容" : "任务名称或学习要求"}<input required name="title" maxlength="100" value="${esc(draft?.title ?? (mode === "message" ? "" : lesson.title + " · " + kind[mode]))}"></label>
 <div id="pick"></div><div class="between"><b>发布给 · ${esc(state.classes.find((c) => c.id === cid)?.name)}</b>${button("全班", "all", "", "link")}</div>
 <div class="row">${students()
   .map(
     (s) =>
       `<label class="choice"><input type="checkbox" name="student" value="${s.id}" ${draft ? (draft.studentIds.includes(s.id) ? "checked" : "") : !id || s.id === +id ? "checked" : ""}>${esc(s.name)}</label>`,
   )
   .join("")}</div>
 ${dueInput()}<div class="row"><button class="primary">确认发布</button>${button("保存草稿", "draft", "", "outline")}${draft ? button("清除草稿", "clearDraft", "", "link") : ""}</div></form>`,
    true,
  );
  pick(mode, draft?.items);
  if (draft) {
    $("#publish [name=dueAt]").value = draft.dueAt;
    notice("已恢复这个班的本机草稿");
  }
}
function pick(mode, ids = undefined) {
  const arr = [
    ...(["dict", "mixed"].includes(mode) ? lesson.words : []),
    ...(["quiz", "mixed"].includes(mode) ? lesson.questions : []),
  ];
  $("#pick").innerHTML = arr.length
    ? `<details open><summary>选择题目 · ${arr.length} 项</summary><div class="row">${arr.map((q) => `<label class="choice"><input name="item" type="checkbox" value="${q.id}" ${!ids || ids.includes(q.id) ? "checked" : ""}>${esc(q.word || q.skill)}</label>`).join("")}</div></details>`
    : "";
}
function values(f) {
  const v = new FormData(f);
  return {
    lessonId: lesson.id,
    title: String(v.get("title")).trim(),
    kind: String(v.get("kind")),
    studentIds: v.getAll("student").map(Number),
    items: v.getAll("item"),
    dueAt: String(v.get("dueAt") || ""),
  };
}
function review(id) {
  const t = task(id),
    s = student(t.studentId);
  modal(
    "发布专项复习",
    `<form id="review" data-id="${id}"><p>仅发给 ${esc(s.name)}，提取这次提交中的全部错项。原成绩将保留。</p>
 <div class="row">${wrong(t)
   .map((a) => tag(labelError({ t, a }), "orange"))
   .join("")}</div>
 <label>复习要求<input required name="title" maxlength="100" value="再试一次 · ${esc(kind[t.kind])}"></label>${dueInput()}<button class="primary">发布复习</button></form>`,
  );
}
function detail(id) {
  const t = task(id),
    s = student(t.studentId),
    prior = task(t.sourceId),
    follow = tasks().filter((x) => x.sourceId === t.id);
  modal(
    t.title,
    `<div class="between"><b>${esc(s?.name)} · ${kind[t.kind]}</b>${badge(t)}</div>
 <p>任务 #${t.id}　${date(t.createdAt)} 发布　·　${done(t) ? date(t.submittedAt) + " 提交" : t.dueAt ? date(t.dueAt) + " 截止" : "无截止时间"}</p>
 ${prior ? button("查看来源 #" + prior.id + " · " + score(prior), "detail", prior.id, "soft") : ""}
 ${
   t.answers?.length
     ? `<h3>${prior ? "复测" : "首次"}答对 ${score(t)}</h3>${t.answers
         .map((a, i) => {
           const q = item(t, a.itemId),
             before = prior?.answers?.find((x) => x.itemId === a.itemId);
           return `<div class="item"><b>${i + 1}. ${esc(q.prompt || q.meaning)}</b>　${tag(a.correct ? "答对了" : "再练习", a.correct ? "" : "orange")}
 <p>${before ? "上次 " + esc(before.value) + " → " : ""}本次 ${esc(a.value)}　·　正确答案 <b>${esc(a.answer)}</b></p>
 ${q.word ? button("再听一遍", "play", q.id, "soft", "sound") : `<small>${esc(q.skill)}　${esc(q.explain)}</small>`}</div>`;
         })
         .join("")}`
     : ""
 }
 ${t.voice ? `<audio controls src="/api/voice/${id}?role=${role}"></audio>` : ""}${t.reply ? `<p>学员回复　${esc(t.reply)}</p>` : ""}
 ${!done(t) ? empty("等待学员完成任务。") : !t.answers?.length && !t.voice && !t.reply ? tag("学员自报完成") : ""}
 ${follow.map((x) => line(x)).join("")}
 ${T && wrong(t).length && !follow.some((x) => !done(x)) ? button("针对错项发布复习", "review", id, "primary", "flag") : ""}
 ${T && done(t) ? `<form id="feedback" data-id="${id}"><label>给学员的点评<textarea name="comment" required maxlength="350" placeholder="具体说说做得好的地方，下一步可以怎么练。">${esc(t.comment)}</textarea></label><button class="soft">保存并反馈</button></form>` : t.comment ? `<div class="hint">老师的话　${esc(t.comment)}</div>` : ""}`,
    true,
  );
}
function resources() {
  return `<div class="tools">${[
    ["单词卡", "cards", "star"],
    ["课文点读", "read", "sound"],
    ["看微课", "video", "play"],
  ]
    .map(([n, a, i]) => button(n, a, "", "soft", i))
    .join("")}</div>`;
}
function library() {
  return (
    hero() +
    `<section>${head("课时 01 · 公园里的接球练习", tag("原创内容"))}<p>${lesson.words.length} 个核心词　·　${lesson.lines.length} 句对话　·　${lesson.questions.length} 道小测题</p>${resources()}
 <h3>核心词汇</h3><div class="row">${lesson.words.map((w) => button(w.word + " · " + w.meaning, "play", w.id, "outline", "sound")).join("")}</div>
 ${T ? "<h3>课后题库</h3>" + lesson.questions.map((q) => `<details><summary>${esc(q.skill)} · ${esc(q.prompt)}</summary>${esc(q.answer)}　${esc(q.explain)}</details>`).join("") : ""}</section>
 <section><h2>补充资料</h2><p>未提供原版教材。${T ? "仅导入允许本班查看的测试资料，同类型文件会替换旧版，单个不超过 100 MB。" : ""}</p>${[
   "pdf",
   "mp3",
   "mp4",
 ]
   .map((x) => {
     const has = lesson.assets?.includes(x);
     return `<div class="line"><b class="grow">${{ pdf: "电子课本", mp3: "课堂音频", mp4: "课程视频" }[x]} · ${x.toUpperCase()}</b>${has ? button("打开", "asset", x, "soft") : tag("尚未导入", "muted")}
 ${T ? button(has ? "替换" : "导入", "import", x, "outline") : ""}</div>`;
   })
   .join("")}</section>`
  );
}
function media(path) {
  return path + "?role=" + role;
}
function asset(x) {
  const url = media("/api/assets/" + lesson.id + "/" + x);
  modal(
    "课堂资料",
    x === "pdf"
      ? `<a href="${url}" target="_blank" rel="noopener">单独打开 PDF ↗</a><iframe title="电子教材" src="${url}"></iframe>`
      : `<${x === "mp4" ? "video" : "audio"} src="${url}" controls></${x === "mp4" ? "video" : "audio"}>`,
    true,
  );
}
function logEvent(kind, itemId, seconds = 0) {
  if (!T)
    api("event", {
      kind,
      itemId,
      seconds: Math.floor(seconds),
      lessonId: lesson.id,
    }).catch((e) => notice(e.message));
}
function quiet() {
  if (playing) {
    playing.pause();
    playing.onended = null;
    playing = null;
  }
  $$(".sounding").forEach((el) => el.classList.remove("sounding"));
  const b = $("[data-act=narrate]");
  if (b) {
    b.setAttribute("aria-pressed", "false");
    b.textContent = "▶ 连续听读";
  }
}
function play(id, next = undefined) {
  quiet();
  const q = catalog(lesson).find((q) => q.id === id);
  if (!q?.audio) return notice("还没有这段音频");
  const a = (playing = new Audio(media(q.audio)));
  $$("dialog [data-act=play]")
    .filter((b) => b.dataset.id === id)
    .forEach((b) => b.classList.add("sounding"));
  a.onended = () => {
    if (playing !== a) return;
    logEvent(q.word ? "word" : "listen", id, a.duration);
    quiet();
    if (next) next();
  };
  a.play().catch(() => {
    if (playing === a) {
      quiet();
      notice("音频不可用，请检查样课资料");
    }
  });
}
function narrate(b) {
  if (b.getAttribute("aria-pressed") === "true") {
    quiet();
    return;
  }
  let index = 0;
  function speak() {
    if (!b.isConnected || !dlg.open || index >= lesson.lines.length) return;
    const q = lesson.lines[index++];
    play(q.id, speak);
    if (playing) {
      b.textContent = "■ 停止播放　" + index + " / " + lesson.lines.length;
      b.setAttribute("aria-pressed", "true");
      $(".sounding")?.scrollIntoView({ block: "nearest" });
    }
  }
  speak();
}
function read() {
  const seen = state.events
    .filter((e) => e.kind === "read" && e.lessonId === lesson.id)
    .map((e) => e.itemId);
  return (
    '<div class="listenTools"><button type="button" class="soft" data-act="narrate" aria-pressed="false">▶ 连续听读</button><small>点句子前的喇叭，可以单独听。</small></div>' +
    lesson.lines
      .map(
        (
          q,
          i,
        ) => `<div class="item"><div class="row">${button(String(i + 1), "play", q.id, "soft", "sound")}<b class="grow">${esc(q.text)}</b></div>
 <div class="between"><details><summary>中文提示</summary>${esc(q.zh)}</details>${!T ? button(seen.includes(q.id) ? "已读 ✓" : "我读过了", "seen", q.id, "link") : ""}</div></div>`,
      )
      .join("")
  );
}
function cards(i) {
  if (!lesson.words.length) return notice("本课还没有词卡");
  page = (i + lesson.words.length) % lesson.words.length;
  const q = lesson.words[page];
  modal(
    "翻翻单词卡　" + (page + 1) + " / " + lesson.words.length,
    `<button class="flipCard" data-act="flip" aria-pressed="false"><span class="front">${esc(q.word)}<small>点一下，翻到背面</small></span><span class="reverse">${esc(q.meaning)}<small>点一下，再读一遍</small></span></button><div class="between">${button("上一张", "cards", String(page - 1), "outline")}${button("听发音", "play", q.id, "soft", "sound")}${button("下一张", "cards", String(page + 1))}</div>`,
  );
}
function video() {
  return lesson.video
    ? `<video id="film" controls playsinline src="${media(lesson.video)}"></video><small id="mediaInfo">原创讲解 · 英文合成语音</small>`
    : empty("暂无视频");
}
function bindVideo() {
  let v = $("#film");
  if (!v) return;
  let last = 0;
  v.onerror = () => {
    $("#mediaInfo").textContent = "视频暂不可用，请检查本地素材。";
  };
  const tick = () => {
    if (v.currentTime > last) {
      last = v.currentTime;
      logEvent("video", lesson.id, last);
    }
  };
  v.ontimeupdate = () => {
    if (v.currentTime - last >= 5) tick();
  };
  v.onpause = tick;
  v.onended = tick;
}
function formAnswers() {
  let f = $("#attempt");
  if (!activeTask || !f) return;
  const v = new FormData(f);
  return {
    taskId: activeTask.id,
    answers: activeTask.items
      .filter((i) => v.has(i) && String(v.get(i)).trim())
      .map((i) => ({ itemId: i, value: String(v.get(i)) })),
    reply: String(v.get("reply") || ""),
  };
}
function saveProgress() {
  if (
    !activeTask ||
    !["mixed", "dict", "quiz", "message"].includes(activeTask.kind)
  )
    return;
  const p = formAnswers();
  if (!p) return;
  queue = queue
    .then(() => api("progress", p))
    .then(() => {
      if (activeTask?.id === p.taskId && $("#saved"))
        $("#saved").textContent = "草稿已保存";
    })
    .catch((e) => notice("草稿未保存 · " + e.message));
}
function attempt(id) {
  const t = (activeTask = task(id));
  lesson = state.history?.[t.contentVersion] || lessonBy(t.lessonId);
  const draft = t.draft || {};
  const qs = t.items
    .map((i, j) => {
      const q = item(t, i),
        v = draft.answers?.find((a) => a.itemId === i)?.value;
      return `<fieldset><legend>${j + 1}　${esc(q.prompt || "听一听，拼出单词")}</legend>${q.word ? `<div class="row">${button("播放", "play", i, "soft", "sound")}<input class="grow" aria-label="单词 ${j + 1}" name="${i}" value="${esc(v)}" required maxlength="70" pattern=".*\\S.*" autocomplete="off" spellcheck="false" autocapitalize="none" placeholder="写下听到的单词"></div>` : q.options?.map((o) => `<label class="answer"><input type="radio" name="${i}" value="${esc(o)}" ${o === v ? "checked" : ""} required>${esc(o)}</label>`).join("") || ""}</fieldset>`;
    })
    .join("");
  const body =
    {
      read: read(),
      video: video(),
      voice:
        read() +
        `<div class="hint">仅限成人模拟体验。录音保存在本机，最长 60 秒。</div>${button("开始录音", "record", "", "soft", "mic")}<div id="take"></div>`,
      message: `<label>回复老师<textarea name="reply" maxlength="350" required>${esc(draft.reply)}</textarea></label>`,
    }[t.kind] ||
    `<details><summary>回看本课对话</summary>${read()}</details>${qs}`;
  modal(
    t.title,
    `<form id="attempt">${body}${t.kind === "voice" ? "" : `<div class="between submit"><small id="saved">${["read", "video"].includes(t.kind) ? "由你确认完成" : "自动保存草稿"}</small><button class="primary">${["read", "video"].includes(t.kind) ? "我已完成" : "提交作业"}</button></div>`}</form>`,
    true,
  );
  const fields = $$("#attempt fieldset");
  function report() {
    const num = fields.filter(
      (f) =>
        f.querySelector("input:checked") ||
        f.querySelector("input:not([type=radio])")?.value.trim(),
    ).length;
    if (fields.length)
      $("#countDone").textContent = "已答 " + num + " / " + fields.length;
  }
  if (fields.length) {
    $(".submit").insertAdjacentHTML(
      "afterbegin",
      '<b id="countDone" aria-live="polite"></b>',
    );
    report();
  }
  $("#attempt").oninput = () => {
    report();
    clearTimeout(saveTimer);
    saveTimer = setTimeout(saveProgress, 450);
  };
  bindVideo();
}
async function record(b) {
  if (rec?.state === "recording") {
    rec.stop();
    return;
  }
  if (
    !navigator.mediaDevices?.getUserMedia ||
    !window.MediaRecorder ||
    !MediaRecorder.isTypeSupported("audio/webm")
  )
    throw Error("请使用本机 Edge 或 Chrome 录音");
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  if (!b.isConnected) {
    stream.getTracks().forEach((t) => t.stop());
    return;
  }
  stop();
  let r = (rec = new MediaRecorder(stream, { mimeType: "audio/webm" }));
  b.textContent = "停止录音";
  $("#take").innerHTML = "";
  r.ondataavailable = (e) => {
    stream.getTracks().forEach((t) => t.stop());
    if (!b.isConnected || rec !== r) return;
    b.textContent = "重新录制";
    clip = URL.createObjectURL(e.data);
    $("#take").innerHTML =
      `<audio controls src="${clip}"></audio>${button("提交录音", "uploadVoice")}`;
  };
  r.start();
  recTimer = setTimeout(() => {
    if (r.state === "recording") r.stop();
  }, 60000);
}

async function signIn(username, password) {
  const r = await api("login", { username, password });
  if (r.user.role !== role) throw Error("请在对应角色的登录页进入。");
  await refresh();
}
function draftKey() {
  return "teacher-" + state.user.id + "-" + cid;
}
async function finish(id) {
  activeTask = null;
  close();
  await refresh();
  detail(id);
  notice("已提交，老师可以查看啦！");
}
async function action(b) {
  const { act: a, id } = b.dataset;
  if (["add", "edit", "createClass", "import", "record", "uploadVoice"].includes(a)) return notice("本演示使用预置样课和虚构角色。");
  switch (a) {
    case "close":
      close();
      await queue;
      return refresh();
    case "demo":
      return signIn(id);
    case "out":
      await api("logout", {});
      return login();
    case "refresh":
      await refresh();
      return notice("已同步最新数据");
    case "nav":
      section = id;
      taskFilter = "all";
      render();
      window.scrollTo(0, 0);
      return;
    case "filter":
      taskFilter = id;
      return render();
    case "createClass":
      return modal(
        "新建班级",
        '<form id="newClass"><label>班级名称<input name="name" maxlength="40" placeholder="例如 周三阅读班" required></label><button class="primary">创建班级</button></form>',
      );
    case "add":
    case "edit":
      return editor(id);
    case "student":
      return studentView(id);
    case "publish":
      return publish(+id);
    case "message":
      return publish(+id, "message");
    case "all":
      return $$("#publish [name=student]").forEach((el) => (el.checked = true));
    case "draft":
      sessionStorage.setItem(draftKey(), JSON.stringify(values($("#publish"))));
      close();
      return notice("草稿已保存在本标签页，再次发布时可继续");
    case "clearDraft":
      sessionStorage.removeItem(draftKey());
      return publish();
    case "detail":
      return detail(id);
    case "review":
      return review(id);
    case "do":
      await queue;
      await refresh();
      return done(task(id)) ? detail(id) : attempt(id);
    case "play":
      return play(id);
    case "seen":
      await api("event", {
        kind: "read",
        itemId: id,
        seconds: 0,
        lessonId: lesson.id,
      });
      b.textContent = "已读 ✓";
      b.closest(".item")?.classList.add("readDone");
      b.disabled = true;
      return;
    case "cards":
      return cards(+id);
    case "spell":
      return spellingStart();
    case "letter":
      return typeTile(+id);
    case "hintLetter":
      return hintLetter();
    case "undoLetter":
      spelling.picks.pop();
      return drawLetters();
    case "nextWord":
      if (!spelling.won) return;
      if (spelling.index + 1 < lesson.words.length)
        return spellingStart(spelling.index + 1);
      return modal(
        "风车又转起来啦！",
        `<div class="trophy"><img src="./fox.webp" alt=""><h2>${lesson.words.length} 个单词都拼好啦！</h2><p>这次是自由练习，没有提交作业。</p>${button("再玩一遍", "spell", "", "soft")} ${button("回到课堂", "close")}</div>`,
      );
    case "passport":
      await refresh();
      return passport();
    case "greet": {
      const messages = [
        "Hi, " + state.user.name + "! 点点海里的小鲸鱼，它会说英语。",
        "找到我的小船了吗？点一下，看看你拿到了哪些印章！",
        "点树屋里的小书，听完一句再试着自己读。",
      ];
      const line = $("#foxLine");
      if (
        line &&
        line.parentElement.querySelector("h2").textContent.includes("悄悄话")
      )
        line.textContent = messages[foxMessage++ % messages.length];
      else notice(messages[foxMessage++ % messages.length]);
      return;
    }
    case "whale": {
      if (!lesson.words.length) return;
      const w = lesson.words[foxMessage++ % lesson.words.length];
      b.querySelector("span").textContent = w.word;
      play(w.id);
      clearTimeout(whaleTimer);
      whaleTimer = setTimeout(() => {
        b.querySelector("span").textContent = "";
      }, 3600);
      return;
    }
    case "flip": {
      const face = b.getAttribute("aria-pressed") === "true";
      b.setAttribute("aria-pressed", String(!face));
      return;
    }
    case "narrate":
      return narrate(b);
    case "island":
      return modal("小岛课堂", island(), true);
    case "room":
      return modal(
        lesson.title,
        `<div class="between">${button("全屏", "fullscreen", "", "soft")}${button("随机点名", "roll", "", "outline")}<b id="picked"></b>${button("小岛课堂", "island", "", "soft", "star")}${button("播放微课", "video", "", "soft", "play")}</div>${read()}`,
        true,
      );
    case "fullscreen":
      return document.fullscreenElement
        ? document.exitFullscreen()
        : dlg.requestFullscreen();
    case "roll":
      $("#picked").textContent =
        students()[Math.floor(Math.random() * students().length)]?.name ||
        "暂无学员";
      return;
    case "read":
      return modal("树屋听读 · Listen & read", read(), true);
    case "video":
      modal("视频微课", video(), true);
      return bindVideo();
    case "asset":
      return asset(id);
    case "import":
      return modal(
        "导入 " + id.toUpperCase(),
        `<form id="asset" data-id="${id}"><label>选择文件<input type="file" name="asset" accept=".${id}" required></label><label class="choice"><input type="checkbox" required>我确认有权向所有演示班展示此文件，并同意替换本课同类型文件。</label><button class="primary">确认导入</button></form>`,
      );
    case "record":
      return record(b);
    case "uploadVoice": {
      let key = activeTask.id;
      await api("voice/" + key, await (await fetch(clip)).blob());
      return finish(key);
    }
  }
}
async function submit(f) {
  const data = Object.fromEntries(new FormData(f)),
    id = +f.dataset.id;
  let msg = "已保存";
  switch (f.id) {
    case "login":
      return signIn(data.username, data.password);
    case "newClass":
      await api("classes", data);
      cid = null;
      close();
      await refresh();
      cid =
        state.classes.find((c) => c.name === String(data.name).trim())?.id ||
        cid;
      render();
      return notice("班级已创建");
    case "profile":
      await api(id ? "profile" : "students", {
        ...data,
        ...(id ? { studentId: id } : { classId: cid }),
      });
      break;
    case "publish": {
      const p = values(f);
      if (!p.studentIds.length) throw Error("请选择学员");
      if (["quiz", "mixed", "dict"].includes(p.kind) && !p.items.length)
        throw Error("请至少选择一题");
      if (
        p.kind === "mixed" &&
        (!lesson.words.some((q) => p.items.includes(q.id)) ||
          !lesson.questions.some((q) => p.items.includes(q.id)))
      )
        throw Error("综合练习需要同时选择听写与选择题");
      if (p.dueAt) p.dueAt = new Date(p.dueAt).toISOString();
      if (!p.items.length) delete p.items;
      await api("tasks", p);
      sessionStorage.removeItem(draftKey());
      msg = "成功发布给 " + p.studentIds.length + " 位学员";
      break;
    }
    case "review": {
      const t = task(id);
      await api("tasks", {
        sourceId: id,
        kind: t.kind,
        lessonId: t.lessonId,
        title: data.title,
        studentIds: [t.studentId],
        dueAt: data.dueAt ? new Date(String(data.dueAt)).toISOString() : "",
      });
      msg = "复习任务已发给 " + student(t.studentId).name;
      break;
    }
    case "feedback":
      await api("feedback", { taskId: id, comment: data.comment });
      msg = "反馈已送达";
      break;
    case "asset":
      if (!(data.asset instanceof File)) throw Error("请选择文件");
      if (data.asset.size > 100 * 1024 ** 2) throw Error("文件不能超过 100 MB");
      await api("assets/" + lesson.id + "/" + f.dataset.id, data.asset);
      msg = "已导入";
      break;
    case "attempt": {
      clearTimeout(saveTimer);
      const p = formAnswers();
      await queue;
      await api(
        "submit",
        ["read", "video"].includes(activeTask.kind)
          ? { taskId: p.taskId }
          : activeTask.kind === "message"
            ? { taskId: p.taskId, reply: p.reply }
            : { taskId: p.taskId, answers: p.answers },
      );
      return finish(p.taskId);
    }
  }
  close();
  await refresh();
  notice(msg);
}
async function run(b, fn) {
  try {
    if (b) b.disabled = true;
    await fn();
  } catch (e) {
    notice(e.message || "请检查输入后重试");
  } finally {
    if (
      b?.isConnected &&
      !["letter", "undoLetter", "seen"].includes(b.dataset.act)
    )
      b.disabled = false;
    if (
      b?.isConnected &&
      b.dataset.act === "seen" &&
      !b.textContent.includes("✓")
    )
      b.disabled = false;
  }
}
document.addEventListener("click", (e) => {
  if (!(e.target instanceof Element)) return;
  let b = e.target.closest("[data-act]");
  if (b) run(b, () => action(b));
});
document.addEventListener("submit", (e) => {
  e.preventDefault();
  run(e.submitter, () => submit(e.target));
});
document.addEventListener("change", (e) => {
  if (!(e.target instanceof HTMLSelectElement)) return;
  if (e.target.id === "class") {
    cid = +e.target.value;
    render();
  }
  if (e.target.id === "type") {
    const k = e.target.value;
    pick(k);
    $("#publish [name=title]").value =
      k === "message" ? "" : lesson.title + " · " + kind[k];
  }
});
window.addEventListener("focus", () => {
  if (state && !dlg.open) refresh().catch((e) => notice(e.message));
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden) saveProgress();
});
window.addEventListener("pagehide", () => {
  if (activeTask) {
    const p = formAnswers();
    if (p && (p.answers.length || p.reply))
      fetch("/api/progress", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-studio-role": role },
        body: JSON.stringify(p),
        keepalive: true,
      }).catch(() => {});
  }
});
refresh().catch((e) => {
  if (!$("#login")) {
    login();
    if (e.message !== "请选择一个演示角色") notice(e.message);
  }
});
