# ESP32 Technics Remote

Telecomandă IR pentru sistemul **Technics SC-CA1060** (1994: amplificator
SE-CA1060, tuner ST-CA1060, deck RS-CA1060, CD SL-CA1060), construită cu un
**ESP32-C3 SuperMini** și un emițător IR **KY-005**, pe **ESPHome**, controlată
din **Home Assistant** sau direct din browser.

Telecomanda originală (probabil RAK-CH143WH / RAK-CH729WH) lipsește, iar
codurile ei nu sunt publice. De aceea firmware-ul are două părți:

1. **Butoane candidate**: coduri Panasonic din [IRDB](https://github.com/probonopd/irdb/tree/master/codes/Panasonic)
   pentru sisteme audio din aceeași perioadă (Technics = Panasonic, același protocol).
2. **Mod de cercetare**: trimiți orice cod (Device / Subdevice / Function) sau
   scanezi automat toate funcțiile 0–255 și observi la ce reacționează sistemul.

## Piese

| Piesă | Note |
|---|---|
| ESP32-C3 SuperMini | USB-C |
| KY-005 (emițător IR 940 nm) | rază ~1–3 m legat direct la GPIO |

## Conectare

```
KY-005            ESP32-C3 SuperMini
  S   (semnal) ──── GPIO4
  +   (mijloc) ──── 3V3
  -            ──── GND
```

Îndreaptă LED-ul IR spre senzorul de telecomandă de pe panoul frontal
(fereastra „REMOTE SENSOR”). Dacă raza e prea mică, LED-ul poate fi comandat
printr-un tranzistor (2N2222 + rezistor ~33 Ω, alimentat din 5V).

## Instalare

```bash
cp secrets.example.yaml secrets.yaml      # completează Wi-Fi și cheia API
pip install esphome
esphome run technics-remote.yaml          # prima dată pe USB, apoi OTA prin Wi-Fi
```

Cheia API se generează cu:

```bash
python3 -c "import secrets,base64;print(base64.b64encode(secrets.token_bytes(32)).decode())"
```

Alternativ: copiază YAML-ul și `include/panasonic_code.h` în add-on-ul
ESPHome din Home Assistant.

## Testare din browser (fără HA)

Deschide `http://technics-remote.local`. Toate butoanele și entitățile de
cercetare apar acolo. Log-ul live e pe aceeași pagină sau cu
`esphome logs technics-remote.yaml`.

## Cum găsești codurile

1. Pune sistemul în standby, cu ESP-ul la 1–2 m de senzor.
2. Încearcă întâi butoanele candidate (**RX309 …**, **Receiver …**).
3. Dacă nu reacționează nimic, setează **Cercetare Device** = 160,
   **Subdevice** = 194, **Function** = 0, **Interval** = 2 s și pornește
   **Cercetare Scanare**. Urmărește sistemul; când reacționează, oprește
   scanarea. **Ultimul cod trimis** arată codul (din cauza intervalului, poate
   fi cel de dinainte). Confirmă cu **Cercetare Trimite cod**.
4. Încearcă și alte subdevice-uri (0, 4, 28, apoi restul 0–255) și alte
   device-uri (de ex. 160–170).
5. Notează codurile găsite în tabelul de mai jos și adaugă-le ca butoane fixe
   în `technics-remote.yaml`.

## Coduri

Codificare: `address 0x4004`, comanda calculată din device/subdevice/function de
`tools/panasonic_code.py` (aceeași logică în `include/panasonic_code.h`).

| Buton | Device | Subdevice | Function | Comandă ESPHome | Sursă IRDB | Confirmat |
|---|---|---|---|---|---|---|
| RX309 Power | 160 | 194 | 191 | `0x0543FDBB` | Panasonic/Unknown_RAK-RX309W | ❔ |
| RX309 Volum sus | 160 | 194 | 176 | `0x05430D4B` | Panasonic/Unknown_RAK-RX309W | ❔ |
| RX309 Volum jos | 160 | 194 | 177 | `0x05438DCB` | Panasonic/Unknown_RAK-RX309W | ❔ |
| RX309 CD | 160 | 194 | 182 | `0x05436D2B` | Panasonic/Unknown_RAK-RX309W | ❔ |
| RX309 Deck | 160 | 194 | 173 | `0x0543B5F3` | Panasonic/Unknown_RAK-RX309W | ❔ |
| RX309 Tuner band | 160 | 194 | 184 | `0x05431D5B` | Panasonic/Unknown_RAK-RX309W | ❔ |
| RX309 CD Play | 160 | 194 | 135 | `0x0543E1A7` | Panasonic/Unknown_RAK-RX309W | ❔ |
| RX309 CD Stop | 160 | 194 | 128 | `0x05430147` | Panasonic/Unknown_RAK-RX309W | ❔ |
| Receiver Volum sus | 160 | 0 | 32 | `0x05000401` | Panasonic/Receiver | ❔ |
| Receiver Volum jos | 160 | 0 | 33 | `0x05008481` | Panasonic/Receiver | ❔ |
| Receiver Mute | 160 | 0 | 50 | `0x05004C49` | Panasonic/Receiver | ❔ |
| Receiver Aux | 160 | 0 | 154 | `0x0500595C` | Panasonic/Receiver | ❔ |
| Receiver Tuner | 160 | 4 | 164 | `0x05202500` | Panasonic/Receiver | ❔ |
| Receiver Power off | 160 | 28 | 61 | `0x0538BC81` | Panasonic/Receiver | ❔ |

## Home Assistant

După ce codurile sunt confirmate, adaugă dispozitivul în HA (ESPHome îl
descoperă automat). Un card de exemplu e în
[`homeassistant/dashboard-card.yaml`](homeassistant/dashboard-card.yaml).

## Dezvoltare

```bash
python3 -m pytest tests -q    # testează codificarea Panasonic
```
