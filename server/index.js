import express from 'express';
import cors from 'cors';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = Number(process.env.PORT || 8787);

app.use(cors({ origin: true }));
app.use(express.json({ limit: '30mb' }));

const SIZES = {
  '5x5': {
    label: "5' × 5'",
    widthFt: 5,
    factor: 1,
    variantId: 'gid://shopify/ProductVariant/5001001',
    sku: 'CANOPY-5X5',
    base: { frame: 42000, 'canopy-only': 28000, 'light-up-frame': 57000 },
  },
  '6.5x6.5': {
    label: "6.5' × 6.5'",
    widthFt: 6.5,
    factor: 1.15,
    variantId: 'gid://shopify/ProductVariant/5001002',
    sku: 'CANOPY-65X65',
    base: { frame: 54000, 'canopy-only': 36000, 'light-up-frame': 72000 },
  },
  '8x8': {
    label: "8' × 8'",
    widthFt: 8,
    factor: 1.3,
    variantId: 'gid://shopify/ProductVariant/5001003',
    sku: 'CANOPY-8X8',
    base: { frame: 68000, 'canopy-only': 46000, 'light-up-frame': 89000 },
  },
};

const FRAME_LABELS = {
  frame: 'Canopy + Frame',
  'canopy-only': 'Canopy Only',
  'light-up-frame': 'Light-Up Frame',
};

const SIDE_LABELS = {
  front: 'Front wall',
  left: 'Left wall',
  back: 'Back wall',
  right: 'Right wall',
};

const WALL_PRICES = {
  full: { single: 11000, double: 18000 },
  half: { single: 7500, double: 12000 },
};

const ADDONS = {
  rush: { label: 'Rush production', amount: 7500 },
  'design-service': { label: 'Design service', amount: 2500 },
  'weight-bags': { label: 'Weight bags (set of 4)', amount: 4700 },
  banner: { label: 'Extra valance banner', amount: 9400 },
};

const PANELS = ['canopy', 'front', 'left', 'back', 'right'];
const WALLS = ['front', 'left', 'back', 'right'];
const MODES = new Set(['none', 'full', 'half']);
const SIDES = new Set(['single', 'double']);

function hashString(input) {
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < input.length; i += 1) {
    const code = input.charCodeAt(i);
    h1 ^= code;
    h1 = Math.imul(h1, 0x01000193) >>> 0;
    h2 ^= code + i;
    h2 = Math.imul(h2, 0x85ebca6b) >>> 0;
  }
  return (h1.toString(16).padStart(8, '0') + h2.toString(16).padStart(8, '0')).slice(0, 12);
}

function normalizeConfig(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error('A configuration object is required.');
  }
  if (!SIZES[raw.size]) throw new Error('Unknown tent size.');
  if (!FRAME_LABELS[raw.frame]) throw new Error('Unknown frame option.');
  if (!/^#[0-9a-f]{6}$/i.test(String(raw.canopyColor || ''))) {
    throw new Error('Canopy colour must be a 6-digit hex colour.');
  }
  if (!raw.panels || typeof raw.panels !== 'object') throw new Error('Panels are required.');

  const panels = {};
  for (const id of PANELS) {
    const incoming = raw.panels[id];
    if (!incoming || typeof incoming !== 'object') throw new Error(`Panel "${id}" is missing.`);
    if (id !== 'canopy') {
      if (!MODES.has(incoming.mode)) throw new Error(`Invalid mode for ${id} wall.`);
      if (!SIDES.has(incoming.printSide)) throw new Error(`Invalid print side for ${id} wall.`);
    }
    const design = incoming.design && typeof incoming.design === 'object' ? incoming.design : {};
    if (design.background && !/^#[0-9a-f]{6}$/i.test(String(design.background))) {
      throw new Error(`Invalid background colour for ${id}.`);
    }
    const layers = Array.isArray(design.layers) ? design.layers.slice(0, 80) : [];
    panels[id] = {
      id,
      mode: id === 'canopy' ? 'none' : incoming.mode,
      printSide: id === 'canopy' ? 'single' : incoming.printSide,
      design: {
        background: design.background || raw.canopyColor,
        layers,
      },
    };
  }

  const addons = {};
  for (const id of Object.keys(ADDONS)) {
    addons[id] = Boolean(raw.addons && raw.addons[id]);
  }

  return {
    version: 1,
    size: raw.size,
    frame: raw.frame,
    canopyColor: raw.canopyColor.toLowerCase(),
    panels,
    addons,
    notes: typeof raw.notes === 'string' ? raw.notes.slice(0, 2000) : '',
    quantity: Math.max(1, Math.min(100, Math.round(Number(raw.quantity) || 1))),
  };
}

function calculateQuote(config) {
  const size = SIZES[config.size];
  const lines = [];
  const base = size.base[config.frame];
  lines.push({
    id: 'base',
    label: `${size.label} — ${FRAME_LABELS[config.frame]}`,
    amount: base,
    category: 'base',
  });

  let imageCount = 0;
  for (const side of WALLS) {
    const panel = config.panels[side];
    if (panel.mode === 'none') continue;
    const amount = Math.round((WALL_PRICES[panel.mode][panel.printSide] * size.factor) / 100) * 100;
    lines.push({
      id: `wall-${side}`,
      label: `${SIDE_LABELS[side]} — ${panel.mode} wall, ${panel.printSide}-sided`,
      amount,
      category: 'walls',
    });
    imageCount += panel.design.layers.filter((l) => l && l.type === 'image').length;
  }
  imageCount += config.panels.canopy.design.layers.filter((l) => l && l.type === 'image').length;

  if (imageCount > 0) {
    lines.push({
      id: 'artwork-prep',
      label: `Digital artwork prep (${imageCount} uploaded image${imageCount === 1 ? '' : 's'})`,
      amount: imageCount * 750,
      category: 'customization',
    });
  }

  for (const [id, addon] of Object.entries(ADDONS)) {
    if (config.addons[id]) {
      lines.push({
        id: `addon-${id}`,
        label: addon.label,
        amount: addon.amount,
        category: 'addons',
      });
    }
  }

  // Line amounts above are per unit. Expand them across the ordered quantity
  // so the quote total, PDF and Shopify cart all agree on the order value.
  const quantity = config.quantity;
  const unitLines = lines.map((line) => ({ ...line, amount: line.amount * quantity }));
  const subtotal = unitLines.reduce((sum, line) => sum + line.amount, 0);
  const discountRate = quantity >= 5 ? 0.1 : quantity >= 3 ? 0.05 : 0;
  const discount = Math.round((subtotal * discountRate) / 100) * 100;
  const pricedLines = unitLines.slice();
  if (discount > 0) {
    pricedLines.push({
      id: 'quantity-discount',
      label: `Quantity discount (${Math.round(discountRate * 100)}%)`,
      amount: -discount,
      category: 'discount',
    });
  }
  const total = subtotal - discount;
  const configurationHash = hashString(JSON.stringify(config));
  const quoteId = `Q-${configurationHash.toUpperCase()}`;
  return {
    quoteId,
    currency: 'INR',
    currencySymbol: '₹',
    base: base * quantity,
    unitBase: base,
    unitTotal: Math.round(total / quantity),
    lines: pricedLines,
    subtotal,
    discount,
    total,
    quantity,
    leadTime: config.addons.rush ? '2–3 business days' : '5–7 business days',
    productionDays: config.addons.rush ? 3 : 7,
    variantId: size.variantId,
    sku: size.sku,
    productTitle: 'Custom Canopy Tent',
    configurationHash,
    generatedAt: new Date().toISOString(),
  };
}

function validateDataUrl(dataUrl, expectedPrefix, maxBytes) {
  if (!dataUrl || typeof dataUrl !== 'string') return null;
  if (!dataUrl.startsWith(expectedPrefix)) return null;
  const comma = dataUrl.indexOf(',');
  if (comma < 0) return null;
  const base64 = dataUrl.slice(comma + 1);
  const buffer = Buffer.from(base64, 'base64');
  if (buffer.length > maxBytes) return null;
  return buffer;
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'canopy-studio-api', time: new Date().toISOString() });
});

app.post('/api/pricing/quote', (req, res) => {
  try {
    const config = normalizeConfig(req.body?.config);
    res.json(calculateQuote(config));
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : 'Invalid configuration.' });
  }
});

const carts = new Map();

app.post('/api/shopify/cart', (req, res) => {
  try {
    const config = normalizeConfig(req.body?.config);
    const quote = calculateQuote(config);
    const token = crypto.randomUUID();
    const previewBuffer = validateDataUrl(req.body?.previewDataUrl, 'data:image/', 8 * 1024 * 1024);
    const pdfBuffer = validateDataUrl(req.body?.pdfDataUrl, 'data:application/pdf', 18 * 1024 * 1024);
    const wallSummary =
      WALLS.filter((id) => config.panels[id].mode !== 'none')
        .map((id) => `${SIDE_LABELS[id]}: ${config.panels[id].mode} (${config.panels[id].printSide})`)
        .join(' | ') || 'No walls';
    const addonSummary =
      Object.entries(ADDONS)
        .filter(([id]) => config.addons[id])
        .map(([, addon]) => addon.label)
        .join(', ') || 'None';
    const line = {
      id: `gid://shopify/CartLine/${token.slice(0, 8)}`,
      variantId: quote.variantId,
      title: `${quote.productTitle} — ${SIZES[config.size].label}`,
      quantity: config.quantity,
      price: Math.round(quote.total / config.quantity),
      properties: {
        Size: SIZES[config.size].label,
        Frame: FRAME_LABELS[config.frame],
        'Canopy colour': config.canopyColor,
        Walls: wallSummary,
        'Add-ons': addonSummary,
        'Configuration ID': quote.quoteId,
        'Configuration hash': quote.configurationHash,
        'Production PDF': `/api/shopify/cart/${token}/pdf`,
        Preview: `/api/shopify/cart/${token}/preview`,
        'Configuration JSON': JSON.stringify(config),
      },
    };
    const cart = {
      token,
      cartId: `gid://shopify/Cart/mock-${token.slice(0, 12)}`,
      checkoutUrl: `/mock-checkout?token=${token}`,
      line,
      quote,
      config,
      previewBuffer,
      pdfBuffer,
      createdAt: new Date().toISOString(),
    };
    carts.set(token, cart);
    res.status(201).json({
      token,
      cartId: cart.cartId,
      checkoutUrl: cart.checkoutUrl,
      line,
      quote,
      config,
      previewUrl: previewBuffer ? `/api/shopify/cart/${token}/preview` : null,
      pdfUrl: pdfBuffer ? `/api/shopify/cart/${token}/pdf` : null,
      createdAt: cart.createdAt,
    });
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : 'Could not create cart.' });
  }
});

app.get('/api/shopify/cart/:token', (req, res) => {
  const cart = carts.get(req.params.token);
  if (!cart) return res.status(404).json({ error: 'Cart not found or expired.' });
  res.json({
    token: cart.token,
    cartId: cart.cartId,
    checkoutUrl: cart.checkoutUrl,
    line: cart.line,
    quote: cart.quote,
    config: cart.config,
    previewUrl: cart.previewBuffer ? `/api/shopify/cart/${cart.token}/preview` : null,
    pdfUrl: cart.pdfBuffer ? `/api/shopify/cart/${cart.token}/pdf` : null,
    createdAt: cart.createdAt,
  });
});

app.get('/api/shopify/cart/:token/pdf', (req, res) => {
  const cart = carts.get(req.params.token);
  if (!cart || !cart.pdfBuffer) return res.status(404).json({ error: 'PDF not found.' });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `inline; filename="canopy-production-${cart.token.slice(0, 8)}.pdf"`);
  res.send(cart.pdfBuffer);
});

app.get('/api/shopify/cart/:token/preview', (req, res) => {
  const cart = carts.get(req.params.token);
  if (!cart || !cart.previewBuffer) return res.status(404).json({ error: 'Preview not found.' });
  res.setHeader('Content-Type', 'image/png');
  res.setHeader('Cache-Control', 'public, max-age=3600');
  res.send(cart.previewBuffer);
});

// Expire mock carts after two hours so a long-running demo stays tidy.
setInterval(() => {
  const cutoff = Date.now() - 2 * 60 * 60 * 1000;
  for (const [token, cart] of carts) {
    if (new Date(cart.createdAt).getTime() < cutoff) carts.delete(token);
  }
}, 10 * 60 * 1000).unref();

const serveDist = process.argv.includes('--serve-dist') || process.env.SERVE_DIST === '1';
if (serveDist) {
  const dist = path.resolve(__dirname, '..', 'dist');
  app.use(express.static(dist, { maxAge: '1h', index: false }));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/')) return next();
    res.sendFile(path.join(dist, 'index.html'));
  });
}

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ error: 'Unexpected server error.' });
});

app.listen(PORT, () => {
  console.log(`Canopy Studio API listening on http://localhost:${PORT}`);
  if (serveDist) console.log('Serving production build from /dist');
});
