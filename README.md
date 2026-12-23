# Eskarityökalut

Esikoulun (6–7 v.) opettajan luokkatyökalut iPadille (vaaka & pysty) ja 65" Clevertouch-taululle. Täysin offline-toimiva PWA ilman mainoksia, tilejä tai verkkoseurantaa.

> **Tila:** Suunnitteluvaihe — sovellusta ei ole vielä rakennettu. Katso yksityiskohtainen suunnitelma tiedostosta [`PLAN.md`](./PLAN.md).

## Suunnitellut työkalut

1. **Ajastin** — Selkeä Time Timer -tyylinen suhteellinen kiekkoajastin sekä leikkisä **Haaste**-tila (esim. pukemiseen ja siivoukseen) käännetyllä palkitsemislogiikalla.
2. **Äänimittari** — Liikennevalopohjainen äänenvoimakkuusmittari (`Vihreä` = kuiskaus/hiljainen, `Keltainen` = normaali puheääni, `Punainen` = liian kova/ulkoääni) valittavalla tavoitetasolla, rauhallisella keskiarvoistuksella ja laitekohtaisella kalibroinnilla. Ei tallenna ääntä.
3. **Arpoja** — Onnenpyörä sekä pari- ja ryhmäjako. Tukee paikallisesti laitteelle tallennettua ryhmän etunimilistaa (päiväkohtaisella poissaolomerkinnällä) sekä valmiita numero-, kirjain- ja omia listoja.

## Perusperiaatteet

- **Digitaalisuudella on oltava selvä etu:** Työkalu kuuluu pakkiin vain, jos se tarjoaa reaaliaikaista palautetta, näkyvyyttä koko ryhmälle taululla tai selkeää sujuvuusetua fyysisiin välineisiin verrattuna.
- **Tutkimusperustaisuus ja rauhallinen visuaalisuus:** Sama selkeä paperileike-ilme, SIL Andika -typografia ja kosketushygienia kuin [`Eskaripelit`](https://github.com/jkkoa/Eskaripelit)-sovelluksessa.
- **Tietosuoja:** Täysin paikallinen toteutus ilman pilvipalvelimia tai analytiikkaa. Äänimittari analysoi vain reaaliaikaista äänenvoimakkuutta tallentamatta ääntä; Arpojan etunimilista pysyy vain kyseisen laitteen selaimessa (`localStorage`).
