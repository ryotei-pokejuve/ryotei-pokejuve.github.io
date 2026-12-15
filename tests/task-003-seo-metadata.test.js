const assert = require('node:assert/strict');
const fs = require('node:fs');

const html = fs.readFileSync('index.html', 'utf8');
const title = 'りょていのサイト｜ポケカ開封・引退品のYouTube動画';
const description = 'ポケモンカードの開封や引退品を中心に発信する、りょていのYouTube活動サイト。投稿動画、Shorts、ライブ配信、カード相場検索をまとめています。';
const canonicalUrl = 'https://ryotei.blog/';

assert.match(html, new RegExp(`<title>${title}</title>`), 'the existing title remains unchanged');
assert.match(
  html,
  new RegExp(`<meta name="description" content="${description}">`),
  'the existing description remains unchanged',
);
assert.match(html, new RegExp(`<link rel="canonical" href="${canonicalUrl}">`));
assert.match(html, new RegExp(`<meta property="og:title" content="${title}">`));
assert.match(html, new RegExp(`<meta property="og:description" content="${description}">`));
assert.match(html, /<meta property="og:type" content="website">/);
assert.match(html, new RegExp(`<meta property="og:url" content="${canonicalUrl}">`));
assert.match(html, /<h1[^>]+id="navi-title">りょていナビ<\/h1>/, 'NAVI is the public homepage');
assert.doesNotMatch(html, /<meta[^>]+name="robots"[^>]+noindex/i);
assert.match(fs.readFileSync('navi/index.html', 'utf8'), /http-equiv="refresh" content="0; url=\.\.\/"/);
assert.match(fs.readFileSync('classic.html', 'utf8'), /href="https:\/\/ryotei\.blog\/classic\.html"/);
assert.match(fs.readFileSync('navi/pages/about.html', 'utf8'), /href="\.\.\/\.\.\/classic\.html"/);

const guide = 'pikachu-151-guide.html';
const guideHtml = fs.readFileSync(guide, 'utf8');
const blogHtml = fs.readFileSync('blog.html', 'utf8');
const sitemap = fs.readFileSync('sitemap.xml', 'utf8');
const robots = fs.readFileSync('robots.txt', 'utf8');

for (const page of ['search.html', 'overseas.html', guide]) {
  assert.ok(html.includes('href="' + page + '"'), page + ' is linked in the static homepage');
  assert.ok(sitemap.includes('<loc>' + canonicalUrl + page + '</loc>'), page + ' is in the sitemap');
}
assert.ok(blogHtml.includes('href="' + guide + '"'));
assert.ok(guideHtml.includes('<link rel="canonical" href="' + canonicalUrl + guide + '">'));
assert.match(guideHtml, /<h1>日本語版と海外版の違い<\/h1>/);
assert.ok(robots.includes('Sitemap: ' + canonicalUrl + 'sitemap.xml'));
assert.doesNotMatch(sitemap, /\.github\.io|card\.html\?|admin\.html/);

const newGuides = ['card-buyback-guide.html', 'destined-rivals-guide.html', 'aura-seeker-lucario-guide.html'];
for (const page of newGuides) {
  const contents = fs.readFileSync(page, 'utf8');
  assert.ok(blogHtml.includes('href="' + page + '"'), page + ' is linked from the guide index');
  assert.ok(sitemap.includes('<loc>' + canonicalUrl + page + '</loc>'), page + ' is in the sitemap');
  assert.ok(contents.includes('<link rel="canonical" href="' + canonicalUrl + page + '">'));
  assert.match(contents, /<article class="window guide">/);
}
assert.ok(html.includes('href="blog.html#featured-guide"'));

for (const page of ['search.html', 'price.html']) {
  const contents = fs.readFileSync(page, 'utf8');
  assert.doesNotMatch(contents, /adsbygoogle|googlesyndication|doubleclick|google-adsense-account/i);
  assert.match(contents, /connect-src 'self' https:\/\/idnhamxtwxfcxflenxko\.supabase\.co/);
}
assert.match(html, /name="google-adsense-account"/);

const packDirectory = fs.readFileSync('pack.html', 'utf8');
const m7Pack = fs.readFileSync('pack-m7.html', 'utf8');
assert.match(packDirectory, /href="pack-m7\.html"/);
assert.match(m7Pack, /rel="canonical" href="https:\/\/ryotei\.blog\/pack-m7\.html"/);
assert.match(m7Pack, /<time datetime="2026-11-27"/);
assert.match(sitemap, /<loc>https:\/\/ryotei\.blog\/pack-m7\.html<\/loc>/);
assert.doesNotMatch(packDirectory + m7Pack, /adsbygoogle|googlesyndication/);

console.log('TASK-003 SEO metadata contract test: PASS');
