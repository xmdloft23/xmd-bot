const fs = require('fs');
const path = require('path');
const chalk = require('chalk');

const nCyan = chalk.hex('#00FFFF');
const nMagenta = chalk.hex('#FF00FF');
const nGreen = chalk.hex('#39FF14');
const nPink = chalk.hex('#FF6EC7');
const nBlue = chalk.hex('#00BFFF');
const nPurple = chalk.hex('#BF40FF');
const nOrange = chalk.hex('#FF6600');
const nRed = chalk.hex('#FF3131');
const nYellow = chalk.hex('#FFFF33');
const nWhite = chalk.hex('#F0F0F0');

const dim = chalk.dim;
const divider = () => nPurple('  ═══════════════════════════════════');
const miniDiv = () => nPurple('  ┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄');

const logsDir = path.join(__dirname, 'logs');
if (!fs.existsSync(logsDir)) {
    fs.mkdirSync(logsDir);
}

function timestamp() {
    return new Date().toLocaleTimeString('en-US', { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

function typeLabel(mtype) {
    if (!mtype) return 'Message';
    if (mtype.includes('image')) return 'Image';
    if (mtype.includes('video')) return 'Video';
    if (mtype.includes('audio')) return 'Audio';
    if (mtype.includes('sticker')) return 'Sticker';
    if (mtype.includes('document')) return 'Document';
    if (mtype.includes('contact')) return 'Contact';
    if (mtype.includes('location')) return 'Location';
    if (mtype.includes('reaction')) return 'Reaction';
    if (mtype.includes('poll')) return 'Poll';
    if (mtype.includes('extendedText')) return 'Text';
    if (mtype.includes('conversation')) return 'Text';
    return 'Message';
}

function truncate(str, len) {
    if (!str) return '';
    return str.length > len ? str.substring(0, len) + '...' : str;
}

class BwmLogger {
    static setClientInstance(clientInstance) {
        this.client = clientInstance;
    }

    static _spinner = null;
    static _lastSpinnerMsg = 'Loading...';
    static _autoResume = true;

    static _clearSpinner() {
        if (this._spinner) {
            clearInterval(this._spinner);
            this._spinner = null;
            process.stdout.write('\r\x1b[K');
        }
    }

    static _resumeSpinner(msg) {
        if (this._autoResume) {
            this.startSpinner(msg || this._lastSpinnerMsg);
        }
    }

    static startSpinner(message) {
        this._clearSpinner();
        this._lastSpinnerMsg = message || 'Loading...';
        const barLen = 20;
        let i = 0;
        const dots = ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧', '⠇', '⠏'];
        // Panels (Pterodactyl etc.) are not TTYs: animated spinners flood the console and waste CPU.
        if (!process.stdout.isTTY) {
            console.log(' ▸ ' + this._lastSpinnerMsg);
            this._spinner = setInterval(() => {}, 3600000);
            if (this._spinner.unref) this._spinner.unref();
            return;
        }
        this._spinner = setInterval(() => {
            const pos = i % (barLen * 2);
            const fill = pos < barLen ? pos : barLen * 2 - pos;
            const bar = nGreen('█'.repeat(fill)) + nPurple('░'.repeat(barLen - fill));
            const dot = nCyan.bold(dots[i % dots.length]);
            process.stdout.write(`\r ${dot} ${nYellow(message)}  [${bar}]`);
            i++;
        }, 80);
    }

    static stopSpinner(doneMessage) {
        this._clearSpinner();
        if (doneMessage) {
            console.log('');
            console.log(nGreen.bold(`  ✔ `) + nGreen(doneMessage));
            // Only resume spinner if still in setup phase
            if (this._autoResume) {
                this._resumeSpinner();
            }
        }
    }

    static async logMessage(m) {
        try {
            if (!this.client) return;

            const isGroup = m.isGroup;
            const isBroadcast = m.isBroadcast || false;
            const isFromMe = m.fromMe || false;

            if (isBroadcast) return;
            if (!isFromMe) return;

            const messageType = m.mtype || 'Unknown';
            const text = m.text || '';
            const remoteJid = m.remoteJid || '';

            const type = typeLabel(messageType);

            let target = '';
            if (isGroup && remoteJid) {
                try {
                    const meta = await this.client.groupMetadata(remoteJid).catch(() => null);
                    target = meta?.subject || 'Group';
                } catch (e) {
                    target = 'Group';
                }
            } else if (remoteJid) {
                target = remoteJid.split('@')[0];
            }

            const preview = truncate(text, 40);

            this._clearSpinner();
            console.log('');
            console.log(divider());
            console.log(nGreen.bold(`  ✔ Sent`) + nWhite(' → ') + nPink.bold(truncate(target, 20)));
            if (preview) {
                console.log(nBlue(`  ❯ `) + nWhite(preview));
            }
            console.log(nPurple(`  ❯ `) + dim(type));
            console.log(divider());
            this._resumeSpinner();

            const today = new Date().toISOString().split('T')[0];
            const logFile = path.join(logsDir, `messages_${today}.log`);
            const loc = isGroup ? `GROUP:${target}` : `DM:${target}`;
            const logEntry = `[${new Date().toISOString()}] SENT ${loc} | ${messageType} | ${text}\n`;
            fs.appendFileSync(logFile, logEntry);

        } catch (error) {}
    }

    static error(message, error) {
        this._clearSpinner();
        console.log('');
        console.log(nRed.bold(`  ✖ `) + nRed(message));
        this._resumeSpinner();

        const today = new Date().toISOString().split('T')[0];
        const logFile = path.join(logsDir, `errors_${today}.log`);
        const logEntry = `[${new Date().toISOString()}] [ERROR] ${message}\n${error ? (error.stack || error.message || '') : ''}\n`;
        fs.appendFileSync(logFile, logEntry);
    }

    static success(message) {
        this._clearSpinner();
        console.log(nGreen.bold(`  ✔ `) + nGreen(message));
        this._resumeSpinner();

        const today = new Date().toISOString().split('T')[0];
        const logFile = path.join(logsDir, `success_${today}.log`);
        const logEntry = `[${new Date().toISOString()}] [SUCCESS] ${message}\n`;
        fs.appendFileSync(logFile, logEntry);
    }

    static warning(message) {
        this._clearSpinner();
        console.log(nYellow.bold(`  ⚠ `) + nYellow(message));
        this._resumeSpinner();

        const today = new Date().toISOString().split('T')[0];
        const logFile = path.join(logsDir, `warnings_${today}.log`);
        const logEntry = `[${new Date().toISOString()}] [WARNING] ${message}\n`;
        fs.appendFileSync(logFile, logEntry);
    }

    static info(message) {
        this._clearSpinner();
        console.log(nCyan.bold(`  ◆ `) + nBlue(message));
        this._resumeSpinner();

        const today = new Date().toISOString().split('T')[0];
        const logFile = path.join(logsDir, `info_${today}.log`);
        const logEntry = `[${new Date().toISOString()}] [INFO] ${message}\n`;
        fs.appendFileSync(logFile, logEntry);
    }

    static connection(status, detail) {
        const colors = {
            connecting: nYellow,
            open: nGreen,
            close: nOrange,
            error: nRed
        };
        const symbols = {
            connecting: '◌',
            open: '◉',
            close: '◎',
            error: '✖'
        };
        const c = colors[status] || nBlue;
        const s = symbols[status] || '◆';
        this._clearSpinner();
        console.log(c.bold(`  ${s} `) + c(detail));
        this._resumeSpinner();
    }

    static db(message) {
        this._clearSpinner();
        console.log(nPurple(`  ◇ `) + nPurple(message));
        this._resumeSpinner();
    }

    static plugin(message) {
        this._clearSpinner();
        console.log(nMagenta(`  ▸ `) + nMagenta(message));
        this._resumeSpinner();
    }

    static incoming(text, sender, isCmd) {
        this._clearSpinner();
        console.log('');
        console.log(miniDiv());
        if (isCmd) {
            console.log(nCyan.bold(`  ⚡ `) + nCyan(truncate(text, 30)) + nWhite(' ← ') + nPink(truncate(sender, 15)));
        } else {
            console.log(nBlue.bold(`  📨 `) + nWhite(truncate(text, 30)) + nWhite(' ← ') + nPink(truncate(sender, 15)));
        }
        console.log(miniDiv());
        this._resumeSpinner();
    }

    static cmdDone(cmd) {
        this._clearSpinner();
        console.log(nGreen(`  ✔ `) + dim(cmd + ' done'));
        this._resumeSpinner();
    }

    static _typingQueue = Promise.resolve();

    static typing(message, delay = 40) {
        const job = this._typingQueue.then(() => {
            return new Promise((resolve) => {
                this._clearSpinner();
                let i = 0;
                const prefix = nGreen.bold('  ▸ ');
                process.stdout.write(prefix);
                const interval = setInterval(() => {
                    if (i < message.length) {
                        process.stdout.write(nCyan(message[i]));
                        i++;
                    } else {
                        process.stdout.write('\n');
                        clearInterval(interval);
                        resolve();
                    }
                }, delay);
            });
        });
        this._typingQueue = job.catch(() => {});
        return job;
    }
}

module.exports = BwmLogger;
