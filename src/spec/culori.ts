// Tree-shakeable culori: register only the colour modes the app reads or converts.
import {
  clampChroma,
  converter,
  formatHex,
  parse,
  useMode,
  modeHsl,
  modeHwb,
  modeLab,
  modeLch,
  modeOklab,
  modeOklch,
  modeRgb,
} from 'culori/fn';

[modeRgb, modeHsl, modeHwb, modeLab, modeLch, modeOklab, modeOklch].forEach((m) => useMode(m));

export { clampChroma, converter, formatHex, parse };
