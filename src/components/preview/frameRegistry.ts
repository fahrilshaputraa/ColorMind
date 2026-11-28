/** The preview iframe that PNG export captures (the first one when several are shown). */
let primary: HTMLIFrameElement | null = null;
export const setPrimaryFrame = (el: HTMLIFrameElement | null) => { primary = el; };
export const getPrimaryFrame = () => primary;
