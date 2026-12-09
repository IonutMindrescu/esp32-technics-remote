# Apple Home and the iPhone remote

Home Assistant can show the Technics stack in Apple Home as a TV accessory.
The iPhone then controls it natively:

- the Home app tile turns it on and off and picks the input (CD, Tuner, Tape, Phono);
- the Remote in Control Center works with it, and the iPhone volume buttons
  change the amplifier volume while the Remote is open.

It is built from three pieces, all made in the Home Assistant UI.

## 1. Template media player

Settings > Devices & services > Helpers > Create helper > Template > Media player.

| Field | Value |
|---|---|
| Name | `Technics` (entity id renamed to `media_player.technics`) |
| Device class | TV |
| Device | the ESPHome `technics-remote` device |
| State, Source | empty: both are optimistic and follow the actions |
| Source list | `{{ ['CD', 'Tuner', 'Tape', 'Phono'] }}` |

Actions:

```yaml
turn_on:  # and turn_off: the same, Power is a toggle
  - action: button.press
    target: {entity_id: button.technics_remote_power}
volume_up:
  - action: button.press
    target: {entity_id: button.technics_remote_volume_up}
volume_down:
  - action: button.press
    target: {entity_id: button.technics_remote_volume_down}
volume_mute:
  - action: button.press
    target: {entity_id: button.technics_remote_mute}
select_source:
  - action: button.press
    target: {entity_id: "button.technics_remote_input_{{ source | lower }}"}
media_play:            # likewise media_pause, media_stop,
  - action: script.technics_transport   # media_next_track, media_previous_track
    data: {command: play}
```

The system sends no state back, so the media player only knows what it was
told. If the stack is switched on or off with its own buttons, the power state
in Apple Home is wrong until the next toggle.

## 2. Script `script.technics_transport`

Sends play, pause, stop, next, previous, forward or back to the unit that
matches the current source. With no source chosen yet it assumes CD.

```yaml
alias: Technics transport
mode: queued
max: 10
fields:
  command:
    required: true
    selector:
      select:
        options: [play, pause, stop, next, previous, forward, back]
variables:
  source: "{{ state_attr('media_player.technics', 'source') or 'CD' }}"
  keys:
    CD: {play: cd_play, pause: cd_pause, stop: cd_stop, next: cd_next,
         previous: cd_previous, forward: cd_search_forward, back: cd_search_back}
    Tape: {play: deck_play, pause: deck_pause, stop: deck_stop,
           next: deck_fast_forward, previous: deck_rewind,
           forward: deck_fast_forward, back: deck_rewind}
    Tuner: {play: tuner_band, next: tuner_preset_up, previous: tuner_preset_down,
            forward: tuner_preset_up, back: tuner_preset_down}
  key: "{{ keys.get(source, {}).get(command, '') }}"
sequence:
  - if:
      - condition: template
        value_template: "{{ key != '' }}"
    then:
      - action: button.press
        target: {entity_id: "button.technics_remote_{{ key }}"}
```

## 3. Automation for the Remote keys

HomeKit fires `homekit_tv_remote_key_pressed` for each key of the Control
Center Remote. The automation "Technics: iPhone remote keys" maps them:

| Remote key | Action |
|---|---|
| Swipe up / down | Volume up / down |
| Swipe left / right | Previous / next (CD track, tuner preset, tape rewind / fast forward) |
| Tap (select) | Play (CD, tape) or FM/AM band (tuner) |
| Play/Pause | Pause |
| Back | Stop |
| Info (i) | Muting |

## 4. HomeKit accessory

TV accessories must run in HomeKit accessory mode, one per media player:

1. Settings > Devices & services > Add integration > HomeKit Bridge, include
   one harmless domain to create the entry.
2. Open the new entry's options: mode `accessory`, domain `media_player`,
   entity `media_player.technics`.
3. In Apple Home: Add accessory, then scan the QR code from the
   "HomeKit Pairing" notification in Home Assistant.
4. In Control Center, add the Remote control if it is not there, and pick
   "Technics Remote" at the top of the Remote.
