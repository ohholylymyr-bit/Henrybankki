# HenryBankki

**Fiktiivinen leikkipankki.** Kaikki saldot, tilisiirrot, kortit, laskut, lainat ja sijoitukset ovat kuvitteellisia. Palvelulla ei käsitellä oikeaa rahaa.

## Arkkitehtuuri
- Cloudflare Pages hostaa `public/`-kansion ja `functions/` sisältää Pages Functions -rajapinnat.
- Firebase Authentication hoitaa käyttäjätunnus + PIN -kirjautumisen (Email/Password-providerin avulla).
- Cloud Firestore tallentaa profiilit, leikkitilit ja sovelluksen harjoitustiedot.
- Ei Firebase Hostingia, Firebase Cloud Functionsia, palvelutiliä tai palvelutilin salaisuutta.
- Julkiset Firebase Web App -asetukset: `public/config.js`.

## Käyttöönotto
1. Firebase Consolessa luo projekti ja Web App.
2. Authentication → Sign-in method → ota Email/Password käyttöön.
3. Luo Firestore Database.
4. Täytä `public/config.js` Firebase Web Appin julkisilla asetuksilla. Älä koskaan lisää siihen yksityisiä avaimia.
5. Julkaise `firestore.rules` Firestoreen.
6. Cloudflare Pages → Create project → Connect to Git → valitse tämä repository. Build command tyhjäksi, output directory `public`.
7. Cloudflare Pages Functions löydetään automaattisesti `functions/`-hakemistosta.

## Ominaisuudet tässä versiossa
- Uudistettu responsiivinen käyttöliittymä: viimeistelty kirjautumisnäkymä, sivupalkki, saldokortti, kuukausittaiset siirtokoosteet ja mobiilinavigaatio.
- Tapahtumahistorian haku sekä CSV-vienti.
- Käyttäjätunnus/PIN rekisteröinti ja kirjautuminen.
- 1 000,00 € fiktiivinen aloitussaldo.
- Käyttäjien väliset simuloidut tilisiirrot (atominen Firestore-transaktio ja sääntöjen saldo-/vastapuolitarkistukset).
- Tapahtumahistoria, säästötavoitteet, laskujen luonnit, leikkikortit, lainalaskuri ja harjoitushakemukset.
- Sijoitusten harjoitustoimeksiannot oikeiden ETF-rahastojen symboleilla. Näytettävät hinnat ovat koodiin asetettuja esimerkkihintoja, eivät ajantasaisia markkinahintoja.
- Ylläpitonäkymä voidaan avata vain käyttäjälle, jonka `users/{uid}.role` on ylläpitäjän toimesta asetettu arvoon `admin` Firebase Consolessa.

## Rajoitukset ja turvallisuus
- Älä käytä oikean pankin PIN-koodia. 6–10 numeron PIN on leikkipalvelun tunniste, ei vahva salasana.
- Käyttäjätunnus muunnetaan muotoon `tunnus@henrybankki.invalid` vain Firebase Authenticationin sisäiseksi kirjautumistunnisteeksi.
- Rekisteröityminen antaa kiinteän 1 000,00 € alkusaldon. Käyttäjä ei voi muuttaa omaa saldoaan mielivaltaisesti.
- Tilisiirrot tallennetaan atomisena Firestore-eräkirjoituksena. Säännöt tarkistavat lähettäjän vähennyksen ja vastaanottajan lisäyksen ilman, että vastaanottajan saldoa tarvitsee lukea selaimeen.
- Muiden toimintojen tiedot ovat henkilökohtaisia harjoitusmerkintöjä. Laskun maksamista, korttimaksuja, lainan nostoa tai oikeaa arvopaperikauppaa ei tapahdu.
- Tämä ei ole pankki, maksupalvelu, säilytyspalvelu eikä sijoituspalvelu.

## Testaus ennen käyttöä
Tee kaksi testikäyttäjää, siirrä pieni kuvitteellinen summa niiden välillä ja varmista, että molemmat saldot muuttuvat oikein. Testaa myös, ettei käyttäjä pysty muokkaamaan tilinsä saldoa suoraan Firestore-konsolin ulkopuolelta.

## Erilliset sivut
Cloudflare Pages julkaisee jokaisen näkymän omana HTML-tiedostonaan:
- `index.html` – kirjautunut etusivu / yleiskatsaus
- `login.html` – kirjautuminen ja käyttäjätilin luonti
- `transfers.html` – tilisiirrot
- `history.html` – tapahtumat ja CSV-vienti
- `savings.html` – säästötavoitteet
- `invoices.html` – laskut
- `cards.html` – simuloidut kortit
- `loans.html` – lainalaskuri
- `invest.html` – sijoitussimulaatio
- `admin.html` – ylläpito

Kaikki sivut käyttävät yhteistä `app.js`- ja `styles.css`-tiedostoa. Kirjautumisen tilaa kuunnellaan Firebase Authin avulla: kirjautunut käyttäjä ohjataan pois kirjautumissivulta, ja kirjautumaton käyttäjä ohjataan kirjautumissivulle. HTML:n `hidden`-attribuutti pakotetaan CSS:ssä piilottamaan elementti.
