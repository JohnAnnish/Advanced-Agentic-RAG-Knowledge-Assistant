// =========================================================================
// UI State, Live Backend Mode & Safe DOM Rendering
// =========================================================================
let liveApiUrl = null;

document.addEventListener("DOMContentLoaded", () => {
  renderDocsModal();
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeDocsModal();
  });
  const params = new URLSearchParams(window.location.search);
  const paramApi = params.get("api");
  const savedUrl = localStorage.getItem("rag_api_url");
  const candidate = paramApi || savedUrl;

  if (candidate && !candidate.includes("localhost") && !candidate.includes("127.0.0.1")) {
    document.getElementById("apiUrl").value = candidate;
    verifyAndActivateBackend(candidate, true);
  } else if (savedUrl) {
    document.getElementById("apiUrl").value = savedUrl;
  }
});

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatMarkdownSafe(text) {
  let safe = escapeHtml(text);
  safe = safe.replace(/\*\*(.+?)\*\*/g, '<strong class="text-white font-semibold">$1</strong>');
  safe = safe.replace(/`([^`]+)`/g, '<code class="inline-block text-[11px] px-1.5 py-0.5 rounded bg-slate-800 text-blue-300 border border-slate-700 whitespace-nowrap">$1</code>');
  safe = safe.replace(/\n/g, "<br>");
  return safe;
}

function setModeBadge(isLive, label) {
  const badge = document.getElementById("modeBadge");
  if (isLive) {
    badge.className = "inline-flex items-center gap-1.5 text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-blue-500/15 text-blue-300 border border-blue-500/30";
    badge.innerHTML = `<span class="w-1.5 h-1.5 rounded-full bg-blue-400 animate-pulse"></span> ${escapeHtml(label)}`;
  } else {
    badge.className = "inline-flex items-center gap-1.5 text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30";
    badge.innerHTML = `<span class="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span> ${escapeHtml(label)}`;
  }
}

function toggleSettings() {
  document.getElementById("settingsPanel").classList.toggle("hidden");
}

function showSettingsMsg(msg, isError = false) {
  const el = document.getElementById("settingsMsg");
  el.textContent = msg;
  el.className = `text-xs ${isError ? "text-amber-300" : "text-emerald-300"}`;
  el.classList.remove("hidden");
}

async function verifyAndActivateBackend(rawUrl, silent = false) {
  const clean = rawUrl.trim().replace(/\/+$/, "");
  if (!clean) return;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const res = await fetch(`${clean}/health`, { signal: controller.signal });
    clearTimeout(timer);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    liveApiUrl = clean;
    localStorage.setItem("rag_api_url", clean);
    setModeBadge(true, "Live FastAPI Connected");
    if (!silent) showSettingsMsg(`Connected to ${clean} (/health OK).`);
  } catch (err) {
    liveApiUrl = null;
    setModeBadge(false, "Interactive Demo (8 Policy PDFs)");
    if (!silent) {
      showSettingsMsg(`Could not reach ${clean}/health (${err.message}). Staying in built-in Interactive Demo mode.`, true);
    }
  }
}

function connectBackend() {
  const url = document.getElementById("apiUrl").value;
  if (!url.trim()) {
    useClientDemo();
    return;
  }
  verifyAndActivateBackend(url, false);
}

function useClientDemo() {
  liveApiUrl = null;
  localStorage.removeItem("rag_api_url");
  setModeBadge(false, "Interactive Demo (8 Policy PDFs)");
  showSettingsMsg("Switched to built-in Interactive Demo engine over all 8 Northstar PDFs.");
}

async function ingestBackend() {
  if (!liveApiUrl) {
    showSettingsMsg(`The demo already has ${CORPUS.length} sample chunks indexed. Connect to a live FastAPI URL first to run /ingest.`);
    return;
  }
  const btn = document.getElementById("ingestBtn");
  btn.disabled = true;
  try {
    const res = await fetch(`${liveApiUrl}/ingest`, { method: "POST" });
    const data = await res.json();
    if (data.status === "error") {
      showSettingsMsg(`Remote /ingest failed: ${data.message}`, true);
    } else {
      showSettingsMsg(`Remote /ingest succeeded (${data.documents} chunks indexed).`);
    }
  } catch (err) {
    showSettingsMsg(`Remote /ingest error: ${err.message}`, true);
  } finally {
    btn.disabled = false;
  }
}

function buildTraceHTML(trace) {
  if (!trace) return "";
  const cacheBadge = trace.cacheHit
    ? `<span class="trace-pill text-[11px] px-2 py-0.5 rounded bg-cyan-500/15 text-cyan-300 border border-cyan-500/30">CACHE HIT · ${trace.latencyMs}ms</span>`
    : `<span class="trace-pill text-[11px] px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700">PASSES: ${trace.attempts} · ${trace.latencyMs}ms</span>`;

  const gradeBadge = trace.grade === "yes"
    ? `<span class="trace-pill text-[11px] px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">GRADER: RELEVANT</span>`
    : `<span class="trace-pill text-[11px] px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30">GRADER: INSUFFICIENT</span>`;

  const stepRows = trace.steps.map(st => {
    const chunksHtml = st.topChunks.map(c => `
      <div class="flex items-center justify-between gap-2 text-[11px] py-1 border-t border-slate-800/80">
        <span class="text-slate-300 truncate">${escapeHtml(c.source)} · <span class="text-slate-400">${escapeHtml(c.section)}</span></span>
        <span class="trace-pill text-blue-300 shrink-0">score=${c.score.toFixed(2)} ${c.bm25Rank ? `BM25#${c.bm25Rank}` : ""}${c.vecRank ? ` Vec#${c.vecRank}` : ""}</span>
      </div>
    `).join("");

    return `
      <div class="rounded-lg bg-slate-950/70 border border-slate-800 p-2.5 space-y-1.5">
        <div class="flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <span class="font-semibold text-slate-200">Attempt ${st.attempt}: Retrieve (BM25 + Semantic → RRF → Rerank)</span>
          <span class="trace-pill ${st.grade === "yes" ? "text-emerald-300" : "text-amber-300"}">grade=${st.grade} (top=${st.topScore.toFixed(2)})</span>
        </div>
        <div class="text-[11px] text-slate-400">Query: <span class="text-slate-200">"${escapeHtml(st.queryUsed)}"</span></div>
        <div>${chunksHtml}</div>
      </div>
    `;
  }).join("");

  const rewriteNote = trace.rewrittenQuery
    ? `<div class="text-[11px] text-amber-300/90"><i class="fas fa-arrows-rotate mr-1"></i> Triggered Query Rewrite → <code class="bg-slate-950 px-1.5 py-0.5 rounded text-amber-200">${escapeHtml(trace.rewrittenQuery)}</code></div>`
    : "";

  return `
    <details class="mt-3 pt-3 border-t border-slate-800/90 group">
      <summary class="cursor-pointer list-none flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400 hover:text-slate-200 select-none">
        <span class="flex items-center gap-1.5">
          <i class="fas fa-chevron-right text-[10px] transition-transform group-open:rotate-90"></i>
          <span>LangGraph Execution Trace</span>
        </span>
        <span class="flex items-center gap-1.5">${cacheBadge}${gradeBadge}</span>
      </summary>
      <div class="mt-3 space-y-2">
        ${rewriteNote}
        ${stepRows}
      </div>
    </details>
  `;
}

function appendUserMessage(text) {
  const list = document.getElementById("messageList");
  const wrap = document.createElement("div");
  wrap.className = "flex justify-end";
  wrap.innerHTML = `
    <div class="max-w-[85%] sm:max-w-[75%] rounded-2xl rounded-br-sm bg-blue-600 text-white px-4 py-3 text-sm shadow-md">
      ${formatMarkdownSafe(text)}
    </div>
  `;
  list.appendChild(wrap);
  scrollToBottom();
}

function appendLoader() {
  const list = document.getElementById("messageList");
  const wrap = document.createElement("div");
  wrap.className = "message-loader flex items-start gap-3";
  wrap.innerHTML = `
    <div class="w-8 h-8 rounded-lg bg-blue-500/20 border border-blue-400/30 flex items-center justify-center text-blue-300 shrink-0">
      <i class="fas fa-robot text-xs"></i>
    </div>
    <div class="glass-card rounded-2xl rounded-tl-sm px-4 py-3 text-sm text-slate-300 flex items-center gap-2.5">
      <div class="loader"></div>
      <span>Running Hybrid Retrieval → RRF → Rerank → Grade...</span>
    </div>
  `;
  list.appendChild(wrap);
  scrollToBottom();
}

function removeLoader() {
  document.querySelectorAll(".message-loader").forEach(el => el.remove());
}

function appendAssistantMessage(answer, trace = null, sourceNote = null) {
  const list = document.getElementById("messageList");
  const wrap = document.createElement("div");
  wrap.className = "flex items-start gap-3";
  const noteHtml = sourceNote ? `<div class="text-[11px] text-slate-400 mt-2">${escapeHtml(sourceNote)}</div>` : "";
  wrap.innerHTML = `
    <div class="w-8 h-8 rounded-lg bg-blue-500/20 border border-blue-400/30 flex items-center justify-center text-blue-300 shrink-0 mt-0.5">
      <i class="fas fa-robot text-xs"></i>
    </div>
    <div class="glass-card rounded-2xl rounded-tl-sm p-4 text-sm text-slate-200 leading-relaxed max-w-[90%] sm:max-w-[82%] shadow-lg">
      <div>${formatMarkdownSafe(answer)}</div>
      ${noteHtml}
      ${buildTraceHTML(trace)}
    </div>
  `;
  list.appendChild(wrap);
  scrollToBottom();
}

function scrollToBottom() {
  const box = document.getElementById("chatBox");
  box.scrollTop = box.scrollHeight;
}

function askSample(q) {
  const input = document.getElementById("userInput");
  input.value = q;
  sendMessage();
}

function handleSubmit(e) {
  e.preventDefault();
  sendMessage();
}

async function sendMessage() {
  const input = document.getElementById("userInput");
  const btn = document.getElementById("sendBtn");
  const question = input.value.trim();
  if (!question) return;

  input.value = "";
  input.disabled = true;
  btn.disabled = true;
  appendUserMessage(question);
  appendLoader();

  try {
    if (liveApiUrl) {
      const res = await fetch(`${liveApiUrl}/ask`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question })
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      removeLoader();
      appendAssistantMessage(data.answer, null, `Answered by live backend (${liveApiUrl})`);
    } else {
      await new Promise(r => setTimeout(r, 320));
      const result = runLocalAgenticRag(question);
      removeLoader();
      appendAssistantMessage(result.answer, result);
    }
  } catch (err) {
    // Automatic graceful fallback to built-in engine if live backend went offline
    const result = runLocalAgenticRag(question);
    removeLoader();
    appendAssistantMessage(
      result.answer,
      result,
      `Live API unreachable (${err.message}); answered using built-in Client Demo engine.`
    );
  } finally {
    input.disabled = false;
    btn.disabled = false;
    input.focus();
  }
}

function resetChat() {
  const list = document.getElementById("messageList");
  while (list.children.length > 1) {
    list.removeChild(list.lastChild);
  }
}

// =========================================================================
// Knowledge Base Viewer Modal
// =========================================================================
function renderDocsModal() {
  const byFile = new Map();
  for (const chunk of CORPUS) {
    if (!byFile.has(chunk.source)) byFile.set(chunk.source, []);
    byFile.get(chunk.source).push(chunk);
  }

  const body = document.getElementById("docsModalBody");
  body.innerHTML = "";
  for (const [source, chunks] of byFile.entries()) {
    const card = document.createElement("div");
    card.className = "rounded-xl bg-slate-900/90 border border-slate-800 p-4 flex flex-col justify-between gap-3";
    const sectionsHtml = chunks.map(c =>
      `<div class="text-xs text-slate-300"><span class="text-blue-300 font-medium">${escapeHtml(c.section)}:</span> ${escapeHtml(c.content)}</div>`
    ).join("");
    card.innerHTML = `
      <div class="space-y-2">
        <div class="flex items-center justify-between gap-2">
          <div class="font-semibold text-sm text-white flex items-center gap-2 truncate">
            <i class="fas fa-file-pdf text-rose-400"></i>
            <span class="truncate">${escapeHtml(source)}</span>
          </div>
          <span class="text-[10px] px-2 py-0.5 rounded bg-slate-800 text-slate-400 shrink-0">${escapeHtml(chunks[0].department)}</span>
        </div>
        <div class="space-y-1.5 max-h-44 overflow-y-auto pr-1">${sectionsHtml}</div>
      </div>
      <button class="ask-doc-btn text-xs text-left text-blue-300 hover:text-blue-200 font-medium pt-2 border-t border-slate-800">
        <i class="fas fa-sparkles mr-1"></i> Ask about ${escapeHtml(source.replace(/_/g, " ").replace(".pdf", ""))} →
      </button>
    `;
    card.querySelector(".ask-doc-btn").addEventListener("click", () => {
      closeDocsModal();
      askSample(`Summarize the key policies in ${source.replace(/_/g, " ").replace(".pdf", "")}`);
    });
    body.appendChild(card);
  }
}

function openDocsModal() {
  document.getElementById("docsModal").classList.remove("hidden");
}

function closeDocsModal() {
  document.getElementById("docsModal").classList.add("hidden");
}
