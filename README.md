# JIET Code Lab
JIET Universe, Jodhpur · Powered by Kapil

[Open the student portal on GitHub Pages](https://sarlayash.github.io/JIET-Universe-Jodhpur-Powered-by-Kapil/). GitHub Actions deploys the frontend, and Sites provides the live backend.

## Open the portal

1. Extract the ZIP.
2. With Node.js 22.13 or later installed, run **Open JIET Code Lab.cmd** on Windows. On other systems, run **node server.mjs** from the extracted folder and open **http://127.0.0.1:8080**.
3. Enter a name and begin during the daily lab hours of 8:00 am to 8:00 pm India Standard Time.

The server starts on localhost. For student access, deploy the Node server behind your institution's HTTPS reverse proxy. Set **JIET_HOST** to the required interface, **PORT** to the app port, and **JIET_ORIGIN** to the public HTTPS origin. Keep the project directory writable and persistent for **visitors.log** and **feedback.sqlite**. Run a single instance if using the bundled file-based visitor count.

The twelve-day cycle starts on 6 December 2026 and repeats. It includes the six Greedy Algorithms topics and six applied problems covering conference scheduling, freelancer deadlines, drone delivery, ATM notes, meeting-slot merging and equal stack heights. The server selects one lesson each date, serves only that day's lesson when open, and uses server time for the gate. The landing page and syllabus remain available when classes are closed.

Learner names, drafts and daily completion are stored on the browser. The visitor counter counts browser identifiers registered with this server. Different browser profiles may count separately.

## Google sign-in

The live GitHub Pages portal supports optional Google sign-in through Firebase Authentication. Learners can also enter a name and start as guests. XP and awards remain browser-local. If the Google display name matches a guest profile on the same browser, existing guest progress is copied to the new Google profile on first use.

For local Google sign-in, open the app using `http://localhost:8080`. The Firebase project allows `sarlayash.github.io` and `localhost`. The alternate Sites origin directs Google sign-in to GitHub Pages.

## Daily rewards and feedback

Completing a daily lesson awards 100 XP. Learners earn badges after one and six distinct lessons and a completion certificate after all twelve. Rewards are stored on the learner's browser, and earned awards can be downloaded as PNGs.

Each browser can submit one pair of ratings per IST day during lab hours. The landing page shows up to five anonymous comments that learners choose to share.

## Enable Run code

The editor, worked solutions, downloads and sample walkthroughs are available without a compiler service. To run learner-authored code in Java, C, C++ and Python, connect an institution-managed Judge0 CE instance that has the four runtimes installed.

- Set **JIET_JUDGE0_URL** to the Judge0 API base URL. Use a version whose language IDs are 50 (C), 54 (C++), 62 (Java), and 71 (Python), or adjust the ID mapping in server.mjs to match your instance.
- Set **JIET_JUDGE0_TOKEN** on the server when your service requires an X-Auth-Token. The browser never receives it.
- Configure the Judge0 sandbox to deny network access in executed programs. Put the runner behind private network or authenticated service access.
- Restart the lab and use **Run code** with the sample input. **Show sample result** displays the curated walkthrough output.

## Artwork

Built-in ImageGen produced the illustrations. The artwork is illustrative.

- **dist/assets/hero.jpg** — Editorial photographic landing hero, Indian engineering students collaborating over a laptop in a warm sandstone Jodhpur modern university studio, dark forest green accents, natural real photography, landscape, no lettering or logos.
- **dist/assets/jodhpur.jpg** — Wide photographic banner, Jodhpur blue city from a sandstone rooftop at dawn, engineering student's open notebook and laptop in foreground, forest green and warm sandstone palette, no lettering.

