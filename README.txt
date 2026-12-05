TabSave website
================

This is a static website. No build step or server code is needed.

Preview
-------
Open index.html in a browser, or upload the whole website folder to a static
website host. Keep tabsave.zip, index.html, logo.svg, and styles.css together
so the download button, image, and styles continue to work.

Publish
-------
Choose a static host such as GitHub Pages, Cloudflare Pages, or Netlify. Upload
the contents of this website folder (not the parent project folder). The
website's public address is provided by the host; you can connect a domain
name in that host's settings if you have one.

The site has no tracking scripts or remote font dependency. The download link
serves tabsave.zip from the same folder as index.html. The site theme is local
to each visitor's browser. Public comments require a Supabase project with
GitHub, Google, and email/password sign-in configured; see COMMENTS-SETUP.txt.
The comments service stores public comments and ratings, and private reports.
It does not receive or store provider passwords or OAuth client secrets.

The ZIP contains the Chrome extension source files. To install it, download and
extract the ZIP, visit chrome://extensions in Chrome, turn on Developer mode,
choose Load unpacked, and select the extracted TabSave folder.

This version adds collections, pinned pages, saved window groups, reminders for
saved pages, a reading streak, JSON backup and restore, and two offline games. Importing a backup
replaces the TabSave data in that Chrome profile. A backup contains your saved
page addresses and notes, so keep it private.

Reminders can notify while Chrome is running. Reminders that come due while
Chrome is fully closed are scheduled when Chrome starts again.
