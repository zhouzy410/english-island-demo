function grade(lesson, items, rows) {
  const check = (ok) => {
    if (!ok) throw Object.assign(new Error("请检查题目和答案"), { code: 400 });
  };
  check(
    Array.isArray(items) &&
      items.length &&
      new Set(items).size === items.length &&
      Array.isArray(rows) &&
      rows.length === items.length,
  );
  const bank = new Map(
    [...lesson.words, ...lesson.questions].map((x) => [x.id, x]),
  );
  const responses = new Map();
  for (const row of rows) {
    check(
      row &&
        !responses.has(row.itemId) &&
        typeof row.value === "string" &&
        row.value.trim() &&
        row.value.length <= 100,
    );
    responses.set(row.itemId, row.value);
  }
  return items.map((itemId) => {
    const item = bank.get(itemId);
    check(item && responses.has(itemId));
    const raw = responses.get(itemId),
      quiz = Array.isArray(item.options);
    if (quiz) check(item.options.includes(raw));
    const value = quiz ? raw : raw.trim(),
      answer = quiz ? item.answer : item.word;
    const correct = quiz
      ? value === answer
      : value.toLowerCase() === answer.trim().toLowerCase();
    return { itemId, value, answer, correct };
  });
}


"use strict";
(() => {
  const realFetch = window.fetch.bind(window);
  const lessonReady = realFetch("./sample-lesson.json").then(response => {
    if (!response.ok) throw Error("样课暂时无法加载，请刷新重试");
    return response.json();
  }).then(data => data.lessons[0]);

  const key = "english-island-demo-v1";
  const classInfo = [{id: 1, name: "向日葵班"}];
  const teacher = {id: 1, name: "林老师", username: "teacher", role: "teacher"};
  const kids = ["Emma", "Leo", "Lily"].map((name, i) => ({
    id: i + 2, name, username: name.toLowerCase(), role: "student",
    classId: 1, grade: "三年级", goal: "学会用英语说出过去的经历", note: "虚构演示档案",
  }));
  const taskKinds = ["dict", "quiz", "read", "mixed"];
  const titles = ["公园里的五个词", "故事里的过去时", "听一听，读一读", "接球大挑战"];
  const now = () => new Date().toISOString();
  const json = (data, status = 200) => new Response(JSON.stringify(data), {
    status, headers: {"Content-Type": "application/json; charset=utf-8"},
  });
  const requireDemo = (ok, message = "请检查任务和答案", code = 400) => {
    if (!ok) throw Object.assign(Error(message), {code});
  };
  function itemsFor(lesson, kind) {
    const words = lesson.words.map(word => word.id);
    const questions = lesson.questions.map(question => question.id);
    return {
      dict: words, quiz: questions, mixed: [...words, ...questions],
      read: lesson.lines.map(line => line.id), video: [], message: [],
    }[kind];
  }
  function makeTask(id, studentId, lesson, kind, title, items, dueAt, sourceId) {
    return {
      id, studentId, lessonId: lesson.id, contentVersion: "sample-v1", kind, title,
      items, dueAt: dueAt || null, sourceId: sourceId || null, createdAt: now(),
      status: "open", answers: [], draft: null, voice: false,
    };
  }
  function seed(lesson) {
    const tasks = taskKinds.flatMap((kind, i) => kids.map((kid, j) => {
      const items = itemsFor(lesson, kind);
      const task = makeTask(i * kids.length + j + 1, kid.id, lesson, kind, titles[i], items);
      if (kind === "dict" || (kind === "quiz" && j > 0)) {
        const bank = kind === "dict" ? lesson.words : lesson.questions;
        const rows = bank.map((entry, index) => ({
          itemId: entry.id,
          value: kind === "dict" && j === 0 && index === 1 ? "bal" : entry.word ?? entry.answer,
        }));
        Object.assign(task, {status: "done", submittedAt: now(), answers: grade(lesson, items, rows)});
      }
      return task;
    }));
    return {tasks, events: []};
  }
  function load(lesson) {
    const stored = localStorage.getItem(key);
    return stored ? JSON.parse(stored) : seed(lesson);
  }
  function login(channel, body) {
    const person = [teacher, ...kids].find(user => user.username === body.username && user.role === channel);
    requireDemo(person, "请选择页面上的虚构角色", 400);
    localStorage.setItem(key + "-" + channel, person.username);
    return json({ok: true, user: person});
  }
  function saveAssignment(db, lesson, user, body, draft) {
    const task = db.tasks.find(entry => entry.id === body.taskId && entry.studentId === user.id);
    requireDemo(task && task.status === "open", "这份作业已提交或无法打开");
    const answers = body.answers || [];
    const reply = String(body.reply || "").trim().slice(0, 450);
    if (draft) {
      task.draft = {answers, reply};
      return;
    }
    requireDemo(task.kind !== "message" || reply, "请填写回复");
    const graded = ["quiz", "dict", "mixed"].includes(task.kind);
    Object.assign(task, {
      draft: null, status: "done", submittedAt: now(),
      answers: graded ? grade(lesson, task.items, answers) : [], reply,
    });
  }
  function publish(db, lesson, body) {
    const allowed = itemsFor(lesson, body.kind);
    requireDemo(allowed, "请选择演示支持的任务类型");
    requireDemo(typeof body.title === "string" && body.title.trim() && body.title.length <= 100);
    requireDemo(Array.isArray(body.studentIds) && body.studentIds.length && body.studentIds.every(id => kids.some(kid => kid.id === id)));
    const source = db.tasks.find(task => task.id === body.sourceId);
    const items = source ? source.answers.filter(answer => !answer.correct).map(answer => answer.itemId) : body.items || allowed;
    requireDemo(Array.isArray(items) && items.every(id => allowed.includes(id)) && (!allowed.length || items.length));
    requireDemo(!body.sourceId || (source && body.studentIds.length === 1 && body.studentIds[0] === source.studentId && source.kind === body.kind));
    requireDemo(!source || !db.tasks.some(task => task.sourceId === source.id && task.status === "open"), "已有待完成的专项复习");
    let next = Math.max(0, ...db.tasks.map(task => task.id)) + 1;
    for (const id of new Set(body.studentIds)) {
      db.tasks.push(makeTask(next++, id, lesson, body.kind, body.title.trim(), items, body.dueAt, source?.id));
    }
  }

  window.fetch = async (input, options = {}) => {
    if (typeof input !== "string" || !input.startsWith("/api/")) return realFetch(input, options);
    try {
      const route = input.slice(5);
      const channel = new Headers(options.headers).get("x-studio-role");
      const body = typeof options.body === "string" ? JSON.parse(options.body) : {};
      const isTeacher = channel === "teacher";
      const user = [teacher, ...kids].find(person => person.username === localStorage.getItem(key + "-" + channel) && person.role === channel);
      if (route === "login") return login(channel, body);
      requireDemo(user, "请选择一个演示角色", 401);
      if (route === "logout") {
        localStorage.removeItem(key + "-" + channel);
        return json({ok: true});
      }
      const lesson = await lessonReady;
      const db = load(lesson);
      if (route === "state") {
        const visible = entry => isTeacher || entry.studentId === user.id;
        const sample = {...lesson, assets: []};
        return json({
          user, classes: classInfo, students: isTeacher ? kids : [user],
          tasks: db.tasks.filter(visible), events: db.events.filter(visible),
          lessons: [sample], history: {"sample-v1": sample},
        });
      }
      if (!isTeacher && route === "event") {
        db.events.unshift({...body, studentId: user.id, at: now()});
        db.events = db.events.slice(0, 1000);
      } else if (!isTeacher && ["submit", "progress"].includes(route)) {
        saveAssignment(db, lesson, user, body, route === "progress");
      } else if (isTeacher && route === "tasks") {
        publish(db, lesson, body);
      } else if (isTeacher && route === "feedback") {
        const task = db.tasks.find(entry => entry.id === body.taskId && entry.status === "done");
        requireDemo(task && typeof body.comment === "string");
        task.comment = body.comment.trim().slice(0, 350);
      } else {
        return json({error: "公开演示请使用预置的样课和角色"}, 403);
      }
      localStorage.setItem(key, JSON.stringify(db));
      return json({ok: true});
    } catch (error) {
      return json({error: error.message || "暂时无法保存，请刷新后重试"}, error.code || 400);
    }
  };
})();

