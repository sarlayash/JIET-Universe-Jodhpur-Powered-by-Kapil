
# JIET Code Lab
JIET Universe, Jodhpur · Powered by Kapil

[Open the student portal](https://sarlayash.github.io/JIET-Universe-Jodhpur-Powered-by-Kapil/).

## Learner access

Learners sign in with Google and can open any of the 12 sessions at any time. Each completed session awards 100 XP once. The server stores completion by Google account. Learners can download earned badges and completion certificates as PNGs. Code drafts remain in the browser.

Learners can rate content and delivery from 1 to 5 once per IST day. The landing page shows up to five comments shared anonymously for the current IST date.

## Assessments and mobile study

Each session has a three-question pre-assessment and post-assessment. The daily wheel offers five questions with date-specific scenarios and shuffled choices. Correct daily answers earn 20 XP each, and correct post-assessment answers earn 10 XP each. Pre-assessments establish a baseline. The Wheel Starter and Wheel Champion badges recognize scores of at least 4/5 on one and five days respectively.

The learner profile stores your certificate and badge name, LinkedIn handle and HackerRank handle. The picture comes from Google. Saved lessons can be studied offline in the installable app. While online, sign in, open a lesson and choose **Save this lesson offline**. Scored assessments, profile edits, completion credit and code execution require connectivity.

## Administration

Open the Admin link after signing in with an authorized Google account. The dashboard shows portal registrations, recent learner activity, session completion, XP, aggregate feedback and recent account locks. It refreshes approximately every 10 seconds while visible. Admins can search and page through learners, download CSV reports, and lock or unlock learner access. Learner completions are self-attested.

Set the server variable JIET_ADMIN_EMAILS to a comma-separated list of verified Google addresses. Authorization is enforced on the server for every admin request. The report contains learner names and Google emails and should be shared only with authorized staff.

## Run locally

Use Node.js 22.13 or later. Run the Windows launcher or run node server.mjs and open http://localhost:8080. The Node adapter builds and runs the same Worker as the live backend using a local SQLite file. Keep jiet.sqlite in persistent storage for local deployments. The Firebase project must authorize the hostname used for Google sign-in.

GitHub Actions deploys the public frontend from main. The Sites Worker provides the APIs and D1 storage. The rollout applies the numbered SQL migrations under drizzle.

## Enable code execution

Set JIET_JUDGE0_URL to an institution-managed Judge0 CE API URL and optionally set JIET_JUDGE0_TOKEN. The expected language IDs are 50 for C, 54 for C++, 62 for Java, and 71 for Python. Disable network access for submitted programs at the compiler service.

## Artwork

Built-in ImageGen produced the illustrative landing hero and Jodhpur banner.

