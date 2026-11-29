# HenryBankki

> **Fiktiivinen leikkipankki.** Kaikki saldot, tilit, maksut, kortit, lainat ja sijoitustapahtumat ovat simulaatiota. Oikeaa rahaa ei käsitellä.

Cloudflare Pages + Pages Functions + Firebase Authentication + Cloud Firestore.

## Toteutettu perusta

- Käyttäjätunnus + PIN -kirjautuminen Firebase Authenticationin sähköposti/salasana-tunnistuksen avulla. Käyttäjälle ei näytetä eikä tarvita sähköpostiosoitetta: tunnus muunnetaan sisäiseksi `@henrybankki.invalid`-aliasosoitteeksi.
- Rekisteröinti luo Firestoreen käyttäjän, yksilöllisen käyttäjätunnuksen ja kuvitteellisen käyttötilin (1 000,00 €).
- Käyttäjä voi lukea vain oman profiilinsa ja oman tilinsä.
- Asiakas ei voi muuttaa saldoa eikä kirjoittaa muihin käyttäjiin.
- Firebase Web API -asetukset ovat `public/config.js`-tiedostossa. Firebase Web API -avain on julkinen projektitunniste, ei palvelutilin salaisuus.
- Cloudflare Pages Functions -toiminto lukee käyttäjän tietoja käyttäjän omalla Firebase ID-tokenilla; Firestore Security Rules valvoo käyttöoikeudet.
- **Palvelutiliä, Firebase Admin SDK:ta tai yksityisiä avaimia ei tarvita.**

## Firebase-asetukset

1. Firebase Consolessa: Authentication → Sign-in method → ota käyttöön **Email/Password**.
2. Luo Firestore Database.
3. Tarkista `public/config.js`: siinä ovat tämän projektin julkiset Firebase Web App -asetukset. Älä lisää sinne palvelutilin avaimia tai muita salaisuuksia.
4. Julkaise `firestore.rules` Firestoreen.
5. Cloudflare Pages: yhdistä tämä GitHub-repository, jätä build command tyhjäksi ja aseta output directoryksi `public`.
6. Aseta Cloudflare Pagesin ympäristömuuttujaksi `FIREBASE_PROJECT_ID=henrybankkiv2` (tai oman Firebase-projektisi ID, jos vaihdat projektia).

## Tietoturvan rajat

PIN toimii Firebase Authenticationin salasanana. 6-numeroinen PIN on tarkoitettu vain leikkikäyttöön; älä käytä samaa PIN-koodia missään oikeassa palvelussa. Firebase Auth hoitaa tunnisteiden tallennuksen. Firestore-säännöt sallivat tilin luomisen vain kiinteällä 1 000,00 € alkusaldolla ja estävät selainta muuttamasta saldoa. Tämä versio ei vielä sisällä siirtoja, laskuja, kortteja, lainoja, sijoituskauppoja tai ylläpitotoimintoja.

## Tärkeää

HenryBankki ei ole pankki, maksupalvelu eikä sijoituspalvelu. Kaikki saldot ja tapahtumat ovat kuvitteellisia.
