(function (root) {
  'use strict';
  const TOTAL = 120;
  const MODES = ['hands-on', 'simulation', 'reading', 'discussion'];
  const HELP = ['documentation', 'solo', 'ai', 'mentor'];
  const blankEntry = () => ({prediction: '', notes: '', resource: '', minutes: 0, mode: 'reading', assistance: 'documentation', learned: false, practiced: false, answers: {}, completedAt: null, updatedAt: null});
  const initial = () => ({version: 1, cursor: 0, entries: {}, visits: []});
  const validDay = n => Number.isInteger(n) && n >= 0 && n < TOTAL;
  const copy = value => JSON.parse(JSON.stringify(value));
  function entry(state, day) { return state.entries['d' + day] || blankEntry(); }
  function update(state, day, patch, now = new Date().toISOString()) {
    if (!validDay(day)) throw new Error('Invalid mission.');
    const next = copy(state);
    next.entries['d' + day] = {...entry(next, day), ...patch, updatedAt: now};
    return next;
  }
  function answer(state, day, key, choice, now) {
    if (!/^w(?:[0-9]|1[0-9]|2[0-3])q[01]$/.test(key) || !Number.isInteger(choice) || choice < 0 || choice > 2) throw new Error('Invalid answer.');
    const item = entry(state, day);
    const old = item.answers[key];
    return update(state, day, {answers: {...item.answers, [key]: {first: old ? old.first : choice, latest: choice, attempts: old ? old.attempts + 1 : 1}}}, now);
  }
  // Today's check, plus one retrieval question from a module met earlier. `order` (unit indices in path order) decides what "earlier" means.
  function questions(day, units, order) {
    const week = Math.floor(day / 5), weekday = day % 5;
    const seq = order || units.map((_, i) => i), at = seq.indexOf(week);
    const refs = [[week, weekday % 2]];
    if (weekday === 4) refs.push([week, 1]);
    if (at > 0) refs.push([seq[Math.max(0, at - (weekday % Math.min(at, 4) + 1))], (weekday + week) % 2]);
    return refs.map(([w, n]) => ({...units[w].questions[n], key: 'w' + w + 'q' + n, review: w !== week, topic: units[w].title}));
  }
  function finish(state, day, required, now = new Date().toISOString()) {
    const item = entry(state, day), errors = [];
    if (!item.learned) errors.push('Mark the lesson reviewed.');
    if (!item.practiced) errors.push('Record that you attempted the practice task.');
    if (required.some(q => !item.answers[q.key])) errors.push('Attempt each short-check question. Mistakes are welcome.');
    if (item.notes.trim().length < 10) errors.push('Write a short learning note (at least 10 characters).');
    if (errors.length) return {state, errors};
    return {state: update(state, day, {completedAt: item.completedAt || now}, now), errors: []};
  }
  // The next unfinished mission after `from`, following `order` (day indices in path order) when given.
  function nextDay(state, from = state.cursor, order) {
    const seq = order || Array.from({length: TOTAL}, (_, i) => i), at = Math.max(0, seq.indexOf(from));
    for (let offset = 1; offset <= TOTAL; offset++) {
      const day = seq[(at + offset) % TOTAL];
      if (!entry(state, day).completedAt) return day;
    }
    return from;
  }
  function localDate(date = new Date()) {
    return date.getFullYear() + '-' + String(date.getMonth() + 1).padStart(2, '0') + '-' + String(date.getDate()).padStart(2, '0');
  }
  function visit(state, date = localDate()) {
    if (state.visits.includes(date)) return state;
    return {...state, visits: [...state.visits, date].slice(-730)};
  }
  function stats(state, units) {
    const result = {done: 0, minutes: 0, questions: 0, firstCorrect: 0, notes: 0, handsOn: 0};
    for (const item of Object.values(state.entries)) {
      if (item.completedAt) result.done++;
      result.minutes += item.minutes;
      if (item.notes.trim()) result.notes++;
      if (item.practiced && item.mode === 'hands-on') result.handsOn++;
      for (const [key, value] of Object.entries(item.answers)) {
        const match = key.match(/^w(\d+)q([01])$/);
        const q = match && units[Number(match[1])]?.questions[Number(match[2])];
        if (q) { result.questions++; if (value.first === q.answer) result.firstCorrect++; }
      }
    }
    return result;
  }
  function parse(raw) {
    const data = typeof raw === 'string' ? JSON.parse(raw) : raw;
    const object = v => !!v && typeof v === 'object' && !Array.isArray(v);
    const invalid = () => { throw new Error('This is not a supported StaffQuest notebook backup.'); };
    if (!object(data) || data.version !== 1 || !validDay(data.cursor) || !object(data.entries) || !Array.isArray(data.visits) || data.visits.length > 730) invalid();
    const result = initial(); result.cursor = data.cursor;
    for (const date of data.visits) {
      if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(Date.parse(date))) invalid();
      if (!result.visits.includes(date)) result.visits.push(date);
    }
    for (const [key, value] of Object.entries(data.entries)) {
      if (!/^d(?:0|[1-9]\d{0,2})$/.test(key) || !validDay(Number(key.slice(1))) || !object(value)) invalid();
      const item = blankEntry();
      for (const name of ['prediction', 'notes', 'resource']) {
        if (typeof value[name] !== 'string' || value[name].length > 16000) invalid();
        item[name] = value[name];
      }
      if (!Number.isInteger(value.minutes) || value.minutes < 0 || value.minutes > 1440 || !MODES.includes(value.mode) || !HELP.includes(value.assistance) || typeof value.learned !== 'boolean' || typeof value.practiced !== 'boolean' || !object(value.answers)) invalid();
      for (const name of ['minutes', 'mode', 'assistance', 'learned', 'practiced']) item[name] = value[name];
      for (const name of ['completedAt', 'updatedAt']) {
        if (value[name] !== null && (typeof value[name] !== 'string' || !Number.isFinite(Date.parse(value[name])))) invalid();
        item[name] = value[name];
      }
      for (const [qKey, valueAnswer] of Object.entries(value.answers)) {
        if (!/^w(?:[0-9]|1[0-9]|2[0-3])q[01]$/.test(qKey) || !object(valueAnswer) || ![valueAnswer.first, valueAnswer.latest].every(v => Number.isInteger(v) && v >= 0 && v <= 2) || !Number.isSafeInteger(valueAnswer.attempts) || valueAnswer.attempts < 1 || valueAnswer.attempts > 100000) invalid();
        item.answers[qKey] = {first: valueAnswer.first, latest: valueAnswer.latest, attempts: valueAnswer.attempts};
      }
      result.entries[key] = item;
    }
    return result;
  }
  function load(storage) {
    try { const raw = storage.getItem('staffquest.daily.v1'); return {state: raw ? parse(raw) : initial(), error: null}; }
    catch { return {state: initial(), error: 'Your saved notebook could not be read. It has not been overwritten. Export any available backup before replacing it.'}; }
  }
  function save(storage, state) {
    try { storage.setItem('staffquest.daily.v1', JSON.stringify(state)); return true; } catch { return false; }
  }
  root.SQModel = {TOTAL, MODES, HELP, initial, entry, update, answer, questions, finish, nextDay, localDate, visit, stats, parse, load, save};
})(globalThis);
