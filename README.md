# Virtual Prime Portal

Agent portal for Virtual Prime: a 5-day cold-call pronunciation course and a weekly timesheet, with an admin view to manage agents.

Live at **https://portal.virtualprime.link** (GitHub Pages + Firebase).

## Features

**Agents**
- Create an account in two steps: name, email and password, then phone number, city and country, time zone, available days and hours, work experience (BPO, freelancing, or a "no experience yet" tickbox), skills and strengths, and tools. New agents get Training access straight away.
- Profile tab: a portfolio generated from those answers and their training results (summary, availability with US Eastern conversion, experience, skills, tools, day-by-day scores). Agents can edit it any time.
- Profile photo: upload at sign-up or on the Profile tab (cropped to a square and compressed).
- Upwork profile link (optional), shown as a "View Upwork profile" button.
- Day 5 call on the profile: agents can retake the Day 5 mock call as often as they like; their best-scoring call (or one they choose) shows on their portfolio. On portal.virtualprime.link, guided calls get a clarity score from how clearly speech recognition heard the script lines.
- Sign in; reset a forgotten password by email.
- Training (when an admin turns it on): five days, about 1–2 hours each. Each day has a guide with listen buttons, speaking drills scored by speech recognition, a mock cold call with the day's call script shown beside it, and an end-of-day test (80% to pass). Passing a day unlocks the next.
- Timesheet (when an admin turns it on): log shifts with time in, time out and breaks; weekly view with edit and remove.

**Admins** (click "Admin sign-in", or add `#admin` to the address)
- See every agent who created an account, with phone, location and experience; click a name to open their portfolio. Search by name, location, skill or tool.
- Turn Training and Timesheet access on or off (new agents start with Training on).
- Email an agent a password reset link, or remove an agent and their data.
- Training progress per day, test attempts and mock-call feedback; unlock all days for an agent.
- Weekly timesheets for all agents; notifications for new sign-ups.
- Share an agent's profile via link: a public page for clients with no email or phone number, training results as star ratings, the Upwork button and the agent's Day 5 call. Update or turn off the link at any time. (Share links work on portal.virtualprime.link.)
- Call recordings: every Day 5 mock call is saved; listen, download the audio (.webm) and transcript (.txt), or delete.

## Course outline

| Day | Topic | Test |
|---|---|---|
| 1 | Clear sounds: P/F, B/V, TH, I/EE, S/SH, final consonants; call script for the opener | 8 questions + 5 lines read aloud |
| 2 | Word stress, 13 vs 30, -ed and -s endings | 8 questions + 5 lines read aloud |
| 3 | Thought groups, linking, contractions, shadowing | 8 questions + 5 lines read aloud |
| 4 | Intonation, pace, phone numbers, dates, emails, phonetic alphabet | 8 questions + 5 lines read aloud |
| 5 | Full call script and objection handling | 10 questions + 6 lines read aloud |

The course content lives in the `COURSE` array near the top of the script in `index.html`.

## Where it runs

| Feature | portal.virtualprime.link | Copy on claude.ai |
|---|---|---|
| Sign-in | Firebase Authentication (email and password) | Checked in the page |
| Data | Firestore, protected by `firestore.rules` | Claude storage |
| Listen buttons | Browser voice | Claude voice |
| Speaking drills and read-aloud test | Browser speech recognition (Chrome or Edge) | Claude dictation |
| Mock call | AI prospect (Gemini, through the Cloudflare Worker) with AI review; guided script call and clarity score if the AI is off or busy | AI prospect that reacts to what the agent says, plus feedback |
| Day 5 call recording | Microphone audio + transcript | Transcript only (the microphone cannot be recorded on claude.ai) |

## One-time Firebase setup

Project: `virtualprime-agent-portal`. The web settings are already in `firebase-config.js`.

1. **Firestore**: Build → Firestore Database → Create database (production mode).
2. **Email sign-in**: Build → Authentication → Sign-in method → Email/Password → Enable. Leave Anonymous off.
3. **Rules**: Firestore Database → Rules → replace everything with the contents of `firestore.rules` → Publish.
4. **Domain**: Authentication → Settings → Authorized domains → Add `portal.virtualprime.link`.
5. **Reset emails (optional)**: Authentication → Templates → Password reset → set the sender name to "Virtual Prime".

### Create your admin account

Admins sign in with a **username** (for example `VP-Admin`). The portal turns a username into a sign-in email by adding `@virtualprime.link`, so `VP-Admin` signs in as `vp-admin@virtualprime.link`. An admin can also type a full email address instead.

1. Authentication → Users → **Add user**: email `vp-admin@virtualprime.link` and the admin password.
2. Copy the new user's **User UID**.
3. Firestore Database → `admins` collection → **Add document** → Document ID: paste the UID → field `name` (string), e.g. `VP Admin` → Save.
4. Open the portal, click **Admin sign-in**, and sign in with username `VP-Admin` and that password.

Nobody can make themselves an admin from the portal: admin records can only be added in the Firebase console. Repeat these steps for each extra admin, with a different username.

## AI mock calls (Cloudflare Worker + Gemini)

The AI prospect and the end-of-call review on portal.virtualprime.link run through a small Cloudflare Worker (`worker/vp-ai-worker.js`) that calls Google Gemini. The Gemini key is stored only in Cloudflare, never in this repository or the website. The Worker answers only signed-in portal users from portal.virtualprime.link, builds every prompt itself, and limits each user to 20 requests a minute and 150 an hour.

1. Cloudflare dashboard → **Workers & Pages** → **Create** → **Create Worker** → name it `vp-ai` → **Deploy**.
2. **Edit code** → delete the sample code → paste all of `worker/vp-ai-worker.js` → **Deploy**.
3. Worker → **Settings** → **Variables and Secrets** → **Add** → Type **Secret**, name `GEMINI_API_KEY`, value: your Gemini API key → **Deploy**.
4. Open the Worker's address (e.g. `https://vp-ai.<your-subdomain>.workers.dev`): it should show `"configured": true`.
5. Put that address in `firebase-config.js` as `window.VP_AI_URL`, then push.

Optional variables: `GEMINI_MODEL` to choose another Gemini model (default `gemini-3.5-flash-lite`), `ALLOWED_ORIGINS` to allow more websites. If the AI is unavailable, calls fall back to the guided script and the clarity score.

## GitHub Pages and the domain

1. Repo **Settings → Pages** → Source: Deploy from a branch → `main` / root → Save.
2. Under **Custom domain**, enter `portal.virtualprime.link` (the `CNAME` file already holds it) → Save.
3. In **Cloudflare** (virtualprime.link's DNS) → DNS → Records → Add record: type `CNAME`, name `portal`, target `aenexyz.github.io`, **Proxy status: DNS only** (grey cloud). The orange-cloud proxy stops GitHub from issuing the HTTPS certificate.
4. When GitHub shows the DNS check as successful, tick **Enforce HTTPS**. DNS can take up to a day to take effect.

## Security

- Passwords are handled by Firebase Authentication; the portal never sees or stores them.
- `firestore.rules` enforce access on Firebase's servers: agents read and write only their own records, an agent cannot give themselves access, and only admins can change access, see other agents, or remove agents.
- Removing an agent deletes their training and timesheet data and blocks the account. To delete their login completely, also delete them under Authentication → Users.
- Day 5 recordings are stored in Firestore (audio split into pieces under the 1 MB document limit), so no paid Firebase Storage plan is needed. Only admins can list, play or download them. A recording stops after 20 minutes.
- Known limit: test scores are worked out in the agent's browser, so a technical agent could edit their *own* training record. Making scores tamper-proof would need server-side grading (Firebase Cloud Functions).
- The `ADMINS` hash in `index.html` is used only by the copy on claude.ai, not by the Firebase site. On your domain the admin password lives only in Firebase Authentication.
