const fs = require('node:fs');
const path = require('node:path');

const layers = [
  'css/tailwind.css',
  'assets/vendor/swiper.css',
  'custom-styles.css',
  'lab10.css',
  'assets/css/styles.css',
  'css/selfwork.css',
];

const bundle = layers.map((filename) => {
  const content = fs.readFileSync(filename, 'utf8');
  return content.replace(/url\((['"]?)(?!data:|https?:|\/|#)([^()'"]+)\1\)/g,
    (match, quote, target) => {
      const url = target.trim();
      if (/^(?:data:|https?:|\/|#)/.test(url)) return match;
      return `url(${quote}${path.posix.join(path.posix.dirname(filename), url)}${quote})`;
    });
});
fs.writeFileSync('site.css', bundle.join('\n'));
