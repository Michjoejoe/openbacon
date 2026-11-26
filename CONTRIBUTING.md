# Contributing to Bacon

Thank you for helping. Bacon is small, so a short note in an issue before a large pull request saves both of us time.

## Before your first pull request

1. **Sign the CLA.** The CLA bot comments on your first pull request and asks you to reply with one sentence. Read [CLA.md](CLA.md) first: you keep your copyright, and the project may offer Bacon under other licences too. Without a signature we cannot merge.
2. **Read the hard rules** in [CLAUDE.md](CLAUDE.md). A contribution must keep all of them. The most important:
   - No emotion recognition. The voice agent only analyses what is said.
   - The agent always says it is an AI before the interview starts.
   - Team level only: no scores or lists per employee, and nothing shown below the minimum group size.
   - Personal data stays in the EU. Integrations are read-only, with the smallest possible scopes.
3. **No secrets or personal data** in code, tests, issues or screenshots. Test data is invented and in English.

## How to work

- The app is in `web/`: `npm install`, then `npm run dev`.
- Check your change with `npx tsc --noEmit`, `npm run lint` and `npx vitest run`. Don't run `next build` while the dev server is running.
- Use the design tokens and the components in `web/src/components/ui.tsx`, never hard-coded colours. UI text goes through `lib/i18n`, in Danish and English.
- Keep it accessible (WCAG 2.1 AA), and make sure it works at phone width.

## How your change gets in

This public repository is a snapshot of Bacon's main repository. When we accept a pull request, we bring it into the main repository with you credited as co-author (`Co-authored-by`), and it comes back here in the next snapshot. Your pull request is then closed with a link to the snapshot.

## Security

Found a security problem? Don't open a public issue. Write to hello@heybacon.ai with the steps to reproduce it. We answer within a few working days.

## The name

Forks are welcome, but under their own name and logo. See [TRADEMARK.md](TRADEMARK.md).
