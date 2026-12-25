import { REEL_GROUPS } from '../zen/reel-exercises.js?v=20261225j';

const catalog = document.querySelector('#reel-library');
const eink = new URLSearchParams(location.search).get('eink') === '1';

function append(parent, tag, text) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  parent.append(node);
  return node;
}

for (const { name, patterns } of REEL_GROUPS) {
  const group = append(catalog, 'details');
  append(group, 'summary', name);
  for (const { id, name, phases, selfPaced } of patterns) {
    const section = append(group, 'section');
    append(section, 'h3', name);
    append(section, 'p', selfPaced ? 'Self-paced' : `${phases.reduce((total, { duration }) => total + duration, 0)} seconds at 1×`);
    const steps = append(section, 'ol');
    for (const { label, hint, duration } of phases) {
      const item = append(steps, 'li');
      append(item, 'strong', selfPaced ? `${label}: ` : `${label} (${duration}s): `);
      item.append(hint);
    }
    const link = append(section, 'a', `Open ${name} in Zen`);
    const target = new URL('../', location.href);
    target.searchParams.set('view', 'exercises');
    target.searchParams.set('pattern', id);
    if (eink) target.searchParams.set('eink', '1');
    link.href = target.href;
  }
}
