# Project Lessons

## 2026-06-16 - CTrack Module Assets Stay Under the Module Path

- Trigger: cPanel deploys, Vite build output, asset paths, or `rsync --delete`.
- Root cause: root `/assets/...` references invite copying module files into `/home/ctrak/public_html/assets`, which belongs to the parent CTrack site.
- Rule for future agents: Vite production builds must emit `/mccletters/assets/...` for MCC Letters, and deploys must sync only to `/home/ctrak/public_html/mccletters/` or another module-owned folder.
- Verification: run `powershell -NoProfile -ExecutionPolicy Bypass -File scripts/verify-mccletters-deploy-preflight.ps1` before upload or destructive sync.
