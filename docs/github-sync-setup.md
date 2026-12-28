# Cloud sync of saved projects (GitHub): setup

This copies the projects you save in the tools to a **private** GitHub repository, so the same projects are on every computer and phone you use. The browser's own list stays the working copy. The tools work offline exactly as before, and changes are sent to GitHub when it can be reached.

You do this once per GitHub account (steps 1 and 2) and once per device and browser (step 3).

Tools with sync (2026-11-05): Abutment Calculator (Projects… dialog), ASCE7-16 Load Generator, Base Plate & Anchor Designer, Bridge Geometry (Library panel), Bridge Substructure Loading, Concrete Beam Capacity (Development & Splice tab, the rebar calculator), Elastomeric Bearing Design (Projects… dialog), Gusset Plate Rating, Light Pole and Sign Post, Moving Load Generator, Retaining Wall Designer, Section Property Calculator, Shear and Moment Diagrams, Spread Footing, Steel Beam Design, Steel Bridge Design (GirderDetail, Project tab → Saved projects…; the modules' part of a project), Steel Bridge Design (new app, Saved projects…), Stone Masonry Arch Load Rating, Timber Beam Check. Not yet: tools with their own project dialogs (Pile Designer, MIDAS MCT generator (index.html), LL & DL Distribution, Prestressed Bridge Design). The list is kept in `shared/README.md` (row `github-sync.js`).

## What is synced, and what is not

- **Synced:** named projects in a tool's **Saved projects** list. Each one becomes a file `projects/<tool>/<project name>.json` in the repository. The file is the same as the tool's **Export JSON**, so you can also download it from github.com and use **Import JSON**.
- **Not synced:** autosave (the inputs open now, kept while you work), undo history, and anything else in the browser.
- **Nothing is deleted on GitHub unless you say so.** Deleting a project in the Saved projects dialog asks whether to delete the GitHub copy too. Deleting with a tool's own Delete button deletes only the browser copy.
- **Nothing is overwritten silently.** If a project was changed on two devices, both are kept: your version is saved as `<name> (conflict <device> <date>)`, here and on GitHub, and a notice says so. In Saved projects, the project shows **conflict** with two buttons: **Use GitHub version** or **Keep mine**.

## 1. Create the private repository (once)

1. Sign in at https://github.com.
2. Top right, click **+**, then **New repository**.
3. **Owner:** your account (`mlococo88`). **Repository name:** `structural-projects`. You can use another name; enter the same name in step 3.
4. Choose **Private**. This matters: a public repository can be read by anyone.
5. Tick **Add a README file**. A new repository needs a first file before the tools can write to it.
6. Click **Create repository**.

## 2. Create the access token (once, and again when it expires)

A fine-grained personal access token lets the tools write to that one repository, and to nothing else.

1. On github.com, click your picture (top right), then **Settings**.
2. In the left column, at the bottom, click **Developer settings**.
3. Click **Personal access tokens**, then **Fine-grained tokens**, then **Generate new token**.
4. **Token name:** for example `Structural tools sync`.
5. **Expiration:** pick a date, for example 90 days or 1 year. When it expires, sync stops and the dialog says the token was refused. Make a new token and paste it in again (step 3).
6. **Resource owner:** your account.
7. **Repository access:** choose **Only select repositories**, then pick `structural-projects` only. If you use the Crane Pick app's crane library (**Load crane library from GitHub**), also pick `Structural_References`: `apps/crane-pick` reads it with this same token and only needs Contents: Read there.
8. **Permissions** (Repository permissions): find **Contents** and set it to **Read and write**. Leave everything else at **No access**. GitHub adds **Metadata: Read-only** by itself; that is expected.
9. Click **Generate token**.
10. Copy the token (it starts with `github_pat_`). GitHub shows it **only once**. Keep it in your password manager if you want to use it on another device; otherwise make a new token for each device.

## 3. Paste it into the tools (once per device and browser)

1. Open a tool with sync (for example `Spread Footing.html`).
2. Click **Saved projects…**, then **Cloud sync (GitHub)…** at the top of the dialog.
3. Check **GitHub account** (`mlococo88`), **Repository** (`structural-projects`) and **Branch** (`main`).
4. Paste the token into **Fine-grained access token**.
5. Optional: give **This device's name**, for example `Work laptop`. It is used in the name of conflict copies.
6. Click **Test connection**. It should say:
   - "Connected to mlococo88/structural-projects."
   - "The repository is private."
   - "Branch "main" found."

   If it says the repository is **PUBLIC**, make it private first (repository **Settings**, bottom of the page, **Change visibility**).
7. Click **Close**. The setting is shared by every tool opened from the same folder in the same browser, so you do this once per browser.
8. The first time each tool's Saved projects dialog is opened with sync on, it offers **Upload all** for the projects already in that browser. Nothing in the browser is deleted or changed. **Not now** leaves them local; each one then has its own **Upload** button.

## Day to day

- Save projects as usual. Within a few seconds each one is copied to GitHub.
- Saved projects shows a **GitHub** column:

  | Status | Meaning |
  |---|---|
  | synced | Same in this browser and on GitHub. |
  | waiting to upload | Saved here and not yet on GitHub (offline, or GitHub was busy). It is sent automatically. **Sync now** tries at once. |
  | this browser only | Never uploaded (from before sync was on, or saved with "This browser only"). **Upload** sends it. |
  | GitHub newer | Changed on another device. **Get GitHub version** brings it here. |
  | conflict | Changed both here and on another device. Your version is already kept as a conflict copy. Choose **Use GitHub version** or **Keep mine**. |
  | on GitHub only | Listed under "On GitHub only" (tools with the standard save: a row of the same table, buttons Open / Download / Delete from GitHub). **Open** loads it into the tool, **Download to this browser** adds it to the list, **Delete from GitHub** deletes it (asks first). |

- On a phone or another computer: set up step 3 there, open the tool, click **Saved projects…**. Projects from other devices are under "On GitHub only". Click **Open**.
- Problems are shown in the bar at the top of Saved projects (offline, token refused, rate limit). Saves wait and are retried. Nothing is lost locally.

## Auto-save and changes from other devices (2026-11-08)

Two boxes in **Cloud sync (GitHub)…** turn these on or off. Both are **on** once sync is set up. They apply to every tool in this browser and take effect at once.

- **Auto-save open project every 30 s**
  - While a **named** project (one in Saved projects) is open and you change its inputs, the tool saves them into that project about every 30 s, once the inputs have not changed for a few seconds.
  - It uses the same Save as the Save button, so the browser list and the GitHub file are exactly what Save would make. The background upload then sends it (in the Bridge Suite, after its usual 30 s pause).
  - A file is uploaded only when its content changed, so an unchanged project makes no commit.
  - A new project that has no name yet is never auto-saved: use **Save as…** once. The tools' own autosave of the inputs on screen is unchanged.
  - Inputs restored from last time and not touched since are not auto-saved until you change something.
  - The header chip shows the state: **auto-saved 14:32**, **uploading**, or **pending (offline)** (it waits and is sent when GitHub can be reached).
  - Untick the box to save only with Save / Ctrl+S.
- **Check GitHub every 30 s for changes to the open project, and show who else has it open**
  - While the tab is visible, the tool asks GitHub every 30 s whether the open project's file changed (one request). It does not ask while the tab is hidden or minimised.
  - When another device saved it, a banner appears at the bottom left: **Updated on <device> at <time> — Load it / Keep mine**. Nothing on screen changes until you press **Load it**.
  - **Load it:** the other device's version is opened. The banner then offers **Undo**, which brings back what you had (GitHub is not changed). If you also had changes here, they are kept first as `<name> (conflict <device> <date>)`.
  - **Keep mine:** the banner closes and nothing is loaded. If you save this project later, both versions are kept (yours as a conflict copy), as before.
  - Untick the box to stop these checks.
- **Who else has it open** (same box as the GitHub check, from 2026-11-08):
  - While a named project is open, each device writes a small file next to the projects on GitHub: `projects/<tool>/.presence/<project>.<device id>.json`. It says which device has it open and since when.
  - The file is written when the project is opened, then about once a minute, but only while the tab is visible and you have used the page in the last 10 minutes.
  - It is deleted when you open another project, start a new one, untick the box, or close the page. A file that has not been refreshed for 2.5 minutes counts as closed. For example, a device that went to sleep, or a hidden tab.
  - Opening a project that another device has open asks first: **Open on <device> since <time> — edits on both may conflict**, with **Open anyway** / **Cancel**.
  - While both devices have it open, a banner says **Also open on <device>**. It goes away when the other device closes the project.
  - Each browser has its own random id (kept in this browser), so two browsers with the same device name are still told apart. Two tabs of the same browser count as one device.
  - These files are not projects. Saved projects and the home page never list them, and Download ignores them.
  - They add commits to the repository (about one a minute per device that has a project open and in use). To avoid them, untick the box: no file is written, and no other device's file is read.
- The device name in "Updated on …" is **This device's name** of the other device. Older saves, and devices with no name, show "another device".

## Save, Save as and where a project goes (tools with the standard save)

Tools that have the standard save controls (a **Save and open** card first in the Project tab, and **Project: … · Save · Saved projects…** in the header) work like this:

- **Save** (Ctrl+S) saves the open project under its name, without asking. With sync on it is copied to GitHub a few seconds later. A project that was never saved opens **Save as** instead.
- **Save as…** (Ctrl+Shift+S) asks for the name and where to save:
  - **This browser and GitHub (cloud)**: the default once sync is set up.
  - **This browser only**: kept in this browser's list and not uploaded. It shows as "this browser only" in Saved projects; **Upload** sends it later.
  - **File on this computer (.json)**: the same file as Export JSON; the browser list is not changed.
  A name that is already saved is not overwritten unless you press **Replace it**.
- **Saved projects…** lists this browser's projects and (sync on) the ones on GitHub only, in one table, with a filter box. **Delete** always asks whether to delete the GitHub copy too.
- The header chip shows the open project and whether it has unsaved changes (orange dot) or is saved (green dot), with a small GitHub badge while sync is on.

## From the home page (tools.html)

- **Saved projects** (**All saved projects** beside Recent projects, or `tools.html#projects`) lists the projects saved in this browser by every app, grouped by app, with a search box and an app filter. With sync set up, opening it reads the list of files on GitHub (one request) and shows the same statuses as the apps' dialogs (table above), plus the projects that are on GitHub only. Nothing is written while you only look.
- **Sync all to GitHub…** (it asks first) does each app's **Upload all** in one go: every project that is not on GitHub yet, or changed in this browser, is uploaded, with the same file as the app makes (its Export JSON). A project also changed on another device is not overwritten: both are kept, as in the apps. Nothing is deleted, here or on GitHub. Afterwards each app shows its projects as **synced** and does not upload them again.
- Getting a GitHub version, choosing after a conflict, opening a GitHub-only project and deleting are done in the app: click the project (or the app's name) to open the app, then **Saved projects…**. Clicking does not load the project.
- With sync off, the panel only reads this browser's lists: no request to GitHub and nothing written.
- Apps on the home page list: those in `shared/project-registry.js`. An app whose sync is added later appears there once it has an entry. An entry marked list-only shows the projects and their status but leaves uploading to the app ("open the app to sync").

## When the token expires (2026-11-15)

Nothing is lost when the token expires. Every Save still goes to the browser's list; GitHub refuses the uploads, so they are marked **waiting to upload** and go up by themselves once a new token is pasted. Files already on GitHub stay there.

- **Tell the tools the date.** In **Cloud sync (GitHub)…**, fill in **Token expires on** with the date GitHub showed when you made the token (also listed on github.com under Settings → Developer settings → Fine-grained tokens). If the browser is allowed to read the date from GitHub's replies it fills itself in, but a date you enter always wins.
- **Warning.** From 14 days before that date, a yellow banner at the top of every tool says how many days are left. **Remind me tomorrow** hides it for the rest of the day.
- **Expired or refused.** Once the date has passed, or as soon as GitHub refuses the token (expired, revoked or changed), the banner turns red and says sync is paused.
- **Reset it** (the banner lists the same steps, with a button that opens the settings):
  1. On github.com: your picture → **Settings** → **Developer settings** → **Personal access tokens** → **Fine-grained tokens**. Open the sync token and click **Regenerate token** (it keeps the repositories and permissions), or **Generate new token** as in step 2 above:
     - **Repository access:** **Only select repositories** = `structural-projects`; also `Structural_References` if you use the Crane Pick app's crane library (it only needs Contents: Read there).
     - **Permissions:** **Contents: Read and write** (GitHub applies the one Contents setting to each repository picked); everything else **No access**.
  2. Pick the new **Expiration** (for example 1 year) and copy the token (starts with `github_pat_`; shown once).
  3. In any tool: **Open Cloud sync settings** (or **Saved projects…** → **Cloud sync (GitHub)…**), paste it into **Fine-grained access token**, enter the new **Token expires on** date, click **Test connection**, then **Close**.
  4. Paste the token into each browser you use, on every computer (step 3 once per browser). One paste covers every tool in that browser (the setting is shared).
- GitHub also emails the account about a week before a token expires.

The date and the "refused" mark are kept in a new browser key, `bridgeSuite.v1.githubSync.tokenExpiry` (no tool key or format changes).

## Removing the token

- **From one device:** Saved projects… → Cloud sync (GitHub)… → **Forget token on this device**. Sync stops on that device; the projects stay in the browser and on GitHub.
- **Everywhere (revoke):** github.com → your picture → **Settings** → **Developer settings** → **Personal access tokens** → **Fine-grained tokens** → click the token → **Delete** (at the bottom). Every device using it stops syncing at once. Do this at once if a device is lost or the token may have been seen by someone else.

## Security notes

- The token is stored in **this browser's storage** on this device, in plain form (the browser has no safer place for a page opened from a file). Anyone who can use this browser profile could read it. Use **Forget token on this device** on shared or borrowed computers.
- The token is sent only to `api.github.com`, only in the request header, never in a web address. It is never shown again after you paste it (only its last four characters), never written to the console, and never part of a project file or an Export JSON.
- Limit the damage if it leaks: a token limited to the one repository with Contents only cannot reach your other repositories or your account settings. Use an expiry date.

## Limits

- Not yet tested against the real GitHub service from a page opened as a file (`file://`). GitHub's API allows browser requests from any page, including file pages, so it is expected to work. It was tested here against a stand-in GitHub that answers the same way. If **Test connection** says GitHub could not be reached on the work laptop while github.com opens in the browser, the company network may block `api.github.com`.
- GitHub limits requests to 5,000 per hour per token. The tools use a few per save, so this is reached only in unusual cases. When it is, sync waits and resumes by itself.
- Requests per hour, for each visible tab with a named project open (box on):
  - the check: about 120 (one every 30 s);
  - this device's open-here file: about 60 (once a minute; none after 10 minutes without use);
  - for each other device that has the same project open: about 60 more (its file is read when it changes);
  - auto-save while you edit: up to about 2 per save.
  - Hidden tabs make none. Several tabs open at once stay well under the limit.
- Very large repositories (over 100,000 files) are not supported for listing.
