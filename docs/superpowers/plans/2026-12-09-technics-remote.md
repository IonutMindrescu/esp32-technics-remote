# Telecomandă IR Technics SC-CA1060 — plan de implementare

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Firmware ESPHome pentru ESP32-C3 SuperMini + KY-005 care trimite coduri Panasonic/Kaseikyo către sistemul Technics, cu butoane candidate și mod de cercetare (trimitere manuală + scanare), testabil din browser și apoi din HA.

**Architecture:** Un singur YAML ESPHome. Codificarea IRDB → comandă ESPHome stă într-un header C++ mic (`include/panasonic_code.h`) folosit din lambda-uri, oglindit de un script Python testat (`tools/panasonic_code.py`) care generează și tabelul de coduri din README.

**Tech Stack:** ESPHome (versiune recentă, ESP32-C3), `remote_transmitter`, `web_server`, Python 3 + pytest.

**Spec:** `docs/superpowers/specs/2026-12-09-technics-remote-design.md`

## Global Constraints
- Placă `esp32-c3-devkitm-1`, KY-005 pe GPIO4.
- Panasonic: `address: 0x4004`; `command = rev(D)<<24 | rev(S)<<16 | rev(F)<<8 | (rev(D)^rev(S)^rev(F))`.
- Secretele doar în `secrets.yaml` (gitignored); `secrets.example.yaml` în repo.
- Repo GitHub privat.

## Review Focus
- Scanare pornită cu Function = 255 sau oprită la 255 → trebuie să se oprească singură, fără overflow la 0.
- Scanare + apăsare „Trimite cod” în paralel → ambele trimit, fără blocaj.
- Valori number în afara 0–255 → limitate de min/max ale entității.
- Reboot în timpul scanării → switch pornește OFF (`restore_mode: ALWAYS_OFF`).
- Codificarea greșită a ordinii biților → testul TV Power `0x0100BCBD` o prinde.

---

### Task 1: Codificare Panasonic (Python + C++)

**Files:**
- Create: `tools/panasonic_code.py`, `tests/test_panasonic_code.py`, `include/panasonic_code.h`

**Interfaces:**
- Produces: `panasonic_command(device:int, subdevice:int, function:int) -> int` (Python); `uint32_t panasonic_command(uint8_t d, uint8_t s, uint8_t f)` (C++, inline).

- [ ] Test: `panasonic_command(128,0,61) == 0x0100BCBD`; `panasonic_command(160,194,191)` == valoarea calculată manual `0x0543FDBB`; valori >255 → `ValueError`.
- [ ] Rulează `python3 -m pytest tests -q` → FAIL; implementează; rulează → PASS.
- [ ] `python3 tools/panasonic_code.py` tipărește tabelul Markdown al candidaților.
- [ ] Commit.

### Task 2: YAML ESPHome

**Files:** Create `technics-remote.yaml`, `secrets.example.yaml`, `.gitignore`

- [ ] Entități: number `Device` (implicit 160), `Subdevice` (194), `Function` (0), `Interval scanare` (1–10 s, implicit 2); button `Trimite cod`; switch `Scanare`; text_sensor `Ultimul cod trimis`; butoane candidate din spec.
- [ ] Scanarea: `interval: 1s` cu contor; când switch-ul e ON și a trecut intervalul, trimite Function curent, publică text, incrementează; la 255 trimite și oprește switch-ul.
- [ ] Verificare: `esphome config technics-remote.yaml` → fără erori; `esphome compile technics-remote.yaml` → SUCCESS.
- [ ] Commit.

### Task 3: Documentație

**Files:** Create `README.md`, `docs/wiring.md` (în README), `homeassistant/dashboard-card.yaml`

- [ ] README: scop, piese, schemă conectare, instalare (USB prima dată, apoi OTA), cum se face cercetarea, tabel coduri (candidate + coloană „Confirmat”).
- [ ] Commit; `gh repo create --private --source . --push` după `gh auth login` (făcut de utilizator).
