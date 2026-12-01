# Virtual Prime Portal

Agent portal for Virtual Prime: a 5-day cold-call pronunciation course and a weekly timesheet, with an admin view to manage agents.

## Features

**Agents**
- Create an account with email and password; sign in; request a password reset.
- Training (when the admin turns it on): five days, about 1–2 hours each. Each day has a guide with listen buttons, speaking drills scored by speech recognition, a mock cold call, and an end-of-day test (80% to pass). Passing a day unlocks the next.
- Timesheet (when the admin turns it on): log shifts with time in, time out and breaks; weekly view with edit and remove.

**Admin** (open `#admin` at the end of the address, or click "Admin sign-in")
- See every agent who created an account; turn Training and Timesheet access on or off.
- Reset a password (gives a one-time temporary password) or remove an agent and their data.
- Training progress per day, test attempts, and mock-call feedback; unlock all days for an agent.
- Weekly timesheets for all agents; notifications for sign-ups and reset requests.

## Course outline

| Day | Topic | Test |
|---|---|---|
| 1 | Clear sounds: P/F, B/V, TH, I/EE, S/SH, final consonants | 8 questions + 5 lines read aloud |
| 2 | Word stress, 13 vs 30, -ed and -s endings | 8 questions + 5 lines read aloud |
| 3 | Thought groups, linking, contractions, shadowing | 8 questions + 5 lines read aloud |
| 4 | Intonation, pace, phone numbers, dates, emails, phonetic alphabet | 8 questions + 5 lines read aloud |
| 5 | Full call script and objection handling | 10 questions + 6 lines read aloud |

The course content lives in the `COURSE` array near the top of the script in `index.html`.

## Where it runs

| Feature | On claude.ai | Self-hosted (GitHub Pages / your domain) |
|---|---|---|
| Accounts, training progress, timesheets | Claude storage | Firebase (set up below) |
| Listen buttons | Claude voice | Browser voice |
| Speaking drills and read-aloud test | Claude dictation | Browser speech recognition (Chrome or Edge) |
| AI mock call and feedback | Claude | **Not available**: needs a server with an AI API key (an API key must never go in this public code) |

## Hosting it yourself

1. **Create a Firebase project** at https://console.firebase.google.com.
2. **Turn on Firestore**: Build → Firestore Database → Create database.
3. **Turn on Anonymous sign-in**: Build → Authentication → Sign-in method → Anonymous → Enable.
4. **Publish the rules**: Firestore → Rules → paste `firestore.rules` → Publish.
5. **Get the web settings**: Project settings → Your apps → Web app (`</>`) → copy the `firebaseConfig` values into `firebase-config.js` in place of `null`.
6. **Turn on GitHub Pages**: repo Settings → Pages → Deploy from branch → `main` / root.
7. **Custom domain**: in Settings → Pages, enter your domain and add the DNS records GitHub shows (a `CNAME` record to `aenexyz.github.io` for a subdomain such as `portal.yourdomain.com`). Tick "Enforce HTTPS".
8. **Allow the domain in Firebase**: Authentication → Settings → Authorized domains → add your domain.

The test agent created on claude.ai does not exist in Firebase. On your own copy, create an agent account from the sign-in page, then grant access as admin.

## Admin sign-in

The default admin username is `admin`; the starting password was shared privately. **Change it before going live.** The page stores only a SHA-256 hash of `username:password` in the `ADMINS` list in `index.html`. To change it, compute the hash of your new `username:password` (lowercase username), for example:

```
printf '%s' 'admin:YourNewPassword' | sha256sum
```

and replace the hash in `ADMINS`.

## Security

This version checks passwords inside the web page, and the Firebase rules let any visitor who loads the page read and write the database. That is fine for internal training, but a technical user could open the browser tools and change data (for example, give themselves access or edit scores). A public repository also shows the admin password hash, so use a long, unique admin password.

For real protection, move sign-in to Firebase Authentication (email and password) and write Firestore rules that let agents touch only their own records and let only admin accounts change access, passwords and other agents' data.
