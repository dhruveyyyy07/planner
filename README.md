# Planner 2027

## Architecture
MacBook / Android (installed web app) -> GitHub Pages (app files) -> Supabase (logins + one private planner per user)

## Setup (once)
1. supabase.com: create a free project.
2. SQL Editor: run `schema.sql`.
3. Authentication > Sign In / Providers > Email: turn **Confirm email** off.
4. Project Settings > API: copy the project URL and anon/publishable key into `config.js`.
5. github.com: new public repository, upload every file, then Settings > Pages > deploy from `main`.

## Install
- MacBook: open the site in Chrome > address bar install icon (Safari: File > Add to Dock).
- Android: open in Chrome > menu > Install app.

## Good to know
- Once your friends have signed up, turn off new sign-ups in Supabase.
- No "forgot password": you can delete and recreate the account in Supabase.
- If two devices edit while one is offline, the cloud copy wins.
- Updating: replace files in the repository; installed apps pick them up on next open.
- Free Supabase projects pause after a period of inactivity; restore from the dashboard.
