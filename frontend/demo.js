// =========================================================================
// Client-Side Hybrid Retrieval + LangGraph Pipeline Simulation
// =========================================================================
const STOPWORDS = new Set([
  "a","an","and","are","as","at","be","by","can","could","details","do","document",
  "documents","does","explain","for","from","get","give","guideline","guidelines",
  "how","i","if","in","info","information","is","it","key","list","long","many",
  "may","me","much","my","northstar","of","on","or","our","please","policies",
  "policy","rule","rules","should","so","summarize","summary","tell","that","the",
  "their","them","these","they","this","to","up","we","what","when","where",
  "which","who","will","with","would","you","your","about","company"
]);

const SEMANTIC_SYNONYMS = {
  pto: ["annual", "leave", "paid", "days"],
  vacation: ["annual", "leave", "paid", "holiday"],
  holiday: ["public", "holidays", "leave"],
  holidays: ["public", "leave"],
  wfh: ["remote", "work", "remotely", "three", "days"],
  hybrid: ["remote", "work", "remotely"],
  home: ["remote", "work", "remotely"],
  hotel: ["accommodation", "domestic", "night", "reimbursable"],
  stay: ["accommodation", "hotel", "overnight"],
  lodging: ["accommodation", "hotel"],
  flight: ["air", "travel", "economy", "airfare"],
  flights: ["air", "travel", "economy", "airfare"],
  airfare: ["air", "travel", "economy"],
  cab: ["ground", "transportation", "ride", "local", "travel"],
  taxi: ["ground", "transportation", "ride", "local", "travel"],
  uber: ["ride", "services", "ground", "transportation"],
  commute: ["local", "travel", "public", "transportation"],
  lunch: ["meals", "meal", "reimbursable", "per", "diem"],
  dinner: ["meals", "meal", "reimbursable", "per", "diem"],
  food: ["meals", "meal", "allowance", "per", "diem"],
  meal: ["meals", "reimbursable", "allowance", "inr"],
  meals: ["meal", "reimbursable", "allowance", "inr"],
  course: ["learning", "allowance", "courses", "certifications"],
  courses: ["learning", "allowance", "certifications"],
  training: ["learning", "allowance", "onboarding", "security"],
  conference: ["learning", "allowance", "conferences"],
  certification: ["learning", "allowance", "certifications"],
  certifications: ["learning", "allowance"],
  mfa: ["multi-factor", "authentication", "password", "passwords"],
  "2fa": ["multi-factor", "authentication", "password"],
  password: ["passwords", "12", "characters", "unique", "multi-factor"],
  passwords: ["password", "12", "characters", "unique"],
  laptop: ["device", "devices", "endpoint", "software", "installation"],
  computer: ["device", "devices", "system", "systems"],
  hack: ["incident", "reporting", "security", "phishing"],
  breach: ["incident", "reporting", "security"],
  phish: ["phishing", "links", "security"],
  maternity: ["parental", "support", "leave"],
  paternity: ["parental", "support", "leave"],
  insurance: ["health", "coverage"],
  medical: ["health", "coverage", "sick", "leave"],
  ill: ["sick", "leave"],
  retirement: ["retirement", "savings", "program"],
  probation: ["probationary", "six-month", "period"],
  hiring: ["recruitment", "process", "onboarding"],
  interview: ["recruitment", "process", "interviews"],
  install: ["software", "installation", "approval"],
  claim: ["expense", "claims", "reimbursable", "reimbursement", "receipts"],
  reimburse: ["reimbursable", "reimbursement", "expense", "claims"],
  reimbursement: ["reimbursable", "expense", "claims", "travel"],
  carryover: ["carry", "forward", "unused", "march"],
  rollover: ["carry", "forward", "unused", "march"],
  schedule: ["working", "hours", "monday", "friday"],
  timing: ["working", "hours", "schedule"],
  timings: ["working", "hours", "schedule"]
};

function normalizeToken(tok) {
  let t = tok.toLowerCase();
  if (t.length > 4 && t.endsWith("ies")) t = t.slice(0, -3) + "y";
  else if (t.length > 4 && t.endsWith("ing")) t = t.slice(0, -3);
  else if (t.length > 4 && t.endsWith("s") && !t.endsWith("ss")) t = t.slice(0, -1);
  return t;
}

function tokenize(text, dropStopwords = true) {
  const raw = (text.toLowerCase().match(/[a-z0-9-]+/g) || []);
  const out = [];
  for (const tok of raw) {
    if (dropStopwords && STOPWORDS.has(tok)) continue;
    out.push(tok);
  }
  return out;
}

function stemTokens(tokens) {
  return tokens.map(normalizeToken);
}

// Build BM25 index over CORPUS
const DOC_TEXTS = CORPUS.map(c => `${c.source.replace(/_/g, " ").replace(".pdf", "")} ${c.section} ${c.content}`);
const DOC_TOKENS = DOC_TEXTS.map(t => stemTokens(tokenize(t, false)));
const AVG_DL = DOC_TOKENS.reduce((s, d) => s + d.length, 0) / DOC_TOKENS.length;
const DF = new Map();
for (const tokens of DOC_TOKENS) {
  for (const u of new Set(tokens)) {
    DF.set(u, (DF.get(u) || 0) + 1);
  }
}

function bm25Search(query, topK = 10) {
  const qTokens = stemTokens(tokenize(query, true));
  const N = CORPUS.length;
  const k1 = 1.5, b = 0.75;
  const scored = CORPUS.map((doc, idx) => {
    const dToks = DOC_TOKENS[idx];
    const tfMap = new Map();
    for (const t of dToks) tfMap.set(t, (tfMap.get(t) || 0) + 1);
    let score = 0;
    for (const qt of qTokens) {
      const tf = tfMap.get(qt) || 0;
      if (!tf) continue;
      const df = DF.get(qt) || 0;
      const idf = Math.log((N - df + 0.5) / (df + 0.5) + 1);
      score += idf * ((tf * (k1 + 1)) / (tf + k1 * (1 - b + b * (dToks.length / AVG_DL))));
    }
    return { doc, score };
  }).filter(x => x.score > 0);
  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, topK);
}

function expandQuery(query) {
  const base = tokenize(query, true);
  const expanded = new Set(base);
  for (const tok of base) {
    if (SEMANTIC_SYNONYMS[tok]) {
      for (const syn of SEMANTIC_SYNONYMS[tok]) expanded.add(syn);
    }
  }
  return Array.from(expanded);
}

function vectorSearch(query, topK = 10) {
  const qExpanded = stemTokens(expandQuery(query));
  const qSet = new Set(qExpanded);
  const scored = CORPUS.map((doc, idx) => {
    const dSet = new Set(DOC_TOKENS[idx]);
    let weightedOverlap = 0;
    for (const qt of qSet) {
      if (dSet.has(qt)) {
        const df = DF.get(qt) || 1;
        weightedOverlap += Math.log(CORPUS.length / df + 1);
      }
    }
    const norm = Math.sqrt(Math.max(1, qSet.size)) * Math.sqrt(Math.max(1, dSet.size));
    const score = weightedOverlap / norm;
    return { doc, score };
  }).filter(x => x.score > 0);
  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, topK);
}

function rrfFuse(bm25Hits, vecHits, k = 60) {
  const map = new Map();
  const addList = (list, origin) => {
    list.forEach((item, idx) => {
      const rank = idx + 1;
      const prev = map.get(item.doc.id) || { doc: item.doc, rrf: 0, bm25Rank: null, vecRank: null };
      prev.rrf += 1 / (k + rank);
      if (origin === "bm25") prev.bm25Rank = rank;
      if (origin === "vec") prev.vecRank = rank;
      map.set(item.doc.id, prev);
    });
  };
  addList(bm25Hits, "bm25");
  addList(vecHits, "vec");
  return Array.from(map.values()).sort((a, b) => b.rrf - a.rrf).slice(0, 8);
}

function rerankCandidates(query, fused) {
  const qTerms = stemTokens(tokenize(query, true));
  const expanded = stemTokens(expandQuery(query));
  const uniqueQ = Array.from(new Set(qTerms));
  const uniqueExp = Array.from(new Set(expanded));

  return fused.map(entry => {
    const docLabel = `${entry.doc.source.replace(/_/g, " ").replace(".pdf", "")} ${entry.doc.department}`;
    const hay = `${docLabel} ${entry.doc.section} ${entry.doc.content}`.toLowerCase();
    const hayStems = new Set(stemTokens(tokenize(hay, false)));
    const secStems = new Set(stemTokens(tokenize(`${docLabel} ${entry.doc.section}`, false)));

    let rawHits = 0;
    let secHits = 0;
    for (const t of uniqueQ) {
      if (hayStems.has(t)) rawHits++;
      if (secStems.has(t)) secHits++;
    }
    let expHits = 0;
    for (const t of uniqueExp) {
      if (hayStems.has(t)) expHits++;
    }

    const directCov = uniqueQ.length ? rawHits / uniqueQ.length : 0;
    const expCov = uniqueExp.length ? expHits / uniqueExp.length : 0;
    const secBonus = uniqueQ.length ? (secHits / uniqueQ.length) * 0.22 : 0;
    const rrfNorm = Math.min(1, entry.rrf / 0.032);
    const rerankScore = Number((0.48 * Math.max(directCov, expCov * 0.9) + 0.30 * rrfNorm + secBonus).toFixed(3));
    return { ...entry, rerankScore, directHits: rawHits, expHits };
  }).sort((a, b) => b.rerankScore - a.rerankScore).slice(0, 5);
}

function rewriteQuery(query) {
  const expanded = expandQuery(query);
  const baseSet = new Set(tokenize(query, true));
  const additions = expanded.filter(t => !baseSet.has(t));
  if (additions.length > 0) {
    return `${query.trim()} ${additions.slice(0, 6).join(" ")}`;
  }
  return `${query.trim()} company policy employee guidelines`;
}

// Semantic cache keyed by sorted stemmed query tokens
const queryCache = new Map();

function runLocalAgenticRag(question) {
  const started = performance.now();
  const cacheKey = stemTokens(tokenize(question, true)).sort().join("|") || question.trim().toLowerCase();
  if (queryCache.has(cacheKey)) {
    const cached = queryCache.get(cacheKey);
    return {
      ...cached,
      cacheHit: true,
      latencyMs: Math.max(1, Math.round(performance.now() - started))
    };
  }

  const steps = [];
  let currentQuery = question;
  let attempts = 0;
  let finalTop = [];
  let grade = "no";
  let rewrittenQuery = null;

  const rawOrigTerms = Array.from(new Set(tokenize(question, true)));
  const origTerms = Array.from(new Set(stemTokens(rawOrigTerms)));
  const isKnownTerm = (raw, stem) => DF.has(stem) || Boolean(SEMANTIC_SYNONYMS[raw]) || Boolean(SEMANTIC_SYNONYMS[stem]);
  const missingTerms = rawOrigTerms.filter((raw, idx) => !isKnownTerm(raw, normalizeToken(raw)));
  const knownTerms = rawOrigTerms.filter((raw, idx) => isKnownTerm(raw, normalizeToken(raw)));
  const ungroundedOutOfScope = missingTerms.length > knownTerms.length && missingTerms.length >= 2;

  while (attempts < 2) {
    attempts++;
    const bm25Hits = bm25Search(currentQuery, 8);
    const vecHits = vectorSearch(currentQuery, 8);
    const fused = rrfFuse(bm25Hits, vecHits);
    const reranked = rerankCandidates(currentQuery, fused);

    const topScore = reranked[0]?.rerankScore || 0;
    const directHitRatio = origTerms.length ? (reranked[0]?.directHits || 0) / origTerms.length : 0;
    const strongMatch =
      !ungroundedOutOfScope &&
      topScore >= 0.36 &&
      (attempts === 2 ? (reranked[0]?.directHits >= 1 || reranked[0]?.expHits >= 2) : directHitRatio >= 0.35);
    grade = strongMatch ? "yes" : "no";

    steps.push({
      attempt: attempts,
      queryUsed: currentQuery,
      bm25Count: bm25Hits.length,
      vectorCount: vecHits.length,
      fusedCount: fused.length,
      topScore,
      grade,
      topChunks: reranked.slice(0, 3).map(r => ({
        source: r.doc.source,
        section: r.doc.section,
        score: r.rerankScore,
        bm25Rank: r.bm25Rank,
        vecRank: r.vecRank
      }))
    });

    finalTop = reranked;
    if (grade === "yes") break;

    if (attempts === 1) {
      rewrittenQuery = rewriteQuery(question);
      currentQuery = rewrittenQuery;
    }
  }

  const topScoreFinal = finalTop[0]?.rerankScore || 0;
  const meaningful = ungroundedOutOfScope
    ? []
    : finalTop.filter(r =>
        r.rerankScore >= Math.max(0.30, topScoreFinal * 0.68) &&
        (r.directHits >= 1 || r.expHits >= 2)
      );
  let answer = "";

  if (meaningful.length === 0) {
    answer =
      "The retrieved Northstar Technologies policy documents do not contain sufficient context to answer this question.\n\n" +
      "You can ask about **working hours, annual/sick leave, remote work, probation, onboarding, meals/hotel/travel reimbursements, INR 25,000 learning allowance, health benefits, passwords/MFA, device security, or acceptable use**—or inspect all 8 PDFs in the **Knowledge Base** drawer.";
  } else {
    const selected = meaningful.slice(0, 3);
    const bullets = selected.map(item =>
      `• **${item.doc.section}**: ${item.doc.content} \`[${item.doc.source}, page ${item.doc.page}]\``
    );
    answer = bullets.join("\n\n");
  }

  const payload = {
    answer,
    cacheHit: false,
    attempts,
    rewrittenQuery,
    grade,
    steps,
    sources: meaningful.slice(0, 3).map(m => m.doc),
    latencyMs: Math.max(4, Math.round(performance.now() - started))
  };

  queryCache.set(cacheKey, payload);
  return payload;
}
