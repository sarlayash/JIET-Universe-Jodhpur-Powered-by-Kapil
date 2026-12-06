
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

The default online runner uses Compiler Explorer’s sandbox for C (GCC 14, C11), C++ (GCC 14, C++17), Java (JDK 21) and Python (3.12). Only source code, program input and compiler settings are forwarded. Diagnostic code storage is disabled. In Java, the runner adapts top-level public declarations for the sandbox’s fixed filename. The editor and saved downloads keep the original source. Runs are limited per learner and across the shared runner.

Set JIET_JUDGE0_URL and optionally JIET_JUDGE0_TOKEN to use an institution-managed Judge0 CE API instead. The Judge0 language IDs are 50 (C), 54 (C++), 62 (Java) and 71 (Python). Disable networking in submitted programs on that service. Set JIET_PUBLIC_RUNNER=off to disable the default public runner.

## Artwork

Built-in ImageGen produced the illustrative landing hero and Jodhpur banner.

