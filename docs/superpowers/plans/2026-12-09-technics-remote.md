# Technics SC-CA1060 IR remote — implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** ESPHome firmware for an ESP32-C3 SuperMini + KY-005 that sends Panasonic/Kaseikyo codes to the Technics system, with candidate buttons and a research mode (manual send + scan), testable from a browser and then from HA.

**Architecture:** A single ESPHome YAML. The IRDB → ESPHome command encoding lives in a small C++ header (`include/panasonic_code.h`) used from lambdas, mirrored by a tested Python script (`tools/panasonic_code.py`) that also generates the README code table.

**Tech Stack:** ESPHome (recent version, ESP32-C3), `remote_transmitter`, `web_server`, Python 3 + pytest.

**Spec:** `docs/superpowers/specs/2026-12-09-technics-remote-design.md`

## Global Constraints
- Board `esp32-c3-devkitm-1`, KY-005 on GPIO4.
- Panasonic: `address: 0x4004`; `command = rev(D)<<24 | rev(S)<<16 | rev(F)<<8 | (rev(D)^rev(S)^rev(F))`.
- Secrets only in `secrets.yaml` (git-ignored); `secrets.example.yaml` in the repo.
- All repo content in English.

## Review Focus
- Scan started with Function = 255, or reaching 255 → must stop by itself, no wrap-around to 0.
- Scan running while "Research Send code" is pressed → both send, no deadlock.
- Number values outside 0–255 → clamped by the entity's min/max.
- Reboot during a scan → switch comes back OFF (`restore_mode: ALWAYS_OFF`).
- Wrong bit order in the encoding → caught by the TV Power `0x0100BCBD` test.

---

### Task 1: Panasonic encoding (Python + C++)

**Files:**
- Create: `tools/panasonic_code.py`, `tests/test_panasonic_code.py`, `include/panasonic_code.h`

**Interfaces:**
- Produces: `panasonic_command(device:int, subdevice:int, function:int) -> int` (Python); `uint32_t panasonic_command(uint8_t d, uint8_t s, uint8_t f)` (C++, inline).

- [ ] Test: `panasonic_command(128,0,61) == 0x0100BCBD`; `panasonic_command(160,194,191) == 0x0543FDBB`; values >255 → `ValueError`.
- [ ] Run `python3 -m pytest tests -q` → FAIL; implement; run → PASS.
- [ ] `python3 tools/panasonic_code.py` prints the Markdown table of candidates.
- [ ] Commit.

### Task 2: ESPHome YAML

**Files:** Create `technics-remote.yaml`, `secrets.example.yaml`, `.gitignore`

- [ ] Entities: numbers `Research Device` (default 160), `Research Subdevice` (194), `Research Function` (0), `Research Scan interval` (1–10 s, default 2); button `Research Send code`; switch `Research Scan`; text sensor `Last code sent`; candidate buttons from the spec.
- [ ] Scan: a `while` loop script; sends the current Function, publishes the text, waits the interval, increments; at 255 it sends and turns the switch off.
- [ ] Verify: `esphome config technics-remote.yaml` → no errors; `esphome compile technics-remote.yaml` → SUCCESS.
- [ ] Commit.

### Task 3: Documentation

**Files:** Create `README.md`, `homeassistant/dashboard-card.yaml`

- [ ] README: purpose, parts, wiring, installation (USB first, then OTA), how to do the research, code table (candidates + "Confirmed" column).
- [ ] Commit and push.
