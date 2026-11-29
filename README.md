# HenryBankki

> **Fiktiivinen leikkipankki.** Kaikki saldot, tilit, maksut, kortit, lainat ja sijoitustapahtumat ovat simulaatiota. Palvelulla ei voi siirtää, tallettaa tai nostaa oikeaa rahaa eikä tehdä oikeita sijoitustoimeksiantoja.

Moderni Nordic-tyylinen leikkipankki: Cloudflare Pages + Pages Functions + Firebase Authentication + Cloud Firestore.

## Nykyinen toteutus

- Kirjautuminen käyttäjätunnuksella ja 6–10-numeroisella PIN-koodilla.
- PIN tarkistetaan palvelimella; tietokantaan tallennetaan satunnaissuolattu PBKDF2-hash.
- Firebase Custom Token -kirjautuminen.
- Rekisteröinti luo käyttäjäprofiilin ja kuvitteellisen käyttötilin (1 000,00 €).
- Profiilin ja simuloidun saldon lukeminen palvelimen kautta.
- Cloudflare Rate Limiting -sidokset kirjautumiselle ja rekisteröinnille.
- Firestore-säännöt estävät selainasiakkaan suorat luku- ja kirjoituspyynnöt.
- Käyttöliittymä ja Cloudflare Pages -projektirunko.

Maksut, kortit, lainat, säästötavoitteet, ylläpitonäkymä ja sijoitusten harjoituskaupat eivät ole vielä toteutettuja. Älä julkaise palvelua avoimeen käyttöön ennen asetusten ja suojausten testaamista.

## Arkkitehtuuri

- `public/`: staattinen käyttöliittymä. `public/config.js` sisältää ainoastaan julkisen Firebase Web App -konfiguraation.
- `functions/api/`: Cloudflare Pages Functions -rajapinta.
- `functions/_lib/firebase.js`: palvelinpuolen Firebase/Firestore-apurit.
- Firebase Authentication: käyttäjäistunnot ja Custom Tokenit.
- Cloud Firestore: käyttäjä-, tili- ja PIN-hash-tiedot.
- Firebase Hostingia tai Firebase Cloud Functionsia ei käytetä.

## Käyttöönotto

1. Luo Firebase-projekti ja lisää Web App.
2. Ota käyttöön Firebase Authentication ja Firestore.
3. Lisää Firebase Web Appin arvot tiedostoon `public/config.js`.
4. Luo Google Cloudissa palvelutili ja anna sille vain tarvittavat Firestore- ja Identity Toolkit -oikeudet.
5. Lisää koko palvelutilin JSON Cloudflare Pagesin salaisuudeksi nimellä `FIREBASE_SERVICE_ACCOUNT_JSON`. Älä koskaan lisää sitä repositoryyn.
6. Lisää Cloudflare Pagesin ympäristömuuttujat `FIREBASE_PROJECT_ID` ja `FIREBASE_API_KEY`.
7. Varmista, että `LOGIN_LIMITER` ja `REGISTER_LIMITER` -rate limit -sidokset ovat käytössä Wrangler-konfiguraatiossa.
8. Ota Firebase Consolessa käyttöön `firestore.rules`.
9. Yhdistä GitHub-repository Cloudflare Pagesiin. Build command jätetään tyhjäksi ja output directoryksi asetetaan `public`.
10. Testaa ensin yksityisesti ja käytä vain keksittyjä tunnuksia ja saldoja.

## Turvahuomiot

- Älä koskaan käytä oikean pankin PIN-koodia.
- PIN on simulaatiopalvelun tunniste, ei oikean pankin tunnistautumisratkaisu.
- PIN-hash lasketaan PBKDF2-SHA-256:lla ja satunnaisella suolalla palvelimella.
- Kirjautumisen ja rekisteröinnin IP-kohtaiset nopeusrajat ovat käytössä.
- Rahamäärät tallennetaan kokonaisina sentteinä.
- Saldot ja tapahtumat saa muuttaa vain palvelin.
- Sijoitusten hinnat ovat viitetietoa; kaikki ostot ja omistukset ovat simuloituja.

## Tärkeää

Tämä on leikkipankki, ei oikea pankki, maksupalvelu tai sijoituspalvelu. Nykyinen versio on toiminnallinen kirjautumisen ja tilin perustamisen pohja, ei vielä kaikkien suunniteltujen pankkitoimintojen valmis julkaisuversio.
