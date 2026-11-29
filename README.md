# HenryBankki

> **Fiktiivinen leikkipankki.** Kaikki saldot, tilit, maksut, kortit, lainat ja sijoitustapahtumat ovat simulaatiota. Palvelulla ei voi siirtää, tallettaa tai nostaa oikeaa rahaa eikä tehdä oikeita sijoitustoimeksiantoja.

HenryBankki is a play-bank application built for Cloudflare Pages + Pages Functions, Firebase Authentication and Cloud Firestore.

## Architecture

- **Frontend:** static HTML, CSS and JavaScript hosted on Cloudflare Pages.
- **Backend:** Cloudflare Pages Functions under `functions/api/`.
- **Authentication:** Firebase Authentication. The planned sign-in UX is username + PIN, with server-side verification and Firebase custom tokens.
- **Database:** Cloud Firestore. Critical financial records are writable only by trusted server code.
- **Configuration:** public Firebase web configuration lives in `public/config.js`. Private service-account credentials and API secrets belong in Cloudflare environment secrets only.

Firebase Hosting and Firebase Cloud Functions are not used.

## Status

This repository is the initial project foundation. Do not treat it as a production-ready banking system. Authentication, Firestore provisioning, server-side ledger operations, admin controls, market-data integration and deployment configuration must be completed and tested before enabling public registration.

## Setup outline

1. Create a Firebase project.
2. Enable Firebase Authentication and Cloud Firestore.
3. Put the Firebase web app settings in `public/config.js`.
4. Deploy the site using Cloudflare Pages with the repository root as the project root.
5. Configure the required Cloudflare environment secrets before enabling backend endpoints.
6. Apply `firestore.rules` and the documented indexes.
7. Test with fictional demo accounts and fictional balances only.

## Safety and data model principles

- Store monetary values as integer euro cents.
- Never trust balances or transaction amounts supplied by the browser.
- Record transfers as balanced ledger entries.
- Do not delete ledger history to correct mistakes; use reversing entries.
- Add idempotency keys to all money-like mutation endpoints.
- Rate-limit login attempts and store only salted, slow PIN hashes.
- Never put private keys, service-account JSON, admin credentials or market API secrets in the public repository.
- Investment prices are reference data only; all orders and holdings are simulated.

## License

No license has been selected yet. All rights reserved by the repository owner unless a license is added.
