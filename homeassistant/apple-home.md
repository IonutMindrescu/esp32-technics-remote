# Apple Home and the iPhone remote

Home Assistant can show the Technics stack in Apple Home as a TV accessory.
The iPhone then controls it natively:

- the Home app tile turns it on and off and picks the input (CD, Tuner, Tape, Phono);
- the Remote in Control Center works with it, and the iPhone volume buttons
  change the amplifier volume while the Remote is open.

It is built from a few pieces, all made in the Home Assistant UI.

## 0. Helpers

The stack sends nothing back, so Home Assistant keeps its own idea of the
power state and the input in two helpers:

- `input_boolean.technics_power`: on/off as Home Assistant believes it is.
- `input_select.technics_source`: options `CD`, `Tuner`, `Tape`, `Phono`.

If the stack was switched with its own buttons and Apple Home shows the wrong
power state, flip `input_boolean.technics_power` in Home Assistant: that
changes the belief only and sends nothing to the stack.

## 1. Template media player

Settings > Devices & services > Helpers > Create helper > Template > Media player.

| Field | Value |
|---|---|
| Name | `Technics` (entity id renamed to `media_player.technics`) |
| Device class | TV |
| Device | the ESPHome `technics-remote` device |
| State | `{{ 'on' if is_state('input_boolean.technics_power', 'on') else 'off' }}` |
| Source | `{{ states('input_select.technics_source') }}` |
| Source list | `{{ ['CD', 'Tuner', 'Tape', 'Phono'] }}` |

Actions:

```yaml
# Power is a single toggle on the stack. iOS sends "turn on" together with
# every Remote key, so Power is only pressed when the believed state changes.
turn_on:
  - if:
      - condition: state
        entity_id: input_boolean.technics_power
        state: "off"
    then:
      - action: button.press
        target: {entity_id: button.technics_remote_power}
      - action: input_boolean.turn_on
        target: {entity_id: input_boolean.technics_power}
turn_off:
  - if:
      - condition: state
        entity_id: input_boolean.technics_power
        state: "on"
    then:
      - action: button.press
        target: {entity_id: button.technics_remote_power}
      - action: input_boolean.turn_off
        target: {entity_id: input_boolean.technics_power}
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
  - action: input_select.select_option
    target: {entity_id: input_select.technics_source}
    data: {option: "{{ source }}"}
media_play:            # likewise media_pause, media_stop,
  - action: script.technics_transport   # media_next_track, media_previous_track
    data: {command: play}
```

## 2. Script `script.technics_transport`

Sends play, pause, stop, next, previous, forward or back to the unit that
matches `input_select.technics_source`.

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
  source: "{{ states('input_select.technics_source') }}"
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
