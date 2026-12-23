# Eskarityökalut

Esikoulun (6–7 v.) opettajan luokkatyökalut iPadille (vaaka & pysty) ja 65" Clevertouch-taululle. Täysin offline-toimiva PWA ilman mainoksia, tilejä tai verkkoseurantaa.

> **Tila:** Suunnitteluvaihe — sovellusta ei ole vielä rakennettu. Katso yksityiskohtainen suunnitelma tiedostosta [`PLAN.md`](./PLAN.md).

## Suunnitellut työkalut

Rakennusjärjestyksessä:

1. **Ajastin** — Time Timer -tyylinen kiekkoajastin sekä ryhmän yhteinen **Haaste**-tila pukemiseen ja siivoukseen.
2. **Arpoja** — Onnenpyörä sekä pari- ja ryhmäjako. Muistaa päivästä toiseen, kenen vuoro on jo ollut, ja jättää poissaolijat pois.
3. **Pistekierto** — Pistetyöskentelyn ryhmät, pisteet ja aika samassa näkymässä.
4. **Äänimittari** — Liikennevalo (`Vihreä` = kuiskaus/hiljainen, `Keltainen` = normaali puheääni, `Punainen` = liian kova/ulkoääni) lyhyisiin, valittuihin hetkiin. Ei tallenna ääntä.
5. **Hengitys** — Minuutin rauhoittumishetki neljällä hitaalla hengityksellä.
6. **Äänestys** — Ryhmän yhteinen äänestys, josta syntyy pylväskuvio.

## Perusperiaatteet

- **Digitaalisuudella on oltava selvä etu:** Työkalu kuuluu pakkiin vain, jos se tarjoaa reaaliaikaista palautetta, näkyvyyttä koko ryhmälle taululla tai selkeää sujuvuusetua fyysisiin välineisiin verrattuna.
- **Tutkimusperustaisuus ja rauhallinen visuaalisuus:** Sama selkeä paperileike-ilme, SIL Andika -typografia ja kosketushygienia kuin [`Eskaripelit`](https://github.com/jkkoa/Eskaripelit)-sovelluksessa.
- **Tietosuoja:** Täysin paikallinen toteutus ilman pilvipalvelimia tai analytiikkaa. Äänimittari analysoi vain reaaliaikaista äänenvoimakkuutta tallentamatta ääntä; Arpojan etunimilista pysyy vain kyseisen laitteen selaimessa (`localStorage`).
