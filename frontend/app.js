// =========================================================================
// UI State, Live Backend Mode & Safe DOM Rendering
// =========================================================================
let liveApiUrl = null;

function frontendInit(){
  document.addEventListener("keydown",function(e){if(e.key==="Escape")closeDocsModal()});
  const params=new URLSearchParams(window.location.search);
  const candidate=params.get("api")||localStorage.getItem("rag_api_url")||window.RAG_API_BASE_URL||"";
  document.getElementById("apiUrl").value=candidate;
  if(candidate)verifyAndActivateBackend(candidate,true);
  else setModeBadge(false,"Backend not configured");
}
document.addEventListener("DOMContentLoaded",frontendInit);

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

function setModeBadge(isLive,label){
  const badge=document.getElementById("modeBadge");
  badge.className=isLive
    ?"inline-flex items-center gap-1.5 text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30"
    :"inline-flex items-center gap-1.5 text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30";
  badge.textContent=label;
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

async function verifyAndActivateBackend(rawUrl,silent=false){
  const url=rawUrl.trim().replace(/\/+$/,"");
  if(!/^https:\/\//.test(url)&&!/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(url)){
    showSettingsMsg("Use a Render HTTPS URL.",true);
    return false;
  }
  setModeBadge(false,"Connecting to Gemini backend...");
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),90000);
  try{
    const response=await fetch(url+"/health",{signal:controller.signal});
    if(!response.ok)throw new Error("HTTP "+response.status);
    const status=await response.json();
    if(!status.configured)throw new Error("Gemini API key not set on the backend");
    liveApiUrl=url;
    localStorage.setItem("rag_api_url",url);
    setModeBadge(true,"Gemini AI Connected");
    if(!silent)showSettingsMsg("Connected to FastAPI with "+status.documents+" source PDFs.");
    return true;
  }catch(error){
    liveApiUrl=null;
    setModeBadge(false,"AI backend unavailable");
    showSettingsMsg("Backend unavailable: "+error.message+". No simulated answers will be generated.",true);
    return false;
  }finally{clearTimeout(timer)}
}

function connectBackend(){
  const url=document.getElementById("apiUrl").value.trim();
  if(!url){showSettingsMsg("Enter your Render backend URL.",true);return;}
  verifyAndActivateBackend(url);
}

async function ingestBackend(){
  if(!liveApiUrl){showSettingsMsg("Connect to the backend first.",true);return;}
  const button=document.getElementById("ingestBtn");
  button.disabled=true;
  try{
    const response=await fetch(liveApiUrl+"/health");
    if(!response.ok)throw new Error("HTTP "+response.status);
    const status=await response.json();
    showSettingsMsg(status.indexed
      ?"Vector index is active. Source PDFs: "+status.documents
      :"Index will be created automatically on the first question. Source PDFs: "+status.documents);
  }catch(error){showSettingsMsg(error.message,true)}
  finally{button.disabled=false}
}

function buildTraceHTML(trace){
  if(!Array.isArray(trace)||!trace.length)return "";
  const steps=trace.map(function(step,i){
    const info=Object.entries(step).filter(([key])=>key!=="stage").map(([key,value])=>escapeHtml(key)+": "+escapeHtml(value)).join(" · ");
    return '<div class="rounded-lg bg-slate-950/70 border border-slate-800 p-2.5 text-[11px]"><strong class="text-blue-300">'+
      (i+1)+'. '+escapeHtml(String(step.stage).replace(/_/g," "))+'</strong><div class="text-slate-300 mt-1">'+info+'</div></div>';
  }).join("");
  return '<details class="mt-3 pt-3 border-t border-slate-800/90"><summary class="cursor-pointer text-xs text-slate-400">Actual LangGraph Execution Trace</summary><div class="mt-3 space-y-2">'+steps+'</div></details>';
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

function appendAssistantMessage(answer, trace = null, sourceNote = null, sources = []) {
  const list = document.getElementById("messageList");
  const wrap = document.createElement("div");
  wrap.className = "flex items-start gap-3";
  const sourceHtml = sources.length ? '<div class="text-xs mt-3 pt-2 border-t border-slate-800 text-blue-300">Sources: ' +
    sources.map(src => '<a class="underline mr-2" target="_blank" rel="noopener noreferrer" href="' +
      escapeHtml(liveApiUrl + '/documents/' + encodeURIComponent(src.source)) + '">' +
      escapeHtml('[' + src.id + '] ' + src.source + ', page ' + src.page) + '</a>').join('') +
    '</div>' : "";
  const noteHtml = sourceNote ? `<div class="text-[11px] text-slate-400 mt-2">${escapeHtml(sourceNote)}</div>` : "";
  wrap.innerHTML = `
    <div class="w-8 h-8 rounded-lg bg-blue-500/20 border border-blue-400/30 flex items-center justify-center text-blue-300 shrink-0 mt-0.5">
      <i class="fas fa-robot text-xs"></i>
    </div>
    <div class="glass-card rounded-2xl rounded-tl-sm p-4 text-sm text-slate-200 leading-relaxed max-w-[90%] sm:max-w-[82%] shadow-lg">
      <div>${formatMarkdownSafe(answer)}</div>
      ${noteHtml}
      ${sourceHtml}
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

async function sendMessage(){
  const input=document.getElementById("userInput");
  const button=document.getElementById("sendBtn");
  const question=input.value.trim();
  if(!question)return;
  input.value="";
  input.disabled=true;
  button.disabled=true;
  appendUserMessage(question);
  appendLoader();
  try{
    if(!liveApiUrl){
      const url=document.getElementById("apiUrl").value.trim()||window.RAG_API_BASE_URL||"";
      if(!url||!(await verifyAndActivateBackend(url,true)))throw new Error("Live backend is not connected. Configure the Render URL in Backend API.");
    }
    const controller=new AbortController();
    const timer=setTimeout(()=>controller.abort(),150000);
    let response;
    try{
      response=await fetch(liveApiUrl+"/ask",{
        method:"POST",
        headers:{"Content-Type":"application/json"},
        body:JSON.stringify({question:question}),
        signal:controller.signal,
      });
    }finally{clearTimeout(timer)}
    let data={};
    try{data=await response.json()}catch(e){}
    if(!response.ok)throw new Error(data.detail||"Backend error HTTP "+response.status);
    if(typeof data.answer!=="string")throw new Error("Invalid AI response");
    removeLoader();
    appendAssistantMessage(data.answer,data.trace,"Generated by the Gemini API",data.sources||[]);
  }catch(error){
    removeLoader();
    appendAssistantMessage("Unable to answer: "+error.message,null,"No simulated answer was generated.");
  }finally{
    input.disabled=false;
    button.disabled=false;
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
async function renderDocsModal(){
  const body=document.getElementById("docsModalBody");
  body.textContent="Loading PDF catalog...";
  if(!liveApiUrl){body.textContent="Connect to your live FastAPI backend to view documents.";return}
  try{
    const response=await fetch(liveApiUrl+"/documents");
    if(!response.ok)throw new Error("HTTP "+response.status);
    const result=await response.json();
    body.innerHTML="";
    for(const item of result.documents){
      const card=document.createElement("div");
      card.className="rounded-xl bg-slate-900/90 border border-slate-800 p-4 flex flex-col justify-between gap-3";
      const source=String(item.source);
      const heading=document.createElement("div");
      heading.className="font-semibold text-sm text-white";
      heading.textContent=source;
      card.appendChild(heading);
      const dept=document.createElement("div");
      dept.className="text-xs text-slate-400";
      dept.textContent=String(item.department||"General");
      card.appendChild(dept);
      const link=document.createElement("a");
      link.className="text-xs text-blue-300 hover:underline";
      link.textContent="Open source PDF →";
      link.href=liveApiUrl+"/documents/"+encodeURIComponent(source);
      link.target="_blank";link.rel="noopener noreferrer";
      card.appendChild(link);
      body.appendChild(card);
    }
  }catch(error){body.textContent="PDF catalog unavailable: "+error.message}
}

function openDocsModal() {
  document.getElementById("docsModal").classList.remove("hidden");
  renderDocsModal();
}

function closeDocsModal() {
  document.getElementById("docsModal").classList.add("hidden");
}
