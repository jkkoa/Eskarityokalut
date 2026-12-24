# Eskarityökalut

Esikoulun (6–7 v.) opettajan luokkatyökalut iPadille (vaaka & pysty). Täysin offline-toimiva PWA ilman mainoksia, tilejä tai verkkoseurantaa.

> **Tila:** Ajastin, Äänimittari ja iPad-testisivu on rakennettu, mutta niitä ei ole vielä kokeiltu oikealla iPadilla. Suunnitelma: [`PLAN.md`](./PLAN.md).

## Työkalut

1 ja 3 ovat valmiita kokeiltavaksi, 2 on suunnitteilla:

1. **Ajastin** — Time Timer -tyylinen kiekkoajastin sekä ryhmän yhteinen **Haaste**-tila (`Valmis!` ennen kuin aika loppuu) pukemiseen ja siivoukseen.
2. **Arpoja** — Onnenpyörä sekä pari- ja ryhmäjako. Muistaa päivästä toiseen, kenen vuoro on jo ollut, ja jättää poissaolijat pois.
3. **Äänimittari** — Liikennevalo (`Vihreä` = kuiskaus/hiljainen, `Keltainen` = normaali puheääni, `Punainen` = liian kova/ulkoääni) lyhyisiin, valittuihin hetkiin. Ei tallenna ääntä.

## Perusperiaatteet

- **Digitaalisuudella on oltava selvä etu:** Työkalu kuuluu pakkiin vain, jos se tarjoaa reaaliaikaista palautetta, näkyvyyttä koko ryhmälle tai selkeää sujuvuusetua fyysisiin välineisiin verrattuna.
- **Tutkimusperustaisuus ja rauhallinen visuaalisuus:** Sama selkeä paperileike-ilme, SIL Andika -typografia ja kosketushygienia kuin [`Eskaripelit`](https://github.com/jkkoa/Eskaripelit)-sovelluksessa.
- **Tietosuoja:** Täysin paikallinen toteutus ilman pilvipalvelimia tai analytiikkaa. Äänimittari analysoi vain reaaliaikaista äänenvoimakkuutta tallentamatta ääntä; Arpojan etunimilista pysyy vain kyseisen laitteen selaimessa (`localStorage`).

## Kehitys

Ei käännösvaihetta eikä riippuvuuksia. Paikallinen palvelin: `python3 -m http.server`, sitten `http://localhost:8000/`.

- `index.html` on sovellus, `testi.html` iPadin testisivu (ääni, näytön pito päällä, mikrofoni, tallennus).
- Aina kun jokin tiedosto muuttuu: `node scripts/sync-sw-cache.mjs`, muuten iPadit eivät saa päivitystä.
- Tarkistus: `node scripts/check-ui.mjs`
