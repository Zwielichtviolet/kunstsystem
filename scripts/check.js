const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const jsFiles = ['data.js', 'storage.js', 'share.js', 'comments-config.js', 'script.js'];
for (const file of jsFiles) {
  execFileSync(process.execPath, ['--check', path.join(root, file)], { stdio: 'inherit' });
}

const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const ids = [...html.matchAll(/\bid=["']([^"']+)["']/g)].map(m => m[1]);
if (new Set(ids).size !== ids.length) throw new Error('Duplicate HTML id found');

for (const match of html.matchAll(/(?:src|href)=["']([^"']+\.(?:js|css))["']/g)) {
  const asset = match[1];
  if (/^(https?:)?\/\//.test(asset)) continue;
  if (!fs.existsSync(path.join(root, asset))) throw new Error(`Missing asset: ${asset}`);
}

const data = fs.readFileSync(path.join(root, 'data.js'), 'utf8');
for (const match of data.matchAll(/"src":"([^"]+)"/g)) {
  const image = path.join(root, 'img', match[1]);
  if (!fs.existsSync(image)) throw new Error(`Missing artwork image: img/${match[1]}`);
}

const sandbox = {};
vm.createContext(sandbox);
vm.runInContext(data, sandbox, { filename: 'data.js' });
const branches = sandbox.ART_PRACTICE_BRANCHES || [];
if (branches.length !== 6) throw new Error(`Expected 6 art-practice branches, found ${branches.length}`);
const branchSlugs = new Set(branches.map(item => item.slug));
if (branchSlugs.size !== branches.length) throw new Error('Duplicate art-practice branch slug found');
for (const branch of branches) {
  for (const related of branch.related || []) {
    if (!branchSlugs.has(related)) throw new Error(`Unknown related branch "${related}" in ${branch.slug}`);
  }
  for (const styleSlug of branch.relatedStyles || []) {
    if (!sandbox.DATA.some(item => item.slug === styleSlug && sandbox.STYLE_CATEGORIES[item.slug] === 'styles')) {
      throw new Error(`Unknown related style "${styleSlug}" in ${branch.slug}`);
    }
  }
}
if (sandbox.DATA.filter(item => sandbox.STYLE_CATEGORIES[item.slug] === 'styles').length !== 18) {
  throw new Error('Expected 18 style records in the main catalogue');
}

const app = fs.readFileSync(path.join(root, 'script.js'), 'utf8');
for (const marker of ['ks_last_page', 'saveLastPage', 'renderPracticeMap', 'renderPracticeBranch', 'openLastPage']) {
  if (!app.includes(marker)) throw new Error(`Missing navigation feature: ${marker}`);
}
const lightCount = (html.match(/class="light"/g) || []).length;
if (lightCount !== 50) throw new Error(`Expected 50 background lights, found ${lightCount}`);

console.log('Kunstsystem checks passed.');
