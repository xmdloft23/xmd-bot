'use strict';

// Use the AIRich implementation shipped with the installed LOFT BAILEY package.
// Keeping this adapter preserves the existing CommonJS imports used by LOFT XMD commands.
const baileys = require('@whiskeysockets/baileys');

const {
    AIRich,
    Toolkit,
    Button,
    ButtonV2,
    Carousel,
    richSupported
} = baileys;

if (!AIRich || !Toolkit || typeof richSupported !== 'function') {
    throw new Error('The installed LOFT BAILEY build does not expose the AIRich toolkit.');
}

module.exports = {
    AIRich,
    Toolkit,
    Button,
    ButtonV2,
    Carousel,
    richSupported
};
