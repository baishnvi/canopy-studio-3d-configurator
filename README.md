# Canopy Studio — 3D Tent Configurator

A complete, production-shaped React + TypeScript configurator for custom printed canopy tents.
Customers choose a size and frame, design each printed panel in a synchronized 2D editor, see the
result on the actual 3D tent model, get a server-validated price, and hand a structured
configuration + production PDF to Shopify.

Built for the MVP Visuals brief: **independent custom product sections, text + image editing,
colours and positioning, 2D↔3D sync, API-driven pricing, Shopify hand-off, PDF production
summary, and iframe embedding.**

---

## Quick start

```bash
npm install
npm run dev
```

| URL | What it is |
| --- | --- |
| `http://localhost:5173/` | Full studio |
| `http://localhost:5173/embed-demo` | Host page demonstrating the iframe + postMessage integration |
| `http://localhost:5173/embed` | Embeddable studio (the iframe target) |
| `http://localhost:5173/mock-checkout?token=…` | Mock Shopify checkout reached from “Go to checkout” |

`npm run dev` runs two processes with `concurrently`:

- **web** — Vite dev server on `:5173` (proxies `/api` to the API)
- **api** — Express mock pricing/Shopify API on `:8787`

Production:

```bash
npm run build      # type-check + Vite production build
npm start          # Express serves dist/ and the API on :8787
```

Then open `http://localhost:8787/`.

Requirements: Node 20+ (tested on Node 22), any WebGL-capable browser.

---

## What is implemented

### Configuration

- **3 sizes** driven by the supplied GLB models: 5'×5', 6.5'×6.5', 8'×8'.
- **3 frame variants**: Canopy + Frame, Canopy Only, Light-Up Frame — each with distinct pricing.
- **Per-panel independence**: canopy, front, left, back, right.
  - Walls can be **None / Full / Half**.
  - Walls can be **Single-sided / Double-sided** printed.
  - Each panel has its own background colour, text layers and uploaded images.
- **Canopy**: solid fabric colour on the model + transparent artwork projected onto the four roof
  slopes, so the design repeats around the tent like a real printed top.
- **Add-ons**: rush production, design service, weight bags, extra valance banner.
- **Quantity**, design notes, undo/redo, save/import JSON, reset.
- **Responsive** layout with a 3-column desktop studio and mobile Build / Design / Price tabs.

### 2D editor (Fabric.js)

- Drag, scale, rotate, reorder, delete and edit text and images.
- Uploaded images are downscaled client-side before being stored, then embedded as data URLs so the
  configuration stays portable.
- Text and image controls: font, size, weight, alignment, letter spacing, colour, stroke, opacity.
- Canopy safe-area guides are shown in the editor but never printed.
- Half walls automatically reflow to a wider `1200×375` canvas while images keep their intended
  physical size and text scales with the canvas height.

### 3D preview (Three.js / React Three Fiber)

- Loads the correct GLB per size and **normalizes its width to the nominal size in feet**
  (`targetWidth = widthFt × 0.3048 / modelBoundingBoxWidth`), so 5×5, 6.5×6.5 and 8×8 all look
  proportionally correct in metres.
- The supplied GLBs contain the canopy fabric and frame but **no side walls**, so the app builds
  custom wall planes that hang from the fabric eave to the ground, and half-height planes for half
  walls. Double-sided walls get a second plane and a lighter inner face.
- Canopy artwork is rendered as transparent decals on all four roof slopes.
- The baked 2K fabric maps are replaced with a tiny procedural weave texture and the selected canopy
  colour; this cuts GPU memory and keeps the scene smooth on integrated graphics.
- Camera presets: Orbit, Front, Back, Left, Right, Top, plus reset and fullscreen.
- Loading, WebGL-failure and model-failure states are handled.

### Pricing + Shopify (mock API, real shape)

- The UI never hard-codes prices. Every change triggers a debounced `POST /api/pricing/quote`.
- The server normalizes/validates the configuration, recomputes the quote, and returns line items,
  quantity discount, lead time, variant ID and SKU.
- `POST /api/shopify/cart` recomputes the price again, stores the preview + PDF server-side, and
  returns a Shopify-shaped cart with line-item properties containing the full structured config.
- The client sends only the configuration — never trusted prices.

### Production PDF

- Generated client-side with jsPDF and sent to the cart API as a data URL.
- Contains: hero product illustration, size/frame/quantity, every panel’s print mode and side,
  full-resolution panel artwork previews, colour and layer details, price breakdown, notes,
  configuration hash and the structured JSON.
- The same PDF is downloadable directly and is attached to the mock cart
  (`/api/shopify/cart/:token/pdf`).

### Iframe embedding

- `/embed` runs the studio inside an iframe with no browser chrome.
- Optional `?parent_origin=https://shop.example` restricts postMessage to the host origin.
- Two-way bridge: the host receives state/quote/cart events and can command the iframe.

---

## Architecture

```
src/
├─ components/
│  ├─ cart/          Cart confirmation modal
│  ├─ designer/      Fabric canvas, panel tabs, inspector, mini mockup
│  ├─ layout/        Header
│  ├─ options/       Size / frame / walls / add-ons / quantity / notes
│  ├─ summary/       Live quote, actions, import/export, PDF
│  ├─ three/         GLB scene, camera rig, walls, canopy decals
│  └─ ui/            Modal, Toaster, ErrorBoundary
├─ config/product.ts Sizes, frames, panel definitions, colours, defaults
├─ hooks/            Quote sync, texture sync, embed bridge
├─ lib/
│  ├─ canvas.ts      Pure Canvas2D panel renderer + 2.5D mockup renderer
│  ├─ pdf.ts         Production PDF generator
│  ├─ configIo.ts    JSON import/export/download
│  ├─ imageUpload.ts Downscale + validate uploads
│  ├─ layers.ts      Layer factory / text metrics helpers
│  └─ id.ts          Stable hashing
├─ pages/            Studio, EmbedDemo, MockCheckout
├─ services/         pricingApi, shopifyApi
├─ state/            Zustand configurator store + toast store
├─ types.ts          Shared typed data model
└─ styles.css        Design system + responsive layout
server/
└─ index.js          Express mock pricing/Shopify API + production static server
public/
└─ models/           Tent_5_5.glb, Tent_6_5_6_5.glb, Tent_8_8.glb
```

### Data flow

```
User interaction (options / 2D editor)
        │
        ▼
Zustand store (config, history, persistence)
        │
        ├──▶ useQuoteSync  ──▶ POST /api/pricing/quote ──▶ quote (server-validated)
        │
        ├──▶ useTextureSync ──▶ Canvas2D renderer ──▶ data-URL textures
        │                                             │
        │                                             ├──▶ Three.js walls / canopy decals
        │                                             ├──▶ mini mockup
        │                                             └──▶ PDF panel previews
        │
        └──▶ Add to cart ──▶ PDF + preview + config ──▶ POST /api/shopify/cart
                                                        └─▶ Shopify-shaped cart + checkout
```

### The key 2D/3D sync decision

Fabric.js is **only** the interactive editor. It is not the source of truth for rendering.

When the design changes, the store’s layers are replayed through a **pure Canvas2D renderer**
(`src/lib/canvas.ts`) at print resolution (`1200×750`, half walls `1200×375`). That produces a
PNG data URL which is used simultaneously by:

- the 3D wall textures,
- the canopy roof decals,
- the mini product mockup,
- the production PDF.

This gives pixel-identical artwork across every surface, avoids reading pixels back out of WebGL,
and means the 3D scene and PDF do not depend on Fabric being mounted. Fabric is just one possible
input surface.

---

## Data model

The config is deliberately plain JSON so it can be stored, versioned, hashed and attached to an order.

```jsonc
{
  "version": 1,
  "size": "8x8",
  "frame": "frame",
  "canopyColor": "#f5b83d",
  "panels": {
    "canopy": {
      "id": "canopy",
      "mode": "none",
      "printSide": "single",
      "design": {
        "background": "#f5b83d",
        "layers": [
          { "type": "text", "text": "YOUR BRAND", "x": 0.5, "y": 0.5, "fontSize": 96, "fill": "#17212b" }
        ]
      }
    },
    "front": {
      "id": "front",
      "mode": "full",
      "printSide": "double",
      "design": {
        "background": "#f5b83d",
        "layers": [{ "type": "image", "src": "data:image/png;base64,…", "x": 0.5, "y": 0.5 }]
      }
    },
    "left":  { "id": "left",  "mode": "half", "printSide": "single", "design": { "background": "#f5b83d", "layers": [] } },
    "back":  { "id": "back",  "mode": "none", "printSide": "single", "design": { "background": "#f5b83d", "layers": [] } },
    "right": { "id": "right", "mode": "none", "printSide": "single", "design": { "background": "#f5b83d", "layers": [] } }
  },
  "addons": { "rush": false, "design-service": false, "weight-bags": false, "banner": false },
  "notes": "",
  "quantity": 1
}
```

Layer positions are normalized `0..1` centres, so a design survives a change of wall mode and
canvas resolution. Text sizes are stored in design-canvas pixels and scaled by the renderer.

`normalizeConfig()` in the store and the server validate unknown input (e.g. imported JSON) and
fall back to safe defaults.

---

## Pricing logic

Prices live only in the API (`server/index.js`), not in the React components.

| Component | Rule |
| --- | --- |
| Base | Size + frame matrix (e.g. 8×8 Canopy + Frame ₹68,000) |
| Wall | `full single 11000 / full double 18000 / half single 7500 / half double 12000` × size factor (5×5 = 1, 6.5 = 1.15, 8×8 = 1.3), rounded to ₹100 |
| Artwork prep | ₹750 per uploaded image across enabled panels + canopy |
| Add-ons | Fixed amounts from the add-on table |
| Quantity | 3–4 units: 5%; 5+ units: 10% off the order |
| Lead time | Rush = 2–3 days, otherwise 5–7 days |

Line amounts are expanded by quantity and the quote returns `subtotal`, `discount`, `total`,
`unitTotal`, `quantity`, `quoteId`, `configurationHash`, `variantId` and `sku`.

The server re-validates size/frame/panel modes/colours and recomputes the quote for every cart
request, so a tampered client cannot change the price.

### Real Shopify integration

The mock is intentionally shaped like the real flow:

1. `POST /api/shopify/cart` currently returns a mock cart + `/mock-checkout` URL.
2. Replace that handler with a call to the Shopify Storefront/Cart API (`cartCreate`), passing:
   - the size/frame `variantId`,
   - `quantity`,
   - `attributes` / line-item `properties` with the structured config and configuration hash,
   - the production PDF and preview URLs (upload them to Shopify Files or your DAM first).
3. Return the real `checkoutUrl`; the existing `CartModal` / `MockCheckout` already consume that
   shape. Payment happens on Shopify’s checkout, not in this UI.
4. For order attachment, subscribe to `orders/paid` and fetch the PDF URL stored on the line-item
   properties, or attach it to the order metafield.

The `shopifyApi.ts` service isolates the boundary, so only its `createShopifyCart` /
`getShopifyCart` functions change.

---

## API reference

All endpoints are served by `server/index.js`.

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/health` | Health probe used by the header badge |
| `POST` | `/api/pricing/quote` | Body `{ config }` → server-validated `PricingQuote` |
| `POST` | `/api/shopify/cart` | Body `{ config, previewDataUrl?, pdfDataUrl? }` → `ShopifyCart` |
| `GET` | `/api/shopify/cart/:token` | Retrieve a stored mock cart |
| `GET` | `/api/shopify/cart/:token/pdf` | Download the attached production PDF |
| `GET` | `/api/shopify/cart/:token/preview` | Download the stored preview image |

Carts and documents are held in memory (demo only). The PDF/preview data URLs are size- and
MIME-validated before storage.

Set `VITE_API_BASE=https://your-api.example.com` at build time when the API is on another origin;
otherwise the client uses same-origin `/api` (and Vite proxies it in dev).

---

## Iframe embed contract

Embed the studio with an optional origin allow-list:

```html
<iframe
  src="https://your-studio.example.com/embed?parent_origin=https%3A%2F%2Fshop.example.com"
  title="Design your canopy"
  style="width:100%; min-height:900px; border:0"
  allow="clipboard-write"
></iframe>
```

The iframe posts messages to the parent (all include `source: "canopy-studio"`):

| Event | Payload |
| --- | --- |
| `tent:ready` | `{ config, quote, quoteStatus }` |
| `tent:config-changed` | `{ config, quote, quoteStatus }` (debounced) |
| `tent:quote` | `{ quote, config }` when pricing becomes ready |
| `tent:cart-created` | `{ cart }` after Add to cart |
| `tent:resize` | `{ height }` so the host can size the iframe |
| `tent:state` | `{ config, quote, quoteStatus }` in response to a request |

The host can send commands to the iframe:

```js
iframe.contentWindow.postMessage({ type: 'tent:set-size', size: '8x8' }, studioOrigin);
iframe.contentWindow.postMessage({ type: 'tent:set-view', view: '3d' }, studioOrigin);
iframe.contentWindow.postMessage({ type: 'tent:set-config', config }, studioOrigin);
iframe.contentWindow.postMessage({ type: 'tent:request-state' }, studioOrigin);
```

The demo host at `/embed-demo` implements this bridge and shows a live event log.

---

## Performance decisions

- **Single 2D renderer** — no duplicated drawing logic between the 2D editor, 3D textures and PDF.
- **Debounced/aborted quote requests** — rapid edits cancel in-flight pricing calls.
- **Downscaled uploads** — large images are resized before being stored in the config.
- **Stripped 2K fabric maps** — the GLB’s baked 2K fabric textures are replaced before first render,
  reducing GPU memory dramatically while keeping the frame’s metal maps.
- **Lazy 3D** — the WebGL preview is code-split and only imported when the 3D tab is opened.
- **Vendor chunks** — React, Three, Fabric and jsPDF are split into separate long-lived chunks.
- **Normalized dimensions** — one scaling formula makes every GLB physically correct without
  per-model hard-coded transforms.
- **Local persistence** — the current configuration is persisted in `localStorage` and restored on
  reload (with a reset action).

---

## Manual test checklist

- [x] Change size → GLB swaps, dimensions update, price updates.
- [x] Change frame → price updates (server matrix).
- [x] Enable full/half walls on any side, single/double → 3D walls, quote lines update.
- [x] Edit canopy text → 3D roof decals and mini mockup update together.
- [x] Upload an image → appears in 2D, 3D wall and PDF; artwork-prep line added.
- [x] Change background colour → wall texture and 3D wall update.
- [x] Quantity 3 / 5+ → discount line and order total update.
- [x] Production PDF downloads and is attached to the mock cart.
- [x] Add to cart → modal with preview + properties; mock checkout loads; order confirmation.
- [x] Export/import JSON, undo/redo, reset.
- [x] `/embed-demo` → iframe connects, events stream, host can change size/view.
- [x] `npm run build` and `npm start` serve the SPA and API from one server.

---

## Known limitations / next steps

- The API and Shopify cart are **mocks**; no real payment is taken. Swap the adapter for Shopify’s
  Cart API as described above.
- Carts and documents are in memory and reset when the server restarts; use a database and object
  storage (S3/Shopify Files) for production.
- Fonts are system fonts (Arial, Georgia, Impact, etc.). Production print normally requires uploaded
  brand fonts and CMYK conversion/preflight.
- The GLB models are the supplied canopy/frame models; side walls are generated geometry. A future
  version could use production wall meshes with exact seam positions.
- Print artwork is rendered at 1200 px wide for preview and PDF. A production pipeline would render
  at the printer’s required DPI and run a preflight step.
- The 2.5D mockup is an illustration for the PDF/cart; the authoritative preview is the 3D scene.

---

## Credits

- React 19, TypeScript, Vite
- Three.js, React Three Fiber, Drei
- Fabric.js v6
- Zustand
- jsPDF
- Express
- lucide-react

  ## Live Demo
  <img width="1368" height="635" alt="WhatsApp Image 2026-12-06 at 11 03 56 AM" src="https://github.com/user-attachments/assets/3646843f-036e-4434-92cc-650aeecda458" />

<img width="1368" height="659" alt="WhatsApp Image 2026-12-06 at 11 03 55 AM" src="https://github.com/user-attachments/assets/c20528e7-b2ff-4368-a7a3-3bdb47cfaec9" />


