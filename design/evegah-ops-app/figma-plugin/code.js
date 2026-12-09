// Evegah Ops Importer — main thread (runs inside Figma).
// The UI (ui.html) measures each screen in a browser and sends a layer tree here; this file creates the Figma nodes.
figma.showUI(__html__, { width: 380, height: 600, themeColors: true });

const FONT = {};          // weight -> FontName
let FAMILY = null;
const screenIds = {};     // "Module#id" -> frame id ; "Module#" -> first frame of module
const links = [];         // [nodeId, targetKey]
const sections = {};      // section name -> { node, count, top }
let IMAGES = {};          // key -> base64 PNG
const imgHash = {};       // key -> Figma image hash
function hashFor(key) {
  if (!IMAGES[key]) return null;
  if (!imgHash[key]) imgHash[key] = figma.createImage(figma.base64Decode(IMAGES[key])).hash;
  return imgHash[key];
}
let created = 0;

function paint(c) {
  return { type: 'SOLID', color: { r: c.r, g: c.g, b: c.b }, opacity: c.a == null ? 1 : c.a };
}

async function loadFonts() {
  if (FAMILY) return FAMILY;
  const all = await figma.listAvailableFontsAsync();
  const has = f => all.some(a => a.fontName.family === f);
  FAMILY = has('Plus Jakarta Sans') ? 'Plus Jakarta Sans' : 'Inter';
  const styles = all.filter(a => a.fontName.family === FAMILY).map(a => a.fontName.style);
  const want = { 400: ['Regular'], 500: ['Medium'], 600: ['SemiBold', 'Semi Bold'], 700: ['Bold'], 800: ['ExtraBold', 'Extra Bold'] };
  for (const w of Object.keys(want)) {
    const style = want[w].find(s => styles.indexOf(s) >= 0) || 'Regular';
    FONT[w] = { family: FAMILY, style };
    await figma.loadFontAsync(FONT[w]);
  }
  return FAMILY;
}
function fontFor(weight) {
  const ws = [400, 500, 600, 700, 800];
  let best = 400;
  for (const w of ws) if (Math.abs(w - weight) < Math.abs(best - weight)) best = w;
  return FONT[best];
}

function shadowEffect(s) {
  return { type: 'DROP_SHADOW', color: { r: s.color.r, g: s.color.g, b: s.color.b, a: s.color.a }, offset: { x: s.x, y: s.y },
    radius: s.blur, spread: s.spread || 0, visible: true, blendMode: 'NORMAL' };
}

async function build(n, parent) {
  let node = null;
  if (n.t === 'frame') {
    node = figma.createFrame();
    node.name = n.name || 'Frame';
    node.resize(Math.max(1, n.w), Math.max(1, n.h));
    node.fills = (n.fill ? [paint(n.fill)] : []).concat(n.grad ? [{ type: 'GRADIENT_LINEAR', gradientTransform: [[0, 1, 0], [-1, 0, 1]],
      gradientStops: n.grad.map((g, i) => ({ position: i / (n.grad.length - 1), color: { r: g.r, g: g.g, b: g.b, a: g.a == null ? 1 : g.a } })) }] : []);
    if (n.stroke) {
      node.strokes = [paint(n.stroke.color)];
      node.strokeAlign = 'INSIDE';
      const w = n.stroke.w;
      if (w[0] === w[1] && w[1] === w[2] && w[2] === w[3]) node.strokeWeight = w[0];
      else { node.strokeTopWeight = w[0]; node.strokeRightWeight = w[1]; node.strokeBottomWeight = w[2]; node.strokeLeftWeight = w[3]; }
      if (n.stroke.dashed) node.dashPattern = [6, 4];
    }
    if (n.radius) { node.topLeftRadius = n.radius[0]; node.topRightRadius = n.radius[1]; node.bottomRightRadius = n.radius[2]; node.bottomLeftRadius = n.radius[3]; }
    node.clipsContent = !!n.clip;
    if (n.scroll) { try { node.overflowDirection = 'VERTICAL'; } catch (e) {} }
    if (n.opacity != null && n.opacity < 1) node.opacity = n.opacity;
    if (n.shadow) node.effects = [shadowEffect(n.shadow)];
    parent.appendChild(node);
    node.x = n.x; node.y = n.y;
    for (const ch of n.children || []) await build(ch, node);
  } else if (n.t === 'text') {
    node = figma.createText();
    node.fontName = fontFor(n.weight);
    node.characters = n.chars;
    node.fontSize = n.size;
    if (n.lh) node.lineHeight = { unit: 'PIXELS', value: n.lh };
    if (n.ls) node.letterSpacing = { unit: 'PIXELS', value: n.ls };
    node.fills = [paint(n.color)];
    node.textAlignHorizontal = n.align === 'center' ? 'CENTER' : (n.align === 'right' || n.align === 'end') ? 'RIGHT' : 'LEFT';
    if (n.multi) { node.textAutoResize = 'HEIGHT'; node.resize(Math.max(1, n.w), node.height); }
    else node.textAutoResize = 'WIDTH_AND_HEIGHT';
    node.name = n.chars.slice(0, 40);
    parent.appendChild(node);
    node.x = n.x; node.y = n.y;
  } else if (n.t === 'svg') {
    try {
      node = figma.createNodeFromSvg(n.svg);
      node.name = n.name || 'Icon';
      if (n.w > 0 && n.h > 0) node.resize(n.w, n.h);
      parent.appendChild(node);
      node.x = n.x; node.y = n.y;
    } catch (e) { return null; }
  } else if (n.t === 'img') {
    node = figma.createRectangle();
    node.name = n.name || 'Image';
    node.resize(Math.max(1, n.w), Math.max(1, n.h));
    const h = hashFor(n.key);
    node.fills = h ? [{ type: 'IMAGE', imageHash: h, scaleMode: 'FIT' }] : [];
    parent.appendChild(node);
    node.x = n.x; node.y = n.y;
  }
  if (node) { created++; if (n.link) links.push([node.id, n.link]); }
  return node;
}

function sectionFor(name, cols) {
  if (sections[name]) return sections[name];
  const page = figma.currentPage;
  let top = 0;
  for (const c of page.children) top = Math.max(top, c.y + c.height + 240);
  const s = figma.createSection();
  s.name = name;
  s.x = 0; s.y = top;
  sections[name] = { node: s, count: 0, cols: cols || 8 };
  return sections[name];
}

async function addScreen(msg) {
  const sec = sectionFor(msg.section, msg.wide ? 2 : 8);
  const i = sec.count++;
  const W = msg.tree.w, H = msg.tree.h;
  const gapX = msg.wide ? 160 : 80, gapY = 160;
  const col = i % sec.cols, row = Math.floor(i / sec.cols);
  const root = await build(msg.tree, sec.node);
  root.name = msg.title;
  root.x = 80 + col * (W + gapX);
  root.y = 120 + row * (H + gapY);
  let maxX = 0, maxY = 0;
  for (const c of sec.node.children) { maxX = Math.max(maxX, c.x + c.width); maxY = Math.max(maxY, c.y + c.height); }
  sec.node.resizeWithoutConstraints(maxX + 80, maxY + 80);
  screenIds[msg.key] = root.id;
  if (msg.first) screenIds[msg.key.split('#')[0] + '#'] = root.id;
  return root.id;
}

async function finishLinks() {
  let ok = 0, missing = 0;
  for (const pair of links) {
    const node = await figma.getNodeByIdAsync(pair[0]);
    const dest = screenIds[pair[1]] || screenIds[pair[1].split('#')[0] + '#'];
    if (!node || !dest || dest === findRootId(node)) { missing++; continue; }
    const reaction = { trigger: { type: 'ON_CLICK' }, actions: [{ type: 'NODE', destinationId: dest, navigation: 'NAVIGATE',
      transition: { type: 'DISSOLVE', easing: { type: 'EASE_OUT' }, duration: 0.2 }, preserveScrollPosition: false }] };
    try { await node.setReactionsAsync([reaction]); ok++; } catch (e) { missing++; }
  }
  const starts = (figma.currentPage.flowStartingPoints || []).slice();
  for (const [key, name] of [['Auth#a01', 'Evegah Ops · from splash'], ['Home#h01', 'Evegah Ops · Home']]) {
    if (screenIds[key]) starts.push({ nodeId: screenIds[key], name });
  }
  try { figma.currentPage.flowStartingPoints = starts; } catch (e) {}
  return { ok, missing };
}
function findRootId(node) {
  let n = node;
  while (n.parent && n.parent.type !== 'SECTION' && n.parent.type !== 'PAGE') n = n.parent;
  return n.id;
}

// ---- Re-theme the existing Figma library (variables + text styles) to the live Evegah brand
const LIVE = { 'color/primary/default': '#1E1548', 'color/primary/secondary': '#2E2272', 'color/primary/light': '#EEECF8', 'color/bg/app': '#F8FAFC',
  'color/bg/surface': '#FFFFFF', 'color/text/primary': '#0F172A', 'color/text/secondary': '#475569', 'color/text/muted': '#64748B', 'color/text/on-primary': '#FFFFFF',
  'color/border/default': '#E2E8F0', 'color/status/success': '#16A34A', 'color/status/success-bg': '#DCFCE7', 'color/status/warning': '#D97706',
  'color/status/warning-text': '#92400E', 'color/status/warning-bg': '#FEF3C7', 'color/status/error': '#DC2626', 'color/status/error-text': '#B91C1C',
  'color/status/error-bg': '#FEE2E2', 'color/status/info': '#0284C7', 'color/status/info-text': '#0369A1', 'color/status/info-bg': '#E0F2FE' };
function hex(h) { return { r: parseInt(h.slice(1, 3), 16) / 255, g: parseInt(h.slice(3, 5), 16) / 255, b: parseInt(h.slice(5, 7), 16) / 255, a: 1 }; }
async function retheme() {
  await loadFonts();
  let vars = 0, styles = 0;
  const all = await figma.variables.getLocalVariablesAsync('COLOR');
  for (const v of all) {
    if (!LIVE[v.name]) continue;
    const col = await figma.variables.getVariableCollectionByIdAsync(v.variableCollectionId);
    for (const m of col.modes) v.setValueForMode(m.modeId, hex(LIVE[v.name]));
    vars++;
  }
  const ts = await figma.getLocalTextStylesAsync();
  const weightOf = { 'Regular': 400, 'Medium': 500, 'Semi Bold': 600, 'SemiBold': 600, 'Bold': 700, 'Extra Bold': 800, 'ExtraBold': 800 };
  for (const s of ts) {
    if (s.name.indexOf('Evegah/') !== 0) continue;
    let w = weightOf[s.fontName.style] || 400;
    if (/Display|H1|Numeric/.test(s.name)) w = 800;
    s.fontName = FONT[w];
    styles++;
  }
  return { vars, styles, family: FAMILY };
}

figma.ui.onmessage = async (msg) => {
  try {
    if (msg.type === 'init') {
      const fam = await loadFonts();
      IMAGES = msg.images || {};
      figma.ui.postMessage({ type: 'ready', family: fam, page: figma.currentPage.name });
    } else if (msg.type === 'screen') {
      const id = await addScreen(msg);
      figma.ui.postMessage({ type: 'built', key: msg.key, id, created });
    } else if (msg.type === 'finish') {
      const r = await finishLinks();
      figma.ui.postMessage({ type: 'done', links: r, created });
      figma.notify('Evegah Ops: ' + Object.keys(screenIds).length + ' screens imported');
    } else if (msg.type === 'retheme') {
      const r = await retheme();
      figma.ui.postMessage({ type: 'rethemed', ...r });
    } else if (msg.type === 'close') {
      figma.closePlugin();
    }
  } catch (e) {
    figma.ui.postMessage({ type: 'error', message: String(e && e.message || e), key: msg.key || null });
  }
};
