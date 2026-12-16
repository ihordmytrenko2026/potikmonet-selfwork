const fs = require('node:fs');
const id = process.env.PUBLIC_GA_ID || '';
if (id && !/^G-[A-Z0-9]{6,15}$/.test(id)) {
  throw new Error('PUBLIC_GA_ID must be a valid GA4 measurement ID');
}
fs.writeFileSync('js/analytics-config.js', `window.potikMeasurementId = ${JSON.stringify(id)};\n`);
