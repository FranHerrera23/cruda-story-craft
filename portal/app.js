(() => {
  // Production: the server embeds only the accounts this person may see.
  const P = window.PORTAL; // { viewer, team, account, key, api }
  const ACC = window.PORTAL_ACCOUNTS;
  let events = [];
  let salesQuery = "";
  let salesMeetingOpen = false;
  let salesFilter = "meetings", salesId = "", salesBrowsing = false;
  let salesLoaded = false, salesLoadError = false, salesSaving = false;
  const salesEdits = new Map();
  const contentFilters = new Map();
  const reduced = () => window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const viewer = P.viewer;
  let acct = P.team ? Object.keys(ACC)[0] : P.account, route = P.team ? "studio" : (location.hash === "#sales" && ACC[P.account]?.items.some(i=>i.sales) ? "ch:Sales" : "overview"), queue = [], toastTimer = null, skipAnim = false;
  if (!P.team && location.hash !== "#sales") {
    try {
      const initial = decodeURIComponent(location.hash.slice(1));
      const revised = ACC[acct]?.items.find(it => [it.historyItemId, ...(it.historyItemIds || [])].some(id => id && initial === "item:" + id));
      if (revised) route = "item:" + revised.id;
      const knownItem = ACC[acct]?.items.some(it => initial === "item:" + it.id);
      if (knownItem || ["overview","ch:Instagram","ch:IG Reels","ch:LinkedIn","ch:Website","ch:Sales"].includes(initial)) route = initial;
    } catch {}
  }
  const api = (method, body) => fetch(P.api + "?k=" + encodeURIComponent(P.key), { method, headers: { "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined, cache: "no-store" }).then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json(); });
  const root = document.getElementById("root");

  /* ── helpers */
  const A = () => ACC[acct];
  const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const D = (iso) => new Date(iso.length === 10 ? iso + "T12:00:00" : iso);
  const fmt = (iso, o) => (iso ? D(iso).toLocaleDateString("en-US", o) : "");
  const fmtT = (iso) => new Date(iso).toLocaleString("en-US", { timeZone: "America/New_York", year: "numeric", month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZoneName: "short" });
  const isoDay = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const TODAY = isoDay(new Date());
  const TOMORROW = isoDay(new Date(Date.now() + 864e5));
  const day = (iso, long) => (iso === TODAY ? "Today" : iso === TOMORROW ? "Tomorrow" : fmt(iso, long ? { weekday: "long", month: "long", day: "numeric" } : { weekday: "short", month: "short", day: "numeric" }));
  const team = () => !!P.team;
  const isClient = (o) => A().clients.includes(o);
  const ORDER = () => Object.keys(A().channels);
  const navChannel = c => A().reviewHub ? (c === "X" ? "LinkedIn" : ["Newsletter","Hull Notes"].includes(c) ? "Website" : c) : c;
  const chLabel = (c) => A().reviewHub && c === "Instagram" ? "Carousels" : (A().channels[c] && A().channels[c].label) || c;
  const words = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];
  const w = (n) => words[n] || String(n);
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const plural = (n, a, b) => (n === 1 ? a : b);
  const CHECK = `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 8.5l3 3 6-7"/></svg>`;
  const CHEV = `<svg class="chev" viewBox="0 0 8 14" aria-hidden="true"><path d="M1 1l6 6-6 6"/></svg>`;

  /* ── state */
  function items() {
    return A().items.map((it) => {
      if (it.sales && it.recordType === "Person") {
        const history = events.filter(e => e.acct === acct && e.itemId === it.id && ["sales","handoff"].includes(e.kind));
        return salesReview(it, history);
      }
      let c = { ...it };
      if (it.captionSource) {
        const source = events.find(e => e.acct === acct && e.itemId === it.historyItemId && e.id === it.captionSource && e.kind === "changes" && e.who === "Ryan");
        const caption = source?.text?.split(/please use this caption:\s*/i).at(-1).trim().match(/^[\s\S]*?^#m2develop[ \t]*$/m)?.[0]?.trim();
        if (!caption?.endsWith("#m2develop")) return { ...c, status: "On hold", owner: "Fran" };
        c.caption = caption;
      }
      for (const e of events) {
        if (e.acct !== acct || e.itemId !== it.id) continue;
        if (e.kind === "undo") { if (c.decided && c.decided.id === e.ref) c = { ...it, caption: c.caption }; continue; }
        if (e.kind === "approve" && c.status === "Needs approval") c = { ...c, owner: "Fran", status: c.sales ? "Reviewed" : "Scheduling", decided: e };
        if (e.kind === "changes" && c.status === "Needs approval") c = { ...c, owner: "Fran", status: "Revising", decided: e };
        if (e.kind === "sent" && c.status === "Needs input") c = { ...c, owner: "Fran", status: "Drafting", decided: e };
      }
      if (c.publication) c = { ...c, status: "Live", owner: "Fran" };
      return c;
    });
  }
  const canUndo = (it) => !it.publicationSchedule && !it.publication && !!(it.decided && (it.decided.who === viewer || team()));
  const canAct = (it) => it.owner === viewer || (team() && it.owner && isClient(it.owner));
  const sortDate = (a, b) => ((a.date || "9999") + (a.at || "")).localeCompare((b.date || "9999") + (b.at || ""))
    || (a.articleNumber ?? Number.MAX_SAFE_INTEGER) - (b.articleNumber ?? Number.MAX_SAFE_INTEGER);
  const toApprove = (its) => its.filter((i) => i.status === "Needs approval" && canAct(i)).sort(sortDate);
  const toInput = (its) => its.filter((i) => i.status === "Needs input" && canAct(i)).sort(sortDate);
  const decidedHere = (its) => its.filter((i) => i.decided && i.decided.kind !== "sent");

  /* ── atoms */
  function icon(it) {
    const k = it.kind;
    if (k === "Reel") return `<span class="ic reel" aria-hidden="true"><svg viewBox="0 0 16 16"><path d="M5.5 4v8l6.5-4z"/></svg></span>`;
    if (k === "Carousel") return `<span class="ic" aria-hidden="true"><svg viewBox="0 0 16 16" class="ln"><rect x="2.5" y="4" width="8" height="9.5" rx="1.5"/><path d="M6 2.5h6a1.5 1.5 0 0 1 1.5 1.5v7"/></svg></span>`;
    if (k === "LinkedIn post" || k === "X thread" || k === "LinkedIn posts") return `<span class="ic" aria-hidden="true"><svg viewBox="0 0 16 16" class="ln"><path d="M3 4.5h10M3 8h10M3 11.5h6"/></svg></span>`;
    if (k === "Newsletter") return `<span class="ic" aria-hidden="true"><svg viewBox="0 0 16 16" class="ln"><rect x="2.5" y="3.5" width="11" height="9" rx="1.5"/><path d="M3 4.5l5 4 5-4"/></svg></span>`;
    if (k === "Input") return `<span class="ic up" aria-hidden="true"><svg viewBox="0 0 16 16" class="ln"><path d="M8 12.5V3.5M4.5 7L8 3.5 11.5 7"/></svg></span>`;
    return `<span class="ic" aria-hidden="true"><svg viewBox="0 0 16 16" class="ln"><path d="M4 2.5h5.5L12.5 5.5v8H4z"/><path d="M9.5 2.5v3h3"/></svg></span>`;
  }
  function tick(it) {
    if (it.status === "Approved") return `<span class="tick done" aria-label="Final copy received">${CHECK}</span>`;
    if (it.status === "Needs approval" && canAct(it)) return `<button type="button" class="tick" data-act="approve:${it.id}" aria-label="Approve ${esc(it.title)}" title="Approve">${CHECK}</button>`;
    if (it.decided && it.decided.kind === "approve") return canUndo(it) ? `<button type="button" class="tick done" data-act="undo:${it.id}" aria-label="Undo approval of ${esc(it.title)}" title="Undo">${CHECK}</button>` : `<span class="tick done">${CHECK}</span>`;
    if (it.decided && it.decided.kind === "changes") return `<span class="tick sent" title="Changes requested"><i></i></span>`;
    if (it.status === "Needs input" && canAct(it)) return `<span class="tick need" aria-hidden="true"><i></i></span>`;
    return `<span class="tick none" aria-hidden="true"></span>`;
  }
  function stateText(it) {
    if (it.status === "Approved") return "Final copy received";
    if (it.status === "Locked") return "Calendar locked";
    if (it.publicationSchedule) return it.publicationSchedule.network === "LinkedIn" ? "LinkedIn scheduled · X pending" : "Scheduled";
    if (it.status === "Live") return `Live`;
    if (it.status === "On hold") return `On hold`;
    if (it.decided && it.decided.kind === "approve") return it.sales ? "Relevant" : "Approved";
    if (it.decided && it.decided.kind === "changes") return `Changes requested`;
    if (it.decided && it.decided.kind === "sent") return `Sent`;
    if (it.owner === viewer) return it.status === "Needs input" ? "Needs you" : "To approve";
    return `${it.owner} ${it.status.toLowerCase()}`;
  }
  const etNow = () => { const p = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false }).formatToParts(new Date()); const g = (t) => p.find((x) => x.type === t).value; return { day: `${g("year")}-${g("month")}-${g("day")}`, min: (+g("hour") % 24) * 60 + +g("minute") }; };
  const toMin = (at) => { const m = /^(\d{1,2}):(\d{2})\s*(am|pm)$/i.exec(at || ""); if (!m) return null; return ((+m[1] % 12) + (m[3].toLowerCase() === "pm" ? 12 : 0)) * 60 + +m[2]; };
  const overdue = (it) => { if (A().noDates || !it.date || it.status !== "Needs approval") return false; const n = etNow(); if (it.date < n.day) return true; if (it.date > n.day) return false; const t = toMin(it.at); return t != null && t <= n.min; };
  const when = (it, long) => overdue(it) ? (long ? "as soon as you approve" : "Ready now · goes out after your yes") : (A().noDates || !it.date ? "" : `${day(it.date, long)}${it.at ? `${long ? " at " : " · "}${esc(it.at)}` : ""}`);
  const aLink = (a) => (a.go ? `<a href="#" data-go="${esc(a.go)}" class="lnk">${esc(a.label)}</a>` : a.href && a.href !== "#" ? `<a href="${esc(a.href)}" target="_blank" rel="noreferrer" class="lnk">${esc(a.label)} <span aria-hidden="true">↗</span></a>` : "");
  const sub = (it) => [it.kind === "Input" ? null : it.kind, it.forWho].filter(Boolean).join(" · ");
  const stageLabel = (stage) => stage === "final" ? "Revised by Fran · Pending final approval" : "1st feedback round · Pending Ryan";
  const reviewBadge = (it) => it.reviewStage && it.status === "Needs approval" ? `<span class="review-stage ${it.reviewStage === "final" ? "review-stage-final" : "review-stage-first"}">${esc(stageLabel(it.reviewStage))}</span>${it.reviewDetail ? `<small class="review-detail">${esc(it.reviewDetail)}</small>` : ""}` : "";

  /* one row, used everywhere */
  function row(it, opt = {}) {
    const detail = it.publication ? `Published · ${fmt(it.publication.at, {month:"short",day:"numeric",year:"numeric"})}` : it.publicationSchedule ? `${it.publicationSchedule.network === "LinkedIn" ? "LinkedIn scheduled · X not scheduled" : "Scheduled"} · ${etStamp(Date.parse(it.publicationSchedule.at))} · Fort Lauderdale` : opt.meta ?? [opt.channel ? chLabel(it.channel) : null, when(it) || null].filter(Boolean).join(" · ");
    const meta = [it.articleNumber ? esc(it.series) : "", detail].filter(Boolean).join(" · ");
    const right = opt.state ? `<span class="r-s ${it.owner === viewer && !it.decided ? "you" : ""}">${esc(stateText(it))}</span>` : "";
    return `<div class="r ${it.decided ? "is-done" : ""}">
      ${tick(it)}
      <a href="#" class="r-m" data-go="item:${it.id}"><span class="r-t"><b>${esc(it.title)}</b>${meta ? `<small>${meta}</small>` : ""}${reviewBadge(it)}</span></a>${opt.links && it.assets && it.assets.length ? `<span class="r-l">${it.assets.map(aLink).join("")}</span>` : ""}${right}<a href="#" class="r-go" data-go="item:${it.id}" aria-label="Open ${esc(it.title)}" tabindex="-1">${CHEV}</a>
    </div>`;
  }

  /* ── shell */
  const demobar = () => (team() && route !== "studio" ? `<div class="demobar" role="region" aria-label="Team view"><span>CRUDA team · viewing ${esc(A().name)} as the client sees it</span><span class="sw"><button type="button" data-go="studio">Back to Studio</button></span></div>` : "");
  function tabs(active) {
    const its = items();
    const channels = [...new Set(ORDER().filter(c => its.some(i=>i.channel===c)).map(navChannel))];
    active = active.startsWith("ch:") ? "ch:" + navChannel(active.slice(3)) : active;
    const t = [["overview", A().reviewHub ? "Review" : "Overview", false]].concat(channels.map(c => [`ch:${c}`, c === "Sales" ? "Sales" : chLabel(c), c === "Sales" ? its.some(reviewPeople) : its.some(i=>navChannel(i.channel)===c && canAct(i) && i.status==="Needs approval")]));
    return t.map(([r, l, dot]) => `<a href="#" data-go="${r}" ${active === r ? 'aria-current="page"' : ""}>${esc(l)}${dot ? `<i class="dot" aria-label="needs you"></i>` : ""}</a>`).join("");
  }
  /* last update: the most recent touch, ours or theirs, always in Fort Lauderdale time */
  const VERB = { approve: "approved", changes: "asked for changes on", note: "left a note on", sent: "sent", undo: "took back a decision on" };
  const etStamp = (ms) => {
    const d = new Date(ms);
    const o = { timeZone: "America/New_York" };
    const t = d.toLocaleTimeString("en-US", { ...o, hour: "numeric", minute: "2-digit" }).toLowerCase();
    if (d.toLocaleDateString("en-CA", o) === etNow().day) return `today at ${t}`;
    return `${d.toLocaleDateString("en-US", { ...o, weekday: "short", month: "short", day: "numeric" })} at ${t}`;
  };
  function lastTouch() {
    const out = [];
    const a = A();
    if (a.updatedAt && Date.parse(a.updatedAt)) out.push({ ms: Date.parse(a.updatedAt), who: a.updatedBy || "CRUDA", kind: null });
    for (const e of events || []) {
      if (!e || !e.at || !Date.parse(e.at)) continue;
      out.push({ ms: Date.parse(e.at), who: e.who, kind: e.kind });
    }
    if (!out.length) return null;
    return out.sort((x, y) => y.ms - x.ms)[0];
  }
  function stamp() {
    const t = lastTouch();
    if (!t) return "";
    const who = t.who === viewer ? "You" : t.who;
    const what = t.kind === "handoff" ? "updated a meeting handoff" : t.kind === "sales" ? "reviewed a message" : t.kind ? `${VERB[t.kind] || "updated"} a piece` : "updated this";
    return `<p class="stamp"><i></i><b>Last update</b> ${esc(who)} ${esc(what)}, ${esc(etStamp(t.ms))} Fort Lauderdale time</p>`;
  }

  const shell = (active, body) => `${demobar()}
    <div class="app ${(active === "ch:Sales" || (A().reviewHub && active.startsWith("ch:"))) ? "sales-app" : ""}">
      <header class="top"><div class="topin">
        <a href="#" class="brand" data-go="overview"><b>${esc(A().name)}</b></a>
        <nav class="tabs" aria-label="Sections">${tabs(active)}</nav>
        <span class="me"><span class="av" title="${esc(viewer)}">${esc(viewer[0])}</span></span>
      </div></header>
      <main class="in">${A().reviewHub && active.startsWith("ch:") ? "" : stamp()}${body}</main>
      <footer class="foot"><span>CRUDA</span><span>Nothing goes out without your yes.</span></footer>
    </div>`;

  /* ── overview */
  function overview() {
    const its = items();
    const ap = toApprove(its.filter(i=>!i.sales)), inp = toInput(its.filter(i=>!i.sales));
    const done = decidedHere(its.filter(i=>!i.sales)).filter((i) => i.decided.who === viewer || team());
    if (A().reviewHub) {
      const scheduled = its.filter(i => i.publicationSchedule).sort((a,b)=>a.publicationSchedule.at.localeCompare(b.publicationSchedule.at));
      const sections = [
        ["Sales", "Sales", "Take over a meeting or review a post-connection message.", "sales-"],
        ["Website", "Articles", "Articles and Hull Notes, together.", "article-"],
        ["IG Reels", "IG Reels", "Review each video individually.", "ig-reel-"],
        ["Instagram", "Carousels", "Review each carousel individually.", "ig-carousel-"],
        ["LinkedIn", "LinkedIn / X", "Both versions together for review.", "social-"],
      ];
      const cards = sections.map(([ch, label, description, prefix]) => {
        const all = its.filter(i => navChannel(i.channel) === ch && (!i.sales || i.recordType === "Person"));
        const pending = ch === "Sales" ? all.filter(reviewPeople).length : toApprove(all).length;
        const finalCount = toApprove(all).filter(i => i.reviewStage === "final").length;
        const firstCount = toApprove(all).filter(i => i.reviewStage === "first").length;
        const rounds = finalCount || firstCount ? `${finalCount} revised by Fran · Final approval<br>${firstCount} first feedback round · Pending Ryan` : description;
        return `<a href="#" class="approval-card" data-go="ch:${ch}"><span class="approval-count">${pending}<small>${ch === "Sales" ? "to review" : "to approve"}</small></span><h2>${label}</h2><p>${rounds}</p><span class="approval-open">Open ${all.length} ${ch === "Sales" ? "people" : ch === "Website" ? "articles" : ch === "IG Reels" ? "reels" : ch === "Instagram" ? "carousels" : "posts"} ${CHEV}</span></a>`;
      }).join("");
      return shell("overview", `<section class="hero"><p class="eyebrow">YOUR REVIEW DESK</p><h1>Ready when you are, Ryan.</h1><p class="lead">Choose a section to review content or commercial relationships.</p></section>
        <section class="approval-hub" aria-label="To approve">${cards}</section>
        
        ${scheduled.length ? `<section class="sec" aria-label="Scheduled publications"><h2>Scheduled · ${scheduled.length}</h2><p>Automatic Instagram and LinkedIn publication. X is not scheduled. All times are Fort Lauderdale time. Contact Fran for changes to a scheduled post.</p>${scheduled.map(i=>row(i,{channel:true,state:true})).join("")}</section>` : ""}
        ${done.length ? `<section class="sec"><details class="more"><summary><span>Your decisions · ${done.length}</span>${CHEV}</summary><div class="more-b">${done.map(i=>row(i,{channel:true,state:true})).join("")}</div></details></section>` : ""}
        ${inp.length ? `<section class="sec"><details class="more"><summary><span>Other things we need from you · ${inp.length}</span>${CHEV}</summary><div class="more-b">${inp.map(i=>row(i,{channel:true})).join("")}</div></details></section>` : ""}`);
    }
    const list = ap.concat(done).sort(sortDate);
    const h1 = ap.length ? `${cap(w(ap.length))} ${plural(ap.length, "piece", "pieces")} to approve.` : inp.length ? `${cap(w(inp.length))} ${plural(inp.length, "thing", "things")} we need from you.` : "You’re all caught up.";
    const lead = ap.length && inp.length ? `And ${w(inp.length)} ${plural(inp.length, "thing", "things")} we need from you.` : !ap.length && !inp.length ? "Everything else is with CRUDA. We’ll bring the next round here." : "";
    const g = {}; list.forEach((i) => (g[i.channel] ||= []).push(i));
    const groups = ORDER().filter((c) => g[c]).map((c) => `<div class="grp"><div class="grp-h"><span>${esc(chLabel(c))}</span><a href="#" data-go="ch:${c}">See plan</a></div>${g[c].map((i) => row(i)).join("")}</div>`).join("");
    const lines = A().scope.lines;
    const M = Math.max(1, Math.round(ap.length * 0.5));
    return shell("overview", `
      <section class="hero">
        <p class="eyebrow">${new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}</p>
        <h1>${esc(h1)}</h1>
        ${lead ? `<p class="lead">${esc(lead)}</p>` : ""}
        ${ap.length ? `<div class="cta"><button type="button" class="btn pri" data-act="review:all">Start review</button><span class="hint">One at a time. About ${M} ${plural(M, "minute", "minutes")}.</span></div>` : ""}
      </section>
      ${list.length ? `<section class="sec"><h2 class="sec-h">To approve</h2>${groups}</section>` : ""}
      ${inp.length ? `<section class="sec"><h2 class="sec-h">We need from you</h2>${inp.map((i) => row(i, { meta: [chLabel(i.channel), i.askHow].filter(Boolean).join(" · ") })).join("")}</section>` : ""}
      <section class="sec">
        <details class="more"><summary><span>How the work is going</span>${CHEV}</summary>
          <div class="more-b">
            <p class="obj">${esc(A().objective)}</p>
            ${lines.map((x) => `<div class="pr"><span>${esc(x.name)}</span><span class="pr-c">${x.done} of ${x.total}</span><span class="pr-b"><i style="width:${Math.round((x.done / x.total) * 100)}%"></i></span><small>${esc(x.note)}</small></div>`).join("")}
            ${A().results.length ? `<div class="res">${A().results.map((r) => `<div><b>${esc(r.value)}</b><small>${esc(r.label)}</small></div>`).join("")}</div>` : ""}
          </div>
        </details>
      </section>`);
  }

  /* ── channel */

  const contentGroups = [
    ["pending", "Pending review"], ["approved", "Approved"], ["changes", "Changes requested"],
    ["scheduled", "Scheduled"], ["live", "Published"], ["other", "Other work"]
  ];
  function contentGroup(i) {
    if (i.publication || i.status === "Live") return "live";
    if (i.publicationSchedule) return "scheduled";
    if (i.decided?.kind === "approve" || i.status === "Approved") return "approved";
    if (i.decided?.kind === "changes" || i.status === "Revising") return "changes";
    return i.status === "Needs approval" ? "pending" : "other";
  }
  function contentPage(c, all) {
    const plan = all.find(i => i.kind === "Editorial plan");
    const pieces = all.filter(i => i !== plan);
    const groups = Object.fromEntries(contentGroups.map(([id]) => [id, pieces.filter(i => contentGroup(i) === id)]));
    const active = contentFilters.get(c) || (groups.pending.length ? "pending" : contentGroups.find(([id]) => groups[id].length)?.[0] || "pending");
    const list = groups[active].sort((a,b) => active === "pending" ? Number(b.reviewStage === "final") - Number(a.reviewStage === "final") || sortDate(a,b) : sortDate(a,b));
    const tabs = contentGroups.map(([id,label]) => `<button type="button" data-content-filter="${id}" aria-pressed="${active === id}">${label} <span>${groups[id].length}</span></button>`).join("");
    function renderPiece(i) {
      const meta = [i.articleNumber ? i.series : i.kind, i.publication ? fmt(i.publication.at, {month:"short", day:"numeric"}) : i.publicationSchedule ? etStamp(Date.parse(i.publicationSchedule.at)) : null].filter(Boolean).join(" · ");
      const status = active === "pending" ? (i.reviewStage === "final" ? "Final approval" : "First review") :
        active === "changes" ? "With Fran" : active === "approved" && i.decided ? "Approved by Ryan" : stateText(i);
      return `<a href="#${encodeURIComponent("item:" + i.id)}" data-go="item:${esc(i.id)}" class="content-piece"><span><small>${esc(meta)}</small><strong>${esc(i.title)}</strong></span><span class="content-status">${esc(status)}</span>${CHEV}</a>`;
    }
    const body = salesLoadError ? '<p class="people-empty" role="alert">Couldn’t load the latest decisions. <button type="button" class="lnk" data-sales-retry>Try again</button></p>' :
      !salesLoaded ? '<p class="people-empty" role="status">Loading decisions…</p>' :
      `<nav class="people-tabs content-tabs" aria-label="Filter by review status">${tabs}</nav><section class="content-list" aria-label="${esc(contentGroups.find(([id]) => id === active)[1])}">${list.length ? list.map(renderPiece).join("") : '<p class="people-empty">No pieces with this status.</p>'}</section>`;
    return shell("ch:" + c, `<section class="people content-review"><div class="people-heading"><h1>${esc(chLabel(c))}</h1>${plan ? `<a class="lnk" href="#${encodeURIComponent("item:" + plan.id)}" data-go="item:${esc(plan.id)}">Editorial calendar ↗</a>` : ""}</div>${body}</section>`);
  }

  function channel(c) {
    if (c === "Sales") return salesPage();
    const its = items();
    c = navChannel(c);
    const info = A().reviewHub && c === "Website" ? {links: A().channels[c]?.links, blurb:"Articles and Hull Notes. Read and review each piece here."} : A().channels[c] || {};
    const all = its.filter((i) => navChannel(i.channel) === c);
    if (A().reviewHub) return contentPage(c, all);
    const scheduled = all.filter(i => i.publicationSchedule).sort((a,b)=>a.publicationSchedule.at.localeCompare(b.publicationSchedule.at));
    const archived = A().reviewHub ? all.filter(i => !i.publicationSchedule && i.status !== "Live" && (i.status === "On hold" || i.decided)) : [];
    const planned = all.filter((i) => !i.publicationSchedule && i.status !== "Live" && !archived.includes(i)).sort(sortDate);
    const live = all.filter((i) => i.status === "Live").sort((a, b) => (b.date || "").localeCompare(a.date || ""));
    const open = planned.filter((i) => i.status === "Needs approval" && canAct(i));
    const dated = planned.filter((i) => i.date);
    const span = !A().noDates && dated.length ? (dated[0].date === dated[dated.length - 1].date ? day(dated[0].date) : `${fmt(dated[0].date, { month: "short", day: "numeric" })} to ${fmt(dated[dated.length - 1].date, { month: "short", day: "numeric" })}`) : "";
    const facts = [planned.length ? `${planned.length} ${plural(planned.length, "piece", "pieces")}` : "Nothing planned", span].filter(Boolean).join(" · ");
    const visual = planned.filter((i) => i.kind === "Reel" || i.kind === "Carousel");
    const mon = (iso) => { const d = D(iso); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return isoDay(d); };
    const gr = {}; planned.forEach((i) => (gr[!A().noDates && i.date ? mon(i.date) : "none"] ||= []).push(i));
    const renderRows = (list) => list.map((i) => row(i, { meta: [when(i), sub(i)].filter(Boolean).join(" · "), state: !(i.owner === viewer && i.status === "Needs approval"), links: true })).join("");
    const staged = A().reviewHub && open.some(i => i.reviewStage);
    const plan = staged ? ["final", "first"].map(stage => {
      const group = planned.filter(i => i.reviewStage === stage);
      return group.length ? `<section class="review-group"><h2>${esc(stageLabel(stage))} <span>${group.length}</span></h2><p>${stage === "final" ? "Your feedback has been incorporated. Check the updated version and give your final approval." : "These pieces are ready for your first review. Leave feedback or approve each one."}</p>${renderRows(group)}</section>` : "";
    }).join("") + renderRows(planned.filter(i => !i.reviewStage)) : Object.keys(gr).map((k) => `${k !== "none" && Object.keys(gr).length > 1 ? `<p class="wkh">${mon(TODAY) === k ? "This week" : `Week of ${fmt(k, { month: "long", day: "numeric" })}`}</p>` : ""}${renderRows(gr[k])}`).join("");
    const grid = false && visual.length >= 3 ? `<div class="phone" aria-label="Preview of the grid"><div class="ph-top"><b>m2develop</b><span>Newest first</span></div><div class="ph-grid">
      ${[...visual].reverse().map((i) => `<a href="#" class="gt ${i.kind === "Reel" ? "reel" : "car"} ${i.decided && i.decided.kind === "approve" ? "ok" : ""}" data-go="item:${i.id}" title="${esc(i.title)}"><span class="gt-k">${i.kind === "Reel" ? `<svg viewBox="0 0 16 16"><path d="M5.5 4v8l6.5-4z"/></svg>` : `<svg viewBox="0 0 16 16" class="ln"><rect x="2.5" y="4" width="8" height="9.5" rx="1.5"/><path d="M6 2.5h6a1.5 1.5 0 0 1 1.5 1.5v7"/></svg>`}</span><b>${esc(i.title)}</b><span class="gt-d">${day(i.date)}</span></a>`).join("")}
      </div></div>` : "";
    return shell(`ch:${c}`, `
      <section class="hero ch">
        <h1>${esc(chLabel(c))}</h1>
        <p class="lead">${esc(info.blurb || "")}</p>
        <p class="meta">${esc(facts)}${info.links ? info.links.map((l) => ` · ${aLink(l)}`).join("") : ""}</p>
        ${open.length ? `<div class="cta"><button type="button" class="btn pri" data-act="review:${c}">Review ${open.length === 1 ? "it" : `all ${open.length}`}</button>${open.length > 1 && !A().reviewHub ? `<button type="button" class="btn ghost" data-act="all:${c}">Approve all</button>` : ""}</div>` : ""}
      </section>
      <section class="sec ${grid ? "split" : ""}">
        ${grid ? `<div class="split-a">${grid}</div>` : ""}
        <div class="split-b">${planned.length ? plan : `<p class="empty">Nothing planned yet.</p>`}</div>
      </section>
      ${scheduled.length ? `<section class="sec"><h2>Scheduled · ${scheduled.length}</h2><p>Automatic publication · Fort Lauderdale time</p>${scheduled.map(i=>row(i,{state:true,links:true})).join("")}</section>` : ""}
      ${archived.length ? `<section class="sec"><details class="more"><summary><span>Earlier decisions and on hold · ${archived.length}</span>${CHEV}</summary><div class="more-b">${archived.map(i=>row(i,{state:true})).join("")}</div></details></section>` : ""}
      ${live.length ? `<section class="sec"><details class="more"><summary><span>Already live · ${live.length}</span>${CHEV}</summary><div class="more-b">${live.map((i) => row(i, { meta: [i.date ? fmt(i.date, { month: "short", day: "numeric" }) : "October", i.result].filter(Boolean).join(" · ") })).join("")}</div></details></section>` : ""}`);
  }

  /* ── one piece */
  function slide(s) {
    if (s.type === "cover") return `<div class="slide cover"><span class="lb">${esc(s.label)}</span><span class="ph">${esc(s.photo)}</span><span class="hl">${esc(s.headline)}</span></div>`;
    if (s.type === "photo") return `<div class="slide photo"><span class="ph">${esc(s.photo)}</span>${s.caption ? `<span class="ft">${esc(s.caption)}</span>` : ""}</div>`;
    if (s.type === "close") return `<div class="slide close"><span></span><span class="hl">${esc(s.headline)}</span><span class="mk">M2DEVELOP</span></div>`;
    return `<div class="slide text"><span></span><span class="hl">${esc(s.headline)}</span><span class="ft">${esc(s.body || "")}</span></div>`;
  }
  const sheet = (name, subt, body) => `<div class="sheet"><div class="by"><i>${esc(name[0])}</i><span><b>${esc(name)}</b><span>${esc(subt)}</span></span></div><div class="sheet-b">${esc(body)}</div></div>`;
  const outreachLabels = {
    meeting: "Meeting accepted · time unconfirmed",
    replied: "Replied",
    sent: "Personal message sent",
    inbound: "Incoming introduction",
    invited: "Connection invitation only",
    research: "No personal outreach recorded",
  };
  const connectionLabels = {
    connected: "Connected on LinkedIn", pending: "Connection invitation pending",
    not_accepted: "Connection not accepted", unresolved: "LinkedIn identity unverified",
    unknown: "Connection status unconfirmed",
  };
  const connectionLabel = i => connectionLabels[i.connectionState] || i.connection || "";
  const reviewLabels = {
    approve: "Approved", draft: "Draft saved", known: "Personal message needed", skip: "Do not contact",
    handle: "Ryan following up", reset: "Reopened", review: "To review", take: "Taken over by Ryan",
    release: "Returned to queue", personalDraft: "Personal draft saved", personalApprove: "Personal message approved",
  };
  const reviewPeople = i => ["review", "draft", "personalDraft"].includes(i.reviewState) ||
    (i.reviewState === "known" && i.connectionState === "connected" && !i.crmHold);
  const salesViews = [
    ["meetings", "Meetings", i => !!i.meetingQueue && i.reviewState !== "skip"],
    ["review", "Messages", reviewPeople],
    ["approve", "Approved", i => ["approve","personalApprove"].includes(i.reviewState)],
    ["all", "All people", () => true],
    ["known", "People I know", i => i.personal && i.reviewState !== "skip"],
    ["skip", "Do not contact", i => i.reviewState === "skip"],
    ["handle", "My follow-ups", i => i.taken || i.reviewState === "handle"],
    ["crm", "In Attio", i => !!i.crmStatus],
  ];
  const activityViews = [
    ["connected", "Connected", i => i.connectionState === "connected"],
    ["contacted", "Contacted", i => ["sent", "replied", "meeting"].includes(i.outreachStage)],
    ["replied", "Replied", i => ["replied", "meeting"].includes(i.outreachStage)],
    ["meeting", "Meeting accepted", i => i.outreachStage === "meeting"],
    ["pending", "Invitations pending", i => i.connectionState === "pending"],
    ["inbound", "Incoming introductions", i => i.outreachStage === "inbound"],
    ["invited", "Invitation only", i => i.outreachStage === "invited"],
  ];

  const meetingLabels = {coordinate: "Ready to coordinate", check: "Check outcome", waiting: "Awaiting their reply"};
  function salesReview(person, history) {
    const handoff = history.findLast(e => e.kind === "handoff");
    const decisions = history.filter(e => e.kind === "sales");
    const last = decisions.at(-1);
    let personal = !!person.known;
    let previous;
    let message = person.reviewMessage || "";
    for (const e of decisions) {
      if (e.decision === "known") { personal = true; message = ""; }
      if (e.decision === "reset" && previous === "known") personal = !!person.known;
      if (e.reviewVersion === person.reviewVersion && e.text) message = e.text;
      previous = e.decision;
    }
    const current = last && last.reviewVersion === person.reviewVersion;
    let reviewState = personal ? "known" : person.reviewMessage && !person.crmHold ? "review" : "";
    if (last && last.decision !== "reset" && (current || ["skip","known","handle"].includes(last.decision))) reviewState = last.decision;
    if (person.excluded) reviewState = "skip";
    if (person.crmHold && ["approve","draft","personalApprove","personalDraft"].includes(reviewState)) reviewState = "";
    return {...person, reviewState, reviewRef: last?.id || "", handoffRef: handoff?.id || "",
      taken: handoff?.decision === "take" || last?.decision === "handle", personal, message};
  }

  function meetingList(list) {
    const groups = [
      ["coordinate", "Ready for you to coordinate"],
      ["check", "Check what happened"],
      ["waiting", "Waiting for their reply"],
    ];
    return `<section class="meeting-list" aria-label="Meeting handoffs">${groups.map(([key,label]) => {
      const group = list.filter(i => i.meetingQueue === key);
      if (!group.length) return "";
      return `<section><h2>${label} <small>${group.length}</small></h2>
        ${group.map(i => `<div class="meeting-row">
          <button class="meeting-name" data-meeting-person="${esc(i.id)}">${esc(i.name)}<small>${esc(i.company || i.role)}</small></button>
          <p>${esc(i.activityNote)}</p>
          <button class="meeting-link" data-meeting-person="${esc(i.id)}">${i.taken ? "Your follow-up" : key === "waiting" ? "View conversation" : "Review handoff"} ↗</button>
        </div>`).join("")}</section>`;
    }).join("")}</section>`;
  }

  function personDetail(i, list) {
    const pos = list.indexOf(i);
    const link = i.profile || i.profileSearch;
    const edit = salesEdits.get(i.id);
    const approved = ["approve","personalApprove"].includes(i.reviewState);
    const blocked = i.reviewState === "skip" || i.crmHold || i.reviewState === "handle";
    const editable = !approved && !blocked && i.connectionState === "connected" && i.profile && (i.personal || i.reviewMessage);
    const canAct = !team() && viewer === "Ryan" && i.reviewVersion;
    const action = (id, label, style = "ghost") => `<button type="button" class="btn sm ${style}" data-review-action="${id}" ${salesSaving ? "disabled" : ""}>${label}</button>`;
    const move = (target, label, arrow) => `<button type="button" data-person="${esc(target?.id)}" aria-label="${label}" ${target ? "" : "disabled"}>${arrow}</button>`;
    const why = i.reviewReason || i.fit || i.clientSummary || i.commercial;
    const note = i.activityNote;
    const handoff = salesFilter === "meetings";
    const text = edit?.text ?? i.message;
    let holdText = i.crmStatus || "Check the latest conversation before preparing a follow-up.";
    if (i.reviewState === "skip") holdText = "Excluded from invitations and messages.";
    else if (i.connectionState !== "connected") holdText = i.personal ? "When they accept, write a personal message here." : "The message review opens once they accept on LinkedIn.";
    else if (i.reviewState === "handle") holdText = "You’re handling the conversation directly.";
    return `<article class="person-detail" data-review-id="${esc(i.id)}" data-ref="${esc(i.reviewRef)}" data-handoff-ref="${esc(i.handoffRef)}">
      <div class="people-nav">
        ${handoff ? '<button type="button" class="history-link" data-sales-filter="meetings">‹ All meetings</button>' : '<button type="button" class="people-back" data-browse>‹ People</button>'}
        <div class="people-pager"><span>${pos + 1} of ${list.length}</span>${move(list[pos-1], "Previous person", "‹")}${move(list[pos+1], "Next person", "›")}</div>
      </div>
      <div class="person-heading"><div><h2>${esc(i.name)}</h2><p>${esc([i.clientRole || i.role, i.company].filter(Boolean).join(" · "))}</p></div>
        ${link ? `<a class="profile-link" href="${esc(link)}" target="_blank" rel="noreferrer">LinkedIn ↗</a>` : ""}</div>
      ${i.meetingQueue ? `<section class="meeting-next"><h3>${meetingLabels[i.meetingQueue]}</h3><p>${esc(note)}</p>
        <div>${canAct && i.reviewState !== "skip" ? action(i.taken ? "release" : "take",i.taken ? "Release handoff" : i.meetingQueue === "waiting" ? "Manage this thread" : "I’ll take over",i.taken || i.meetingQueue === "waiting" ? "ghost" : "pri") : ""}
        ${i.taken ? '<span>Owner · Ryan</span>' : ""}${i.crmRecord ? `<a class="profile-link" href="https://app.attio.com/m-2-develop/people/record/${esc(i.crmRecord)}" target="_blank" rel="noreferrer">Open in Attio ↗</a>` : ""}</div>
      </section>` : ""}
      ${!handoff && (editable || approved) ? `<section class="message-sheet"><div><h3>${approved ? "Approved message" : i.personal ? "Your personal message" : "LinkedIn message"}</h3>
        ${editable && canAct ? action(edit ? "cancel" : "edit",edit ? "Cancel" : i.personal && !text ? "Write message" : "Edit","tx") : ""}</div>
        ${i.personal && !approved ? '<p class="personal-help">You know this person. Write in your own words and approve the exact message.</p>' : ""}
        ${edit ? `<textarea id="sales-draft" aria-label="LinkedIn message" rows="7" maxlength="3000">${esc(text)}</textarea>` : text ? `<p class="message-copy">${esc(text)}</p>` : ""}
      </section>` : !handoff ? `<p class="person-hold">${esc(holdText)}</p>` : ""}
      ${canAct && !handoff ? `<div class="person-actions">
        ${editable && (edit || text) ? action(i.personal ? "personalApprove" : "approve","Approve message","pri") : ""}
        ${edit ? action(i.personal ? "personalDraft" : "draft","Save draft") : ""}
        ${!edit && !i.excluded && !i.crmHold ? (approved || ["skip","handle"].includes(i.reviewState) ? action("reset","Reopen review") : (!i.personal ? action("known","I know them","tx") : "") + action("skip","Do not contact","tx")) : ""}
      </div>` : ""}
      <details class="person-notes"><summary>Contact context &amp; history</summary>
        ${why ? `<p><b>Why this person</b> ${esc(why)}</p>` : ""}
        ${note && !i.meetingQueue ? `<p><b>Conversation</b> ${esc(note)}</p>` : ""}
        <p><b>LinkedIn</b> ${esc(connectionLabel(i))}</p>
        <p><b>Attio</b> ${esc(i.crmStatus || "Outside the reconciled CRM list")}</p>
        <button type="button" class="history-link" data-go="item:${esc(i.id)}">Full profile &amp; decision history ↗</button></details>
    </article>`;
  }

  function salesPage() {
    const people = items().filter(i => i.sales && i.recordType === "Person");
    const views = A().salesAsOf ? salesViews : salesViews.slice(-1);
    const active = [...views, ...activityViews].find(v => v[0] === salesFilter) || views[0];
    const query = salesQuery.trim().toLowerCase();
    const matches = people.filter(i => [i.name, i.company, i.role, i.clientRole].join(" ").toLowerCase().includes(query));
    const list = matches.filter(active[2]).sort((a,b) =>
      Number(!!a.known) - Number(!!b.known) || (a.reviewRank ?? 99) - (b.reviewRank ?? 99) || a.name.localeCompare(b.name));
    const person = list.find(i => i.id === salesId) || list[0];
    salesId = person?.id || "";
    const row = i => {
      const initials = i.name.trim().split(/\s+/).map(n => n[0]);
      const subtitle = i.company || i.clientRole || i.role || connectionLabel(i);
      return `<button type="button" class="person-row" data-person="${esc(i.id)}" aria-current="${person === i}">
        <span class="person-avatar">${esc(initials[0] + (initials.length > 1 ? initials.at(-1) : ""))}</span>
        <span class="min0"><b>${esc(i.name)}</b><small>${esc(subtitle)}</small></span>
        ${salesEdits.has(i.id) || i.reviewState === "draft" ? '<span class="draft-flag">Draft</span>' : ""}
      </button>`;
    };
    const tabs = views.slice(0,4).map(([id,label,test]) => `<button type="button" data-sales-filter="${id}" aria-pressed="${active[0] === id}">${label} <span>${matches.filter(test).length}</span></button>`).join("");
    const activities = [...views.slice(4), ...activityViews].map(([id,label,test]) => `<option value="${id}" ${active[0] === id ? "selected" : ""}>${label} (${matches.filter(test).length})</option>`).join("");
    const fault = salesLoadError || !A().salesAsOf;
    return shell("ch:Sales", `<section class="people" aria-label="Contact review">
      <div class="people-heading"><div><h1>Sales</h1><p>Coordinate meetings and review messages after people connect.</p></div>
      <label class="people-search"><svg class="ln" viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><circle cx="8" cy="8" r="6"/><path d="m13 13 5 5"/></svg>
        <input type="search" aria-label="Search all people" placeholder="Search people or companies" value="${esc(salesQuery)}" data-sales-search></label>
      </div>
      ${fault ? `<p role="alert" class="people-empty">We couldn’t load the latest decisions. <button class="lnk" data-sales-retry>Try again</button></p>` :
        !salesLoaded ? '<p role="status" class="people-empty">Loading your reviews…</p>' : `
      <div class="people-controls">
        <div class="people-tabs" role="group" aria-label="Review status">${tabs}</div>
        <select aria-label="More contact views" data-sales-activity><option value="all">More views</option>${activities}</select>
      </div>
      ${person && active[0] === "meetings" && !salesMeetingOpen ? meetingList(list) : person ? `<div class="people-frame ${active[0] === "meetings" ? "meeting-detail-frame" : salesBrowsing ? "browsing" : ""}">
        <aside class="people-list" aria-label="People">${list.map(row).join("")}</aside>
        ${personDetail(person, list)}
      </div>` : `<div class="people-empty"><p>${query ? "No matches for this search." : active[0] === "review" ? "You’re caught up on introductions." : "No people in this view yet."}</p><button type="button" class="lnk" data-sales-clear>See all people</button></div>`}
      <p class="people-asof">Attio checked ${esc(fmt(A().crmAsOf || A().salesAsOf, {month:"long",day:"numeric",year:"numeric"}))} · ${people.filter(i=>i.crmStatus).length} CRM matches out of ${people.length} people.</p>`}
    </section>`);
  }

  function selectPerson(id, browse = false) {
    salesId = id;
    salesBrowsing = browse;
    render(false);
    if (window.matchMedia("(max-width: 760px)").matches) window.scrollTo(0, 0);
  }

  async function reviewAction(button) {
    if (team() || salesSaving || !salesLoaded) return;
    if (salesLoadError) {
      toast("Reconnecting. Check your draft before saving again.");
      sync();
      return;
    }
    const card = button.closest("[data-review-id]");
    const id = card.dataset.reviewId;
    const person = items().find(i => i.id === id);
    const decision = button.dataset.reviewAction;
    const edit = salesEdits.get(id);
    if (decision === "cancel") {
      salesEdits.delete(id);
      render(false);
      return;
    }
    const meetingAction = decision === "take" || decision === "release";
    if ((meetingAction && card.dataset.handoffRef !== person.handoffRef) || card.dataset.ref !== person.reviewRef || (edit && edit.ref !== person.reviewRef)) {
      render(false);
      toast("This review changed elsewhere. Copy any edits and reopen the latest draft.");
      return;
    }
    if (decision === "edit") {
      salesEdits.set(id, { text: person.message || "", ref: person.reviewRef });
      render(false);
      root.querySelector("#sales-draft").focus();
      return;
    }
    const text = ["draft", "approve","personalDraft","personalApprove"].includes(decision) ? edit?.text ?? person.message : undefined;
    if (text !== undefined && !text.trim()) {
      toast("Enter a message before saving.");
      return;
    }
    const next = root.querySelector(".person-row[aria-current=true]")?.nextElementSibling;
    salesSaving = true;
    card.querySelectorAll("[data-review-action]").forEach(el => el.disabled = true);
    if (edit) card.querySelector("textarea").readOnly = true;
    try {
      const result = await api("POST", {id: uid(), acct, itemId: id, kind: "sales", decision, text, ref: meetingAction ? person.handoffRef : person.reviewRef, reviewVersion: person.reviewVersion});
      if (!events.some(e => e.id === result.event.id)) events.push(result.event);
      salesEdits.delete(id);
      if (decision === "known" && person.connectionState === "connected" && !person.crmHold) {
        salesEdits.set(id, {text:"", ref:result.event.id});
        salesFilter = "known";
      }
      if (route === "ch:Sales" && salesId === id && !["draft","personalDraft","known"].includes(decision) && salesFilter === "review") {
        salesId = next?.dataset.person || "";
        if (window.matchMedia("(max-width: 760px)").matches) window.scrollTo(0, 0);
      }
      toast(`${person.name} · ${reviewLabels[decision]}`);
    } catch (error) {
      if (error.message === "409") {
        sync();
        toast("This review has changed. Check the latest version before deciding again.");
      } else toast("Couldn’t save this decision. Please try again.");
    } finally {
      salesSaving = false;
      if (route === "ch:Sales") render(false);
    }
  }

  document.addEventListener("input", e => {
    if (e.target.id === "sales-draft") salesEdits.get(salesId).text = e.target.value;
    if (!e.target.matches("[data-sales-search]")) return;
    const cursor = e.target.selectionStart;
    salesQuery = e.target.value;
    salesId = "";
    salesFilter = "all";
    salesBrowsing = true;
    render(false);
    const field = root.querySelector("[data-sales-search]");
    field.focus({ preventScroll: true });
    field.setSelectionRange(cursor, cursor);
  });
  document.addEventListener("change", e => {
    if (!e.target.matches("[data-sales-activity]")) return;
    salesFilter = e.target.value;
    selectPerson("");
  });

  function salesProfile(it) {
    const section = (title, text) => text ? `<section class="doc"><h2>${esc(title)}</h2><p>${esc(text)}</p></section>` : "";
    const facts = [["Company",it.company],["Role",it.clientRole || it.role],["Location",it.location],["LinkedIn connection",connectionLabel(it)],["Outreach",outreachLabels[it.outreachStage]]];
    return `<section class="doc"><dl class="facts">${facts.filter(x=>x[1]).map(([a,b])=>`<dt>${esc(a)}</dt><dd>${esc(b)}</dd>`).join("")}</dl></section>
    ${section("Conversation",it.activityNote)}${section("Why this contact",it.fit || it.clientSummary || it.commercial)}
    ${section("Decision they influence",it.decision)}
    ${(it.listings||[]).length ? `<section class="doc"><h2>Listings and projects</h2>${it.listings.map(l=>`<article class="sales-listing"><h3><a href="${esc(l.href)}" target="_blank" rel="noopener noreferrer">${esc(l.title)}</a></h3><p>${esc(l.detail)}</p><p class="dim">${esc(l.status)} · ${esc(l.attribution)} · Checked ${esc(l.checked)}</p></article>`).join("")}</section>` : ""}
    ${section("Discussion topic",it.content)}`;
  }

  function preview(it) {
    if (it.sales) return salesProfile(it);
    if (it.reviewSections) return `<div class="doc">${it.reviewSections.map(section => [
      section.heading ? `<h2>${esc(section.heading)}</h2>` : "",
      ...(section.paragraphs || []).map(text => `<p>${esc(text)}</p>`),
      ...(section.links || []).map(link => `<p>${aLink(link)}</p>`),
    ].join("")).join("")}</div>`;
    const block = (label, body) => `<div class="tb"><p class="lbl">${label}</p><div class="tb-b">${esc(body)}</div></div>`;
    const sLine = (x, n) => `<li><span class="sn">${n}</span><span>${x.type === "photo" ? `<span class="dim">Photo · ${esc(x.photo)}</span>${x.caption ? `<br>${esc(x.caption)}` : ""}` : `${esc(x.headline || "")}${x.body ? `<br><span class="dim">${esc(x.body)}</span>` : ""}${x.photo ? `<br><span class="dim">Photo · ${esc(x.photo)}</span>` : ""}`}</span></li>`;
    if (it.kind === "Carousel" && it.caption && !it.slides) return block("Instagram caption", it.caption);
    if (it.kind === "Reel") return `<div class="stack">${it.scene ? block("The scene", it.scene) : ""}${it.caption ? block("Caption", it.caption) : ""}</div>`;
    if (it.slides) return `<div class="stack"><div class="tb"><p class="lbl">${it.slides.length} slides</p><ol class="sl">${it.slides.map((x, n) => sLine(x, n + 1)).join("")}</ol></div>${it.caption ? block("Caption", it.caption) : ""}</div>`;
    if (it.post && it.xPost) return `<div class="stack">${block("LinkedIn", it.post)}${block("X", it.xPost)}${block("Article link", "The public article link is added to both versions once the article is approved and live.")}</div>`;
    if (it.post) return block(it.channel === "X" ? "Thread on X" : "Post on LinkedIn", it.post);
    const file = it.assets && it.assets.find((a) => a.href && a.href !== "#");
    if (it.kind === "Reel") return `<div class="stack"><div class="rv"><span class="rv-s">${esc(it.scene || "")}</span>${file ? `<a class="rv-p" href="${esc(file.href)}" target="_blank" rel="noreferrer">Watch the reel</a>` : ""}</div>${it.caption ? sheet("m2develop", "Caption", it.caption) : ""}</div>`;
    if (it.slides) return `<div class="stack"><div><div class="track" tabindex="0" aria-label="Slides, use arrow keys" data-track>${it.slides.map(slide).join("")}</div>
      <div class="carnav"><span aria-live="polite" data-count>1 / ${it.slides.length}</span><span class="b"><button type="button" data-prev aria-label="Previous slide">‹</button><button type="button" data-next aria-label="Next slide">›</button></span></div></div>
      ${it.caption ? sheet("m2develop", "Caption", it.caption) : ""}</div>`;
    if (it.post) return sheet(A().name === "M2Develop" ? "Ryan Altman" : A().name, it.channel === "X" ? "Post on X" : "Post on LinkedIn", it.post);
    if (it.ask) return `<div class="doc"><h3>Seven questions</h3><ol>${it.ask.map((q) => `<li>${esc(q)}</li>`).join("")}</ol></div>`;
    return `<div class="doc"><p>${esc(it.excerpt || it.why || "")}</p></div>`;
  }

  function item(id) {
    const its = items();
    const it = its.find((i) => i.id === id);
    if (!it) return overview();
    const historyIds = new Set([id, it.historyItemId, ...(it.historyItemIds || [])].filter(Boolean));
    const th = events.filter(e => e.acct === acct && historyIds.has(e.itemId)).sort((a,b)=>Date.parse(a.at)-Date.parse(b.at));
    const priorDecisions = th.filter(e => !it.captionSource && e.itemId === it.historyItemId && (e.kind === "approve" || e.kind === "changes"));
    const notes = th.filter((e) => e.kind === "note" || e.kind === "changes");
    const sibs = it.story ? its.filter((i) => i.story === it.story && i.id !== id) : [];
    const qi = queue.indexOf(id);
    const d = it.decided;
    let panel = "";
    if (it.sales && it.recordType === "Person") panel = `<button class="btn pri" data-sales-open="${esc(it.id)}">Review in Sales</button>`;
    else if (canAct(it) && it.status === "Needs approval") panel = `<div class="decide" data-decide>
        <button class="btn pri wide" type="button" data-act="approve:${id}">${it.sales ? "Mark as relevant" : "Approve"}</button>
        <button class="btn tx" type="button" data-act="open:${id}">${it.sales ? "Hold or correct" : "Request changes"}</button>
      </div>`;
    else if (canAct(it) && it.status === "Needs input") panel = `<div class="decide" data-decide>
        <p class="how">${esc(it.askHow || "")}</p>
        <button class="btn pri wide" type="button" data-act="sent:${id}">I’ve sent it</button>
      </div>`;
    else if (d) panel = `<div class="done">
        <span class="tick done">${CHECK}</span>
        <div><p>${d.kind === "changes" ? "Changes requested." : d.kind === "approve" ? (it.sales ? "Relevant." : "Approved.") : "Sent."} <span class="dim">${d.kind === "changes" ? `Fran is on it. Version ${it.version + 1} comes back here.` : d.kind === "approve" ? (it.publication ? `Published on ${fmt(it.publication.at, {month:"short",day:"numeric",year:"numeric"})}.` : it.publicationSchedule ? `Scheduled for ${esc(etStamp(Date.parse(it.publicationSchedule.at)))}. Contact Fran to change the schedule.` : it.sales ? "Commercial fit reviewed. No message is sent." : "Fran schedules it.") : "Fran has it."}</span></p>
        ${canUndo(it) ? `<button type="button" class="btn tx" data-act="undo:${id}">${({ approve: "Undo approval", changes: "Withdraw request", sent: "Undo" })[d.kind]}</button>` : ""}</div>
      </div>`;
    else panel = `<div class="done quiet"><p>${esc(stateText(it))}.</p></div>`;
    const files = (it.assets || []).filter((a) => a.go !== "item:" + id).map(aLink).filter(Boolean);
    const threadText = e => ({ handoff: reviewLabels[e.decision], sales: [reviewLabels[e.decision], e.text].filter(Boolean).join("\n\n"), note: e.text, changes: `Requested changes: ${e.text}`, approve: it.sales ? "Marked this commercial record as relevant." : "Approved this version.", undo: "Withdrew an earlier decision. The original decision remains in this history.", sent: "Marked the requested input as sent." }[e.kind] || e.text || e.kind);
    const thread = `<section class="comment-thread" aria-label="Comments and history"><h2>Comments and history</h2><p class="thread-help">Leave feedback on this ${it.sales ? "commercial record" : "piece"}. Comments and decisions stay here across revisions. Times are shown in Fort Lauderdale time.</p>
      <div class="thread-entries">${th.length ? th.map(e => `<article class="msg"><header><b>${esc(e.who)}</b><time datetime="${esc(e.at)}">${esc(fmtT(e.at))}</time>${e.itemId !== id ? `<span>Earlier version</span>` : e.version ? `<span>Version ${esc(e.version)}</span>` : ""}</header><p>${esc(threadText(e))}</p></article>`).join("") : `<p class="empty">No comments yet. Start the conversation below.</p>`}</div>
      <form data-note="${id}"><label for="n-${id}">Your comment</label><textarea id="n-${id}" rows="4" maxlength="4000" placeholder="What would you like us to keep, change or clarify?" required></textarea><button class="btn pri" type="submit">Post comment</button><p class="comment-status" role="status" aria-live="polite"></p></form></section>`;
    return shell(`ch:${it.channel}`, `
      <div class="itbar">
        <a href="#" class="back" data-go="${qi >= 0 ? "overview" : "ch:" + it.channel}"><svg viewBox="0 0 8 14" aria-hidden="true"><path d="M7 1L1 7l6 6"/></svg>${qi >= 0 ? "Overview" : esc(chLabel(it.channel))}</a>
        ${qi >= 0 ? `<div class="qnav"><span class="q-c">${qi + 1} of ${queue.length}</span><button type="button" data-q="${qi - 1}" ${qi === 0 ? "disabled" : ""} aria-label="Previous">‹</button><button type="button" data-q="${qi + 1}" ${qi === queue.length - 1 ? "disabled" : ""} aria-label="Next">›</button></div>` : ""}
      </div>
      <div class="itgrid">
        <div class="min0">
          <header class="ithead"><p class="eyebrow">${esc([chLabel(it.channel), it.kind === "Input" ? null : it.kind, it.series].filter(Boolean).join(" · "))}</p><h1>${esc(it.title)}</h1>
            ${when(it, true) ? `<p class="goes">Goes out ${when(it, true).replace(/^(Today|Tomorrow)/, (m) => m.toLowerCase())}</p>` : ""}</header>
          ${it.reviewStage ? `<div class="review-stage-detail">${reviewBadge(it)}</div>` : ""}
          ${it.kind === "Article" || it.kind === "Carousel" ? `<div class="review-file">${(it.assets || []).map(aLink).join("")}</div>` : ""}
          ${preview(it)}
          ${it.reviewNote ? `<section class="doc" aria-label="Production note for review"><h2>${it.decided?.kind === "approve" ? "Image note on the approved version" : "Before approving"}</h2><p>${esc(it.reviewNote)}</p></section>` : ""}
          ${thread}
        </div>
        <aside class="min0 side">
          ${panel}
          ${it.why ? `<p class="why">${esc(it.why)}</p>` : ""}
          ${files.length ? `<div class="files">${files.join("")}</div>` : ""}
          ${sibs.length ? `<div class="sibs"><p class="lbl">Same story elsewhere</p>${sibs.map((s) => `<a href="#" class="sib" data-go="item:${s.id}"><span>${esc(s.title)}</span><small>${esc(chLabel(s.channel))}</small></a>`).join("")}</div>` : ""}
          ${priorDecisions.length ? `<p class="why">Earlier version history: ${priorDecisions.map(e => `${esc(e.who)} ${e.kind === "approve" ? "approved" : "requested changes"} on ${fmtT(e.at)}`).join("; ")}. ${it.status === "Needs approval" ? "This version needs a new decision." : ""}</p>` : ""}
          ${team() ? `<details class="notes"><summary>For CRUDA</summary><dl class="facts"><dt>Owner</dt><dd>${esc(it.owner || "None")}</dd><dt>Status</dt><dd>${esc(it.status)}</dd><dt>Version</dt><dd>${it.version}</dd>${it.eden ? `<dt>Eden</dt><dd>${esc(it.eden)}</dd>` : ""}<dt>History</dt><dd>${th.length ? th.map((e) => `${esc(e.who)} ${e.kind}, ${fmtT(e.at)}`).join("<br>") : "None"}</dd></dl></details>` : ""}
        </aside>
      </div>
      ${qi >= 0 ? `<p class="keys" aria-hidden="true"><kbd>A</kbd> approve <kbd>←</kbd><kbd>→</kbd> move</p>` : ""}`);
  }

  /* ── studio + sign in */
  function studio() {
    const verb = { approve: "approved", changes: "asked for changes on", sent: "sent", note: "left a note on", undo: "took back a decision on" };
    const blocks = Object.keys(ACC).map((k) => {
      const s0 = acct; acct = k; const its = items(); acct = s0;
      const a = ACC[k]; const evs = events.filter((e) => e.acct === k);
      const onC = its.filter((i) => i.owner && a.clients.includes(i.owner)).length;
      return `<section class="sec"><div class="grp-h big"><span>${esc(a.name)} <span class="dim">· ${onC} with ${esc(a.clients[0])}</span></span><a href="#" data-open="${k}">Open as ${esc(a.clients[0])}</a></div>
        ${evs.length ? [...evs].reverse().map((e) => { const it = its.find((i) => i.id === e.itemId); return `<div class="act"><span><b>${esc(e.who)}</b> ${["sales","handoff"].includes(e.kind) ? esc(reviewLabels[e.decision]) : verb[e.kind]} ${esc(it ? it.title : "")}</span>${e.text ? `<q>${esc(e.text)}</q>` : ""}<small>${fmtT(e.at)}</small></div>`; }).join("") : `<p class="empty">Nothing yet.</p>`}</section>`;
    }).join("");
    return `${demobar()}<div class="app"><header class="top"><div class="topin"><span class="brand"><b>CRUDA</b> <span class="dim">Studio</span></span><span class="me"><span class="av">${esc(viewer[0])}</span></span></div></header>
      <main class="in"><section class="hero"><p class="eyebrow">Studio</p><h1>What clients did.</h1><p class="lead">Every decision and note, newest first. This page replaces notifications.</p></section>${blocks}</main></div>`;
  }

  /* ── render */
  function render(top = true) {
    let h;
    if (route === "studio" && team()) h = studio();
    else if (route.startsWith("ch:")) h = channel(route.slice(3));
    else if (route.startsWith("item:")) h = item(route.slice(5));
    else h = overview();
    root.classList.toggle("anim", top && !skipAnim);
    skipAnim = false;
    const peopleScroll = root.querySelector(".people-list")?.scrollTop || 0;
    root.innerHTML = h;
    const people = root.querySelector(".people-list");
    if (people && people.querySelector('[aria-current="true"]')) {
      people.scrollTop = peopleScroll;
      const current = people.querySelector('[aria-current="true"]');
      if (current.offsetTop < people.scrollTop) people.scrollTop = current.offsetTop;
      else if (current.offsetTop + current.offsetHeight > people.scrollTop + people.clientHeight)
        people.scrollTop = current.offsetTop + current.offsetHeight - people.clientHeight;
    }
    const section = root.querySelector(".tabs [aria-current=page]");
    if (section && section.parentElement.scrollWidth > section.parentElement.clientWidth) section.parentElement.scrollLeft = Math.max(0, section.offsetLeft - section.parentElement.offsetLeft - 12);
    const tab = root.querySelector(".people-tabs [aria-pressed=true]");
    if (tab) tab.parentElement.scrollLeft = tab.offsetLeft - 12;
    document.body.classList.toggle("has-bar", !!root.querySelector("[data-decide]"));
    const tr = root.querySelector("[data-track]");
    if (tr) {
      const n = tr.children.length, c = root.querySelector("[data-count]");
      const mv = (x) => tr.scrollTo({ left: Math.max(0, Math.min(n - 1, Math.round(tr.scrollLeft / tr.clientWidth) + x)) * tr.clientWidth, behavior: reduced() ? "auto" : "smooth" });
      tr.addEventListener("scroll", () => { c.textContent = `${Math.round(tr.scrollLeft / tr.clientWidth) + 1} / ${n}`; }, { passive: true });
      tr.addEventListener("keydown", (e) => { if (e.key === "ArrowRight") { e.stopPropagation(); mv(1); } if (e.key === "ArrowLeft") { e.stopPropagation(); mv(-1); } });
      root.querySelector("[data-prev]").onclick = () => mv(-1);
      root.querySelector("[data-next]").onclick = () => mv(1);
    }
    if (top) window.scrollTo(0, 0);
  }
  function toast(msg, undoIds) {
    let t = document.querySelector("[data-toast]");
    if (!t) { t = document.createElement("div"); t.className = "toast"; t.setAttribute("role", "status"); t.setAttribute("aria-live", "polite"); t.dataset.toast = ""; t.hidden = true; document.body.appendChild(t); }
    t.innerHTML = `<span>${esc(msg)}</span>${undoIds ? `<button type="button" data-undo="${undoIds.join(",")}">Undo</button>` : ""}`;
    t.hidden = false;
    t.classList.remove("in"); void t.offsetWidth; t.classList.add("in");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { t.hidden = true; }, 5000);
  }
  const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2, 10));
  const add = (itemId, kind, text, ref) => {
    const e = { id: uid(), acct, itemId, who: viewer, kind, text, ref, at: new Date().toISOString() };
    events.push(e);
    api("POST", { id: e.id, acct: e.acct, itemId, kind, text, ref }).catch(() => {
      events = events.filter((x) => x.id !== e.id);
      render(false);
      toast("That didn’t save. Check your connection and try again.");
    });
    return e.id;
  };
  let syncing = false;
  const sync = () => {
    if (syncing) return; syncing = true;
    api("GET").then((r) => {
      const firstLoad = !salesLoaded || salesLoadError;
      salesLoaded = true;
      salesLoadError = false;
      const local = events.filter((e) => !r.events.some((x) => x.id === e.id) && Date.now() - Date.parse(e.at) < 15000);
      events = r.events.concat(local);
      const busy = document.activeElement && /^(TEXTAREA|INPUT)$/.test(document.activeElement.tagName);
      if (!busy || (firstLoad && route === "ch:Sales")) render(false);
    }).catch(() => {
      salesLoadError = true;
      if (route.startsWith("ch:") && (route !== "ch:Sales" || !salesEdits.has(salesId))) render(false);
    }).finally(() => { syncing = false; });
  };
  window.addEventListener("hashchange", () => {
    if (location.hash === "#sales" && A().items.some(i => i.sales)) {
      route = "ch:Sales";
      salesBrowsing = false;
      render();
    }
  });
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") sync(); });
  setInterval(() => { if (document.visibilityState === "visible") sync(); }, 45000);
  const takeBack = (ids) => ids.forEach((id) => { const e = events.find((x) => x.id === id); if (e) { const s0 = acct; acct = e.acct; add(e.itemId, "undo", "", id); acct = s0; } });
  function go(fn, dir) {
    if (!document.startViewTransition || reduced()) { fn(); return; }
    document.documentElement.dataset.dir = dir || "fade";
    skipAnim = true;
    document.startViewTransition(fn);
  }
  const toRoute = (to, dir) => go(() => { route = to; history.replaceState(null, "", "#" + (to === "ch:Sales" ? "sales" : encodeURIComponent(to))); if (!route.startsWith("item:") || !queue.includes(route.slice(5))) queue = []; render(); }, dir);
  const qMove = (i) => { const cur = queue.indexOf(route.slice(5)); if (queue[i]) go(() => { route = "item:" + queue[i]; render(); }, i > cur ? "next" : "prev"); };

  function act(k, id) {
    const its = items();
    if (k === "review") {
      queue = (id === "all" ? toApprove(its) : toApprove(its).filter((i) => navChannel(i.channel) === navChannel(id))).map((i) => i.id);
      if (queue.length) go(() => { route = "item:" + queue[0]; render(); });
      return;
    }
    if (k === "open") {
      const d = root.querySelector("[data-decide]");
      d.classList.add("writing");
      d.innerHTML = `<label class="sr" for="ch">What should change</label><textarea id="ch" rows="4" placeholder="${its.find(i=>i.id===id)?.sales ? "Explain the relationship, correct the role, or tell us why to hold this account." : "What should change? A line, a photo, a word."}"></textarea><p class="err" data-err hidden>Say what should change so Fran can act on it.</p>
        <div class="btns"><button class="btn pri" type="button" data-send="${id}">Send to Fran</button><button class="btn tx" type="button" data-cancel>Cancel</button></div>`;
      d.querySelector("textarea").focus(); return;
    }
    if (k === "all") {
      const ids = toApprove(its).filter((i) => navChannel(i.channel) === navChannel(id)).map((i) => add(i.id, "approve"));
      render(false); toast(`${cap(w(ids.length))} approved. Fran has them.`, ids); return;
    }
    const it = its.find((i) => i.id === id);
    if (!it) return;
    if (k === "undo") { if (it.decided) { takeBack([it.decided.id]); render(false); toast(`Taken back. ${it.title} needs your decision again.`); } return; }
    const evId = add(id, k);
    if (route === "item:" + id && queue.includes(id)) {
      const rest = queue.filter((x) => x !== id && items().find((i) => i.id === x && i.status === "Needs approval"));
      if (rest.length) { const nx = queue.indexOf(rest.find((x) => queue.indexOf(x) > queue.indexOf(id)) || rest[0]); go(() => { route = "item:" + queue[nx]; render(); }, "next"); toast(`Approved. ${rest.length} to go.`, [evId]); return; }
      go(() => { queue = []; route = "overview"; render(); }); toast("All done. Fran has them to schedule.", [evId]); return;
    }
    render(false);
    toast(it.sales ? "Review saved. No message has been sent." : k === "sent" ? `Thanks. Fran has it.` : `Approved. Fran schedules it.`, [evId]);
  }

  document.addEventListener("click", (e) => {
    const target = e.target;
    const meeting = target.closest("[data-meeting-person]");
    if (meeting) { salesMeetingOpen = true; selectPerson(meeting.dataset.meetingPerson); return; }
    const contentFilter = target.closest("[data-content-filter]");
    if (contentFilter) { contentFilters.set(route.slice(3), contentFilter.dataset.contentFilter); render(false); root.querySelector(".content-tabs [aria-pressed=true]")?.focus({preventScroll:true}); return; }
    const decision = target.closest("[data-review-action]");
    if (decision) { reviewAction(decision); return; }
    const open = target.closest("[data-sales-open]");
    if (open) {
      salesFilter = "all"; salesQuery = ""; salesId = open.dataset.salesOpen; salesBrowsing = false;
      toRoute("ch:Sales");
      return;
    }
    if (target.closest("[data-sales-retry]")) { location.reload(); return; }
    if (target.closest("[data-sales-clear]")) { salesQuery = ""; salesFilter = "all"; selectPerson("", true); return; }
    if (target.closest("[data-browse]")) { selectPerson(salesId, true); return; }
    const person = target.closest("[data-person]");
    if (person) { selectPerson(person.dataset.person); return; }
    const sf = target.closest("[data-sales-filter]");
    if (sf) { salesMeetingOpen = false; salesFilter = sf.dataset.salesFilter; selectPerson("", salesFilter === "all"); return; }
    const g = e.target.closest("[data-go]");
    if (g) { e.preventDefault(); if (g.dataset.go === "ch:Sales" && route !== "ch:Sales" && salesFilter === "meetings") salesMeetingOpen = false; toRoute(g.dataset.go); return; }
    const op = e.target.closest("[data-open]");
    if (op) { e.preventDefault(); acct = op.dataset.open; route = "overview"; render(); return; }
    const u = e.target.closest("[data-undo]");
    if (u) { takeBack(u.dataset.undo.split(",")); render(false); toast("Undone."); return; }
    const q = e.target.closest("[data-q]");
    if (q) { qMove(+q.dataset.q); return; }
    const a = e.target.closest("[data-act]");
    if (a) { const [k, id] = a.dataset.act.split(":"); act(k, id); return; }
    const s = e.target.closest("[data-send]");
    if (s) { const ta = root.querySelector("#ch"); const v = ta.value.trim(); if (!v) { root.querySelector("[data-err]").hidden = false; ta.focus(); return; } const ev = add(s.dataset.send, "changes", v); render(false); toast("Sent to Fran. A new version comes back here.", [ev]); return; }
    if (e.target.closest("[data-cancel]")) { render(false); return; }
  });
  document.addEventListener("keydown", (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey || /^(TEXTAREA|INPUT)$/.test(document.activeElement && document.activeElement.tagName)) return;
    if (!route.startsWith("item:")) return;
    const id = route.slice(5), qi = queue.indexOf(id);
    if ((e.key === "a" || e.key === "A") && root.querySelector(`[data-decide] [data-act="approve:${id}"]`)) { e.preventDefault(); act("approve", id); }
    else if (e.key === "ArrowRight" && qi >= 0 && qi < queue.length - 1) qMove(qi + 1);
    else if (e.key === "ArrowLeft" && qi > 0) qMove(qi - 1);
    else if (e.key === "Escape") toRoute(qi >= 0 ? "overview" : "ch:" + (items().find((i) => i.id === id) || {}).channel);
  });
  document.addEventListener("submit", async (e) => {
    e.preventDefault();
    const f = e.target;
    if (f.dataset.note) {
      const ta = f.querySelector("textarea"), button = f.querySelector("button"), status = f.querySelector(".comment-status");
      const text = ta.value.trim(); if (!text) { ta.focus(); return; }
      if (button.disabled) return;
      button.disabled = true; ta.readOnly = true; status.textContent = "Saving your comment…";
      const account = acct;
      try {
        const result = await api("POST", { id: uid(), acct: account, itemId: f.dataset.note, kind: "note", text });
        if (!result.ok || !result.event) throw new Error("Not saved");
        if (!events.some(x=>x.id===result.event.id)) events.push(result.event);
        if (acct === account) render(false);
        toast("Comment saved to this piece’s history.");
      } catch {
        button.disabled = false; ta.readOnly = false;
        status.textContent = "Your comment could not be saved. Your text is still here. Please try again.";
      }
      return;
    }
  });
  render();
  sync();
})();
