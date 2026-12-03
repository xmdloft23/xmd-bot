// lib/htmlsend.js - HTML views through AIRich (no "Forwarded" label, no download prompt)
'use strict';

const { AIRich, richSupported } = require('./airich');

const TYPENAME = 'MBNixelhdreamwhHtml';
const TRUSTED = ['nixel.dev'];

const supportsRich = () => richSupported();

async function sendHtml(core, jid, html, options = {}) {
    const item = { __typename: TYPENAME, payload: html, trusted_sources: TRUSTED };
    return new AIRich(core)
        .addSection(AIRich.newLayout('Single', item))
        .send(jid, options);
}

async function sendHtmlPayload(core, payload, options = {}) {
    const data = payload?.content?.botForwardedMessage?.message?.richResponseMessage?.unifiedResponse?.data;
    if (!data) throw new Error('sendHtmlPayload: invalid payload');
    const json = JSON.parse(Buffer.from(data, 'base64').toString('utf8'));
    const html = json?.sections?.[0]?.view_model?.primitive?.payload;
    if (!html) throw new Error('sendHtmlPayload: html not found in payload');
    return sendHtml(core, payload.jid, html, options);
}

module.exports = { sendHtml, sendHtmlPayload, supportsRich };
