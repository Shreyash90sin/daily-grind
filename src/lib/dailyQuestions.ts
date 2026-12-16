import { collection, doc, getDoc, getDocs, runTransaction, serverTimestamp } from "firebase/firestore";
import { auth, db } from "./firebase";

export type QuestionCategory = "dsa" | "sql";
export type DailyQuestion = {
  category: QuestionCategory;
  title: string;
  difficulty: "easy" | "medium" | "hard";
  platform: string;
  url: string;
};
export type QuestionSources = { dsaUrl: string; sqlUrl: string };

const ADMIN_UID = "kzBZLhqj3BZhsqg8NJ8KgNI9rvk2";
const CONFIG_REF = doc(db, "appConfig", "dailyQuestions");
const NEETCODE_DATA_URL = "https://raw.githubusercontent.com/neetcode-gh/leetcode/main/.problemSiteData.json";
export const isAdmin = () => auth.currentUser?.uid === ADMIN_UID;

export async function getQuestionSources(): Promise<QuestionSources> {
  const snap = await getDoc(CONFIG_REF);
  if (!snap.exists()) return { dsaUrl: "", sqlUrl: "" };
  const data = snap.data();
  // Keep compatibility with the old single-CSV setting.
  const legacy = typeof data.csvUrl === "string" ? data.csvUrl : "";
  return {
    dsaUrl: typeof data.dsaUrl === "string" ? data.dsaUrl : legacy,
    sqlUrl: typeof data.sqlUrl === "string" ? data.sqlUrl : legacy,
  };
}

export async function getQuestionSheetUrl(): Promise<string> {
  const sources = await getQuestionSources();
  return sources.dsaUrl || sources.sqlUrl;
}

export async function saveQuestionSources(sources: QuestionSources): Promise<void> {
  if (!isAdmin()) throw new Error("Admin access required.");
  const clean: QuestionSources = { dsaUrl: sources.dsaUrl.trim(), sqlUrl: sources.sqlUrl.trim() };
  for (const [category, value] of Object.entries(clean)) {
    if (!value) throw new Error(`Enter a ${category.toUpperCase()} source URL.`);
    let parsed: URL;
    try { parsed = new URL(value); } catch { throw new Error(`Enter a valid ${category.toUpperCase()} source URL.`); }
    if (parsed.protocol !== "https:") throw new Error("Source URLs must use HTTPS.");
  }
  await runTransaction(db, async tx => {
    tx.set(CONFIG_REF, {
      dsaUrl: clean.dsaUrl,
      sqlUrl: clean.sqlUrl,
      updatedAt: serverTimestamp(),
      updatedBy: auth.currentUser!.uid,
    });
  });
}

export async function saveQuestionSheetUrl(csvUrl: string): Promise<void> {
  await saveQuestionSources({ dsaUrl: csvUrl, sqlUrl: csvUrl });
}

function parseCsv(text: string, category: QuestionCategory): DailyQuestion[] {
  const lines = text.replace(/^\uFEFF/, "").split(/\r?\n/).filter(line => line.trim());
  if (lines.length < 2) throw new Error("The CSV has no question rows.");
  const parseLine = (line: string) => {
    const cells: string[] = []; let value = ""; let quoted = false;
    for (let i = 0; i < line.length; i++) {
      const c = line[i];
      if (c === '"' && line[i + 1] === '"' && quoted) { value += '"'; i++; }
      else if (c === '"') quoted = !quoted;
      else if (c === "," && !quoted) { cells.push(value.trim()); value = ""; }
      else value += c;
    }
    cells.push(value.trim()); return cells;
  };
  const headers = parseLine(lines[0]).map(h => h.toLowerCase().replace(/\s+/g, ""));
  const index = (key: string) => headers.indexOf(key);
  const titleColumn = index("title") >= 0 ? "title" : "problem";
  const urlColumn = index("url") >= 0 ? "url" : "link";
  for (const key of [titleColumn, "difficulty", urlColumn]) if (index(key) < 0) throw new Error(`CSV is missing the '${key}' column.`);
  return lines.slice(1).map((line, i) => {
    const cells = parseLine(line); const get = (key: string) => cells[index(key)] || "";
    const difficulty = get("difficulty").toLowerCase() as DailyQuestion["difficulty"];
    let url = "";
    try { const parsed = new URL(get(urlColumn)); if (parsed.protocol !== "https:") throw new Error(); url = parsed.toString(); }
    catch { throw new Error(`Invalid HTTPS URL on CSV row ${i + 2}.`); }
    if (!get(titleColumn) || !["easy", "medium", "hard"].includes(difficulty)) throw new Error(`Invalid title or difficulty on CSV row ${i + 2}.`);
    return { category, title: get(titleColumn), difficulty, platform: get("platform") || (category === "dsa" ? "Imported DSA" : "Imported SQL"), url };
  });
}

function normalizeJson(data: unknown, category: QuestionCategory, platform: string): DailyQuestion[] {
  const root = data as { result?: { problems?: unknown[] }; problems?: unknown[]; questions?: unknown[] };
  const rows = Array.isArray(data) ? data : Array.isArray(root?.result?.problems) ? root.result!.problems : Array.isArray(root?.problems) ? root.problems : Array.isArray(root?.questions) ? root.questions : [];
  return rows.flatMap((raw): DailyQuestion[] => {
    if (!raw || typeof raw !== "object") return [];
    const item = raw as Record<string, unknown>;
    const title = String(item.title ?? item.problem ?? item.name ?? "").trim();
    const rawDifficulty = String(item.difficulty ?? (typeof item.rating === "number" ? item.rating : "medium")).toLowerCase();
    const difficulty: DailyQuestion["difficulty"] = rawDifficulty.includes("easy") || (Number(rawDifficulty) > 0 && Number(rawDifficulty) <= 1200) ? "easy" : rawDifficulty.includes("hard") || Number(rawDifficulty) >= 1900 ? "hard" : "medium";
    let url = String(item.url ?? item.link ?? "").trim();
    // NeetCode's .problemSiteData.json stores `link` as a relative slug
    // (for example, "contains-duplicate/"). Resolve it to the canonical
    // LeetCode URL before URL validation; otherwise every NeetCode row is
    // discarded as an invalid relative URL.
    if (platform.toLowerCase().includes("neetcode") && typeof item.link === "string") {
      const slug = item.link.replace(/^\/+|\/+$/g, "");
      if (slug && (!url || !/^https?:\/\//i.test(url))) {
        url = `https://leetcode.com/problems/${slug}/`;
      }
    }
    if (!url && typeof item.contestId === "number" && typeof item.index === "string") url = `https://codeforces.com/problemset/problem/${item.contestId}/${item.index}`;
    try { const parsed = new URL(url); if (parsed.protocol !== "https:") return []; url = parsed.toString(); } catch { return []; }
    if (!title) return [];
    return [{ category, title, difficulty, platform, url }];
  });
}

async function loadSource(sourceUrl: string, category: QuestionCategory): Promise<DailyQuestion[]> {
  let parsed: URL;
  try { parsed = new URL(sourceUrl); } catch { throw new Error(`The ${category.toUpperCase()} source URL is invalid.`); }
  const host = parsed.hostname.toLowerCase();

  // DataLemur's question directory is a human-facing HTML page and does not
  // expose browser-readable CORS headers. When the admin enters the directory
  // URL, use this curated list of verified DataLemur challenge links instead
  // of fetching/scraping the directory from the browser.
  if (category === "sql" && host === "datalemur.com" &&
      (parsed.pathname === "/questions" || parsed.pathname === "/sql-interview-questions")) {
    return [
      { category: "sql", title: "Histogram of Tweets", difficulty: "easy", platform: "DataLemur", url: "https://datalemur.com/questions/sql-histogram-tweets" },
      { category: "sql", title: "Data Science Skills", difficulty: "easy", platform: "DataLemur", url: "https://datalemur.com/questions/matching-skills" },
      { category: "sql", title: "Page With No Likes", difficulty: "easy", platform: "DataLemur", url: "https://datalemur.com/questions/sql-page-with-no-likes" },
      { category: "sql", title: "User's Third Transaction", difficulty: "medium", platform: "DataLemur", url: "https://datalemur.com/questions/sql-third-transaction" },
      { category: "sql", title: "Second Highest Salary", difficulty: "medium", platform: "DataLemur", url: "https://datalemur.com/questions/sql-second-highest-salary" },
      { category: "sql", title: "Highest-Grossing Items", difficulty: "medium", platform: "DataLemur", url: "https://datalemur.com/questions/sql-highest-grossing" },
      { category: "sql", title: "Active User Retention", difficulty: "hard", platform: "DataLemur", url: "https://datalemur.com/questions/user-retention" },
      { category: "sql", title: "Y-on-Y Growth Rate", difficulty: "hard", platform: "DataLemur", url: "https://datalemur.com/questions/yoy-growth-rate" },
    ];
  }

  // NeetCode's public practice URL is a human-facing page. Its open-source
  // repository publishes the structured problem metadata used by this adapter.
  if (host.endsWith("neetcode.io") || (host === "raw.githubusercontent.com" && parsed.pathname.includes("neetcode-gh/leetcode"))) {
    const response = await fetch(NEETCODE_DATA_URL, { cache: "no-store" });
    if (!response.ok) throw new Error(`Could not load NeetCode's public problem list (HTTP ${response.status}).`);
    const data: unknown = await response.json();
    const neetcode150 = Array.isArray(data)
      ? data.filter(item => !!item && typeof item === "object" && (item as Record<string, unknown>).neetcode150 === true)
      : data;
    const rows = normalizeJson(neetcode150, category, "NeetCode / LeetCode");
    if (!rows.length) throw new Error("NeetCode's source returned no usable problems. The upstream data format may have changed.");
    return rows;
  }

  // Official public Codeforces problemset API.
  if (host.endsWith("codeforces.com") && (parsed.pathname.includes("problemset") || parsed.pathname.includes("api"))) {
    const response = await fetch("https://codeforces.com/api/problemset.problems", { cache: "no-store" });
    if (!response.ok) throw new Error(`Codeforces API returned HTTP ${response.status}.`);
    const data: unknown = await response.json();
    const rows = normalizeJson(data, category, "Codeforces");
    if (!rows.length) throw new Error("Codeforces returned no problems. Check whether the API is reachable from this browser.");
    return rows;
  }

  // A direct individual problem URL is a valid one-question source.
  if (host.endsWith("leetcode.com") && parsed.pathname.includes("/problems/")) {
    const slug = parsed.pathname.split("/problems/")[1]?.split("/")[0];
    if (slug) return [{ category, title: slug.split("-").map(x => x.charAt(0).toUpperCase() + x.slice(1)).join(" "), difficulty: "medium", platform: "LeetCode", url: `https://leetcode.com/problems/${slug}/` }];
  }

  // Generic public JSON or CSV source. It must allow browser CORS requests.
  const response = await fetch(sourceUrl, { cache: "no-store" });
  if (!response.ok) throw new Error(`${category.toUpperCase()} source returned HTTP ${response.status}.`);
  const body = await response.text();
  const contentType = response.headers.get("content-type") || "";
  if (contentType.includes("json") || /^[\s]*[\[{]/.test(body)) {
    let data: unknown;
    try { data = JSON.parse(body); } catch { throw new Error("The source looks like JSON but is not valid JSON."); }
    const rows = normalizeJson(data, category, host.replace(/^www\./, ""));
    if (rows.length) return rows;
    throw new Error("JSON source must contain an array of questions with title/name, difficulty and url/link fields.");
  }
  try { return parseCsv(body, category); }
  catch (error) {
    // A direct challenge page can be used as a one-question source. A collection
    // page still needs JSON/CSV because scraping arbitrary HTML is unreliable.
    if (/text\/html/i.test(contentType) || /<html[\s>]/i.test(body)) {
      const slug = parsed.pathname.split("/").filter(Boolean).pop() || host;
      const title = decodeURIComponent(slug).replace(/[-_]+/g, " ").replace(/\b\w/g, c => c.toUpperCase());
      return [{ category, title, difficulty: "medium", platform: host.replace(/^www\./, ""), url: parsed.toString() }];
    }
    throw error;
  }
}

function hash(value: string) {
  let h = 2166136261;
  for (let i = 0; i < value.length; i++) {
    h ^= value.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

// Build a repeat-free, deterministic sequence. Every client receives the same
// ordering because the pool is normalized and sorted before it is shuffled.
// A new seeded shuffle is generated only after every item in the current pool
// has been assigned once.
function seededShuffle<T>(items: T[], seed: string): T[] {
  const result = [...items];
  let state = hash(seed) || 0x6d2b79f5;
  const random = () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return (state >>> 0) / 0x100000000;
  };
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

function localDayNumber(date: Date): number {
  return Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000);
}

function pickWithoutRepeats(rows: DailyQuestion[], category: QuestionCategory, date: Date): DailyQuestion {
  if (!rows.length) throw new Error(`The ${category.toUpperCase()} source contains no usable questions.`);
  const stablePool = [...rows].sort((a, b) =>
    `${a.url.toLowerCase()}|${a.title.toLowerCase()}`.localeCompare(`${b.url.toLowerCase()}|${b.title.toLowerCase()}`)
  );
  const poolSignature = stablePool.map(row => row.url).join("\n");
  const dayNumber = localDayNumber(date);
  const cycle = Math.floor(dayNumber / stablePool.length);
  const position = dayNumber % stablePool.length;
  const shuffled = seededShuffle(stablePool, `${category}:${poolSignature}:${cycle}`);
  return shuffled[position];
}

export async function getTodayQuestions(): Promise<DailyQuestion[]> {
  const sources = await getQuestionSources();
  if (!sources.dsaUrl || !sources.sqlUrl) throw new Error("The admin must configure both a DSA source URL and a SQL source URL.");
  const [dsaRows, sqlRows] = await Promise.all([
    loadSource(sources.dsaUrl, "dsa"),
    loadSource(sources.sqlUrl, "sql"),
  ]);
  const today = new Date();
  return [pickWithoutRepeats(dsaRows, "dsa", today), pickWithoutRepeats(sqlRows, "sql", today)];
}

export async function getMyDailyQuestionCompletions(groupId: string, date: string) {
  const user = auth.currentUser; if (!user) throw new Error("Sign in to continue.");
  const snap = await getDocs(collection(db, "groups", groupId, "submissions"));
  return new Set(snap.docs.filter(d => d.data().userId === user.uid && d.data().dailyDate === date).map(d => d.data().questionCategory as string));
}

export async function submitImportedQuestion(groupId: string, date: string, question: DailyQuestion, proofUrl: string) {
  const user = auth.currentUser; if (!user) throw new Error("Sign in to continue.");
  let proof: URL; try { proof = new URL(proofUrl.trim()); } catch { throw new Error("Enter a valid proof URL."); }
  if (proof.protocol !== "https:") throw new Error("Proof URL must use HTTPS.");
  const id = `imported_${date}_${question.category}_${user.uid}`;
  const ref = doc(db, "groups", groupId, "submissions", id);
  await runTransaction(db, async tx => {
    const old = await tx.get(ref); if (old.exists()) throw new Error(`Your ${question.category.toUpperCase()} question is already completed today.`);
    tx.set(ref, { groupId, userId: user.uid, problemId: `source_${date}_${question.category}`, submissionUrl: proof.toString(), status: "accepted", reviewType: "self-reported", pointsAwarded: question.difficulty === "easy" ? 10 : question.difficulty === "medium" ? 20 : 30, sourceType: "daily", questionCategory: question.category, dailyDate: date, dailyTitle: question.title, dailyPlatform: question.platform, dailyQuestionUrl: question.url, dailyDifficulty: question.difficulty, createdAt: serverTimestamp() });
  });
}
