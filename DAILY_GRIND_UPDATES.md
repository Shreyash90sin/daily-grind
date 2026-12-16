# Daily Grind — Daily question sources

## Admin setup

1. Sign in through **Admin Login** using the existing admin Firebase Auth account.
2. Open `/admin`.
3. Set a DSA source URL and a SQL source URL separately.
4. Save, then refresh **Daily DSA + SQL**.

## Supported DSA sources

- **NeetCode 150 page URL**: `https://neetcode.io/practice/practice/neetcode150`. Daily Grind recognizes the NeetCode URL and loads the structured public problem metadata from `neetcode-gh/leetcode` on GitHub. The repo's `.problemSiteData.json` includes problem name, topic, link and difficulty. This upstream data is community-maintained by the NeetCode project and can change.
- **Codeforces problemset URL**: uses Codeforces' public `problemset.problems` API and maps rating to an approximate difficulty band.
- **Individual LeetCode problem URL**: supported as a one-question source (difficulty defaults to Medium because the URL alone does not expose public structured metadata).
- **Public JSON or CSV feed**: must allow browser CORS. JSON can be an array, `{ "problems": [...] }`, `{ "questions": [...] }`, or Codeforces' `{ "result": { "problems": [...] } }`. Each row needs `title`/`problem`/`name`, `difficulty`, and `url`/`link`. CSV needs `title,difficulty,url` (optional `platform`).

## SQL source

Use a public JSON or CSV feed with the same fields, or a single direct SQL challenge page only if the provider exposes a structured feed. A normal HTML list page cannot reliably be scraped by the browser. The host must allow CORS for browser fetches.

## Important limitations

- No scheduled Cloud Function is used. The app computes the same date-based assignment on each member's browser, so no daily admin action is needed. Every member sees the same pair as long as both source lists remain unchanged for that date.
- NeetCode's page URL is a human-facing page; the importer maps it to the public GitHub JSON source because the page itself is not a CSV/API response.
- LeetCode has no documented public problem-list API. Only individual problem URLs are handled directly here; full LeetCode study-plan import is not claimed.
- If a third-party source changes its schema, blocks CORS, or is unavailable, loading that source will fail. Use a CORS-enabled public JSON/CSV feed for custom lists.
- Proof links are self-reported; Daily Grind does not verify accepted submissions against the platform.

## Firestore rules

The included `firestore.rules` updates the `appConfig/dailyQuestions` write validation to store `dsaUrl` and `sqlUrl`. Publish the included rules in Firebase Console → Firestore Database → Rules before saving the new two-source configuration.


## DataLemur SQL source (CORS-safe)

Set the SQL source URL to `https://datalemur.com/questions`. Daily Grind does not fetch or scrape the DataLemur directory from the browser. It uses a built-in curated rotation of verified DataLemur question links across easy, medium, and hard difficulty, then opens the selected challenge on DataLemur. This avoids DataLemur's missing `Access-Control-Allow-Origin` header. The built-in bank can be expanded by editing `src/lib/dailyQuestions.ts`.
