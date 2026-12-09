#pragma once
// Mirror of tools/panasonic_code.py: IRDB Panasonic (device, subdevice, function)
// -> ESPHome transmit_panasonic command (address is always 0x4004).
#include <cstdint>

static inline uint8_t panasonic_rev8(uint8_t v) {
  v = (v & 0xF0) >> 4 | (v & 0x0F) << 4;
  v = (v & 0xCC) >> 2 | (v & 0x33) << 2;
  v = (v & 0xAA) >> 1 | (v & 0x55) << 1;
  return v;
}

static inline uint32_t panasonic_command(uint8_t device, uint8_t subdevice, uint8_t function) {
  uint8_t d = panasonic_rev8(device), s = panasonic_rev8(subdevice), f = panasonic_rev8(function);
  return (uint32_t) d << 24 | (uint32_t) s << 16 | (uint32_t) f << 8 | (uint8_t) (d ^ s ^ f);
}
