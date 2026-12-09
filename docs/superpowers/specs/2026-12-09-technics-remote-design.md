# Telecomandă IR pentru Technics SC-CA1060 (ESP32-C3 + ESPHome) — design

## De ce
Sistemul Technics SC-CA1060 (1994: amplificator SE-CA1060, tuner ST-CA1060,
deck RS-CA1060, CD SL-CA1060) nu mai are telecomanda originală. Vrem să-l
controlăm din Home Assistant (dashboard + automatizări), unde rulează deja
~12 dispozitive ESPHome.

## Obiective
- ESP32-C3 SuperMini + modul emițător IR KY-005, firmware ESPHome.
- Butoane în HA pentru funcțiile de bază (Power, Volum +/-, Mute, surse).
- **Mod de cercetare** a codurilor, pentru că nu avem telecomanda și codurile
  exacte nu sunt publice: trimitere manuală a unui cod ales și scanare
  automată a funcțiilor 0–255 pentru un device/subdevice dat.
- Testare fără HA, din browser, prin `web_server` ESPHome.
- Repo GitHub (privat) cu YAML, README, schemă de conectare, tabel de coduri
  confirmate.

## Non-obiective
- Firmware separat în PlatformIO/Arduino (ESPHome acoperă și testarea).
- Receptor IR / învățare coduri (nu există telecomandă de citit).
- Butoane fizice pe dispozitiv.

## Constrângeri
- Codurile Technics nu sunt confirmate. Technics = Panasonic, protocol
  Panasonic/Kaseikyo 48 biți (vendor 0x4004). Candidați din IRDB:
  - `Panasonic/Unknown_RAK-RX309W` (device 160, subdevice 194): Power 191,
    Vol+ 176, Vol- 177, CD 182, Deck 173, Tuner band 184 …
  - `Panasonic/Receiver` (160/0: Vol+ 32, Vol- 33, Mute 50, Aux 154;
    160/4: Tuner 164; 160/28: Power off 61).
- Sistemul trebuie să aibă senzor IR (de verificat pe panoul frontal).
- KY-005 legat direct la GPIO → rază ~1–3 m. Dacă nu ajunge, se adaugă un
  tranzistor (îmbunătățire ulterioară).

## Abordări considerate
1. **ESPHome direct, cu mod de cercetare + web_server** — ALEASĂ. Un singur
   firmware pentru test și pentru HA; OTA după prima încărcare.
2. PlatformIO întâi pentru teste prin serial, apoi ESPHome — respinsă: dublează
   munca, nu aduce nimic în plus.
3. Blaster IR comercial (Broadlink) — respinsă: nu folosește ESP32-ul, nu e
   proiect propriu.

## Design
- Placă: `esp32-c3-devkitm-1`; KY-005 S → GPIO4, `+`/middle → 3V3, `-` → GND.
- Codificare Panasonic în ESPHome: `address: 0x4004`,
  `command = rev(D)<<24 | rev(S)<<16 | rev(F)<<8 | (rev(D)^rev(S)^rev(F))`,
  `rev` = inversarea biților unui octet (IRDB dă valori LSB-first).
  Verificare: TV Power IRDB 128/0/61 → `0x0100BCBD` (cod Panasonic cunoscut).
- Entități de cercetare: number `Device`, `Subdevice`, `Function`; buton
  `Trimite cod`; switch `Scanare` (trimite Function curent, apoi +1 la fiecare
  interval, se oprește la 255); number `Interval scanare` (s); text_sensor
  `Ultimul cod trimis`; buton `Repetă de 3 ori`.
- Butoane candidate: cele de mai sus, prefixate cu setul (ex. „RX309 Power”).
- Secretele în `secrets.yaml` (ignorat de git), cu `secrets.example.yaml`.

## Lăsat în seama implementării
- Numele exacte ale entităților, intervalul implicit al scanării (2 s).
- Dashboard card exemplu pentru HA.
