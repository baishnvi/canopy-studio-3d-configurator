import { jsPDF } from 'jspdf';
import type { PanelId, PricingQuote, TentConfig } from '../types';
import { getSize, PANEL_DEFS, PRINT_SIDES, PRODUCT_TITLE, WALL_MODES } from '../config/product';
import { formatCurrency } from './format';
import { hashString } from './id';
import { renderPanelTexture, renderTentMockup } from './canvas';

export interface PdfResult {
  blob: Blob;
  dataUrl: string;
  filename: string;
  summaryId: string;
}

const INK: [number, number, number] = [23, 33, 43];
const MUTED: [number, number, number] = [105, 117, 128];
const YELLOW: [number, number, number] = [245, 184, 61];
const LINE: [number, number, number] = [225, 230, 235];
const PAPER: [number, number, number] = [250, 250, 248];

function modeLabel(mode: string): string {
  return WALL_MODES.find((m) => m.id === mode)?.label ?? mode;
}

function sideLabel(side: string): string {
  return PRINT_SIDES.find((s) => s.id === side)?.label ?? side;
}

export async function generateConfigurationPdf(
  config: TentConfig,
  textures: Partial<Record<PanelId, string>>,
  quote: PricingQuote | null,
): Promise<PdfResult> {
  const summaryId = quote?.quoteId ?? `CFG-${hashString(JSON.stringify(config)).toUpperCase()}`;
  const size = getSize(config.size);
  const doc = new jsPDF({ unit: 'mm', format: 'a4', compress: true });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 14;
  const contentW = pageW - margin * 2;

  doc.setProperties({
    title: `${PRODUCT_TITLE} — Production Summary ${summaryId}`,
    subject: 'Custom canopy tent configuration and production summary',
    author: 'Canopy Studio',
    creator: 'Canopy Studio Configurator',
    keywords: `canopy, tent, custom print, shopify, ${summaryId}, ${config.size}`,
  });

  const hero = await renderTentMockup(config, textures);
  const panelIds: PanelId[] = ['canopy', 'front', 'left', 'back', 'right'];
  const panelPreviews: { id: PanelId; label: string; dataUrl: string; mode: string; side: string; layers: number }[] = [];
  for (const id of panelIds) {
    if (id !== 'canopy' && config.panels[id].mode === 'none') continue;
    const dataUrl = await renderPanelTexture(config, id, {
      backgroundOverride: id === 'canopy' ? config.canopyColor : undefined,
    });
    panelPreviews.push({
      id,
      label: PANEL_DEFS[id].label,
      dataUrl,
      mode: id === 'canopy' ? 'Printed canopy' : modeLabel(config.panels[id].mode),
      side: id === 'canopy' ? 'Wrap print' : sideLabel(config.panels[id].printSide),
      layers: config.panels[id].design.layers.length,
    });
  }

  const footer = () => {
    doc.setDrawColor(...LINE);
    doc.setLineWidth(0.25);
    doc.line(margin, pageH - 15, pageW - margin, pageH - 15);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(...MUTED);
    doc.text(`Canopy Studio · ${summaryId}`, margin, pageH - 10);
    doc.text(`Page ${doc.getNumberOfPages()}`, pageW - margin, pageH - 10, { align: 'right' });
  };

  const sectionTitle = (label: string, y: number) => {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(...INK);
    doc.text(label.toUpperCase(), margin, y);
    doc.setDrawColor(...YELLOW);
    doc.setLineWidth(0.8);
    doc.line(margin, y + 1.8, margin + 18, y + 1.8);
    return y + 7;
  };

  // ── Page 1: cover + summary ─────────────────────────────────────────────
  doc.setFillColor(...INK);
  doc.rect(0, 0, pageW, 25, 'F');
  doc.setFillColor(...YELLOW);
  doc.rect(0, 25, pageW, 2, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.setTextColor(255, 255, 255);
  doc.text('CANOPY STUDIO', margin, 12);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(220, 225, 230);
  doc.text('CUSTOM CANOPY TENT · PRODUCTION SUMMARY', margin, 18);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(...YELLOW);
  doc.text(summaryId, pageW - margin, 12, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(220, 225, 230);
  doc.text(new Date().toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }), pageW - margin, 18, {
    align: 'right',
  });

  let y = 34;
  doc.setFillColor(...PAPER);
  doc.roundedRect(margin, y, contentW, 100, 2, 2, 'F');
  if (hero) {
    doc.addImage(hero, 'PNG', margin + 2, y + 2, contentW - 4, 96);
  }
  y += 106;

  y = sectionTitle('Configuration', y);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  const summaryRows: [string, string][] = [
    ['Product', PRODUCT_TITLE],
    ['Size', `${size.label} (${config.size})`],
    ['Frame', config.frame === 'frame' ? 'Canopy + Frame' : config.frame === 'canopy-only' ? 'Canopy Only' : 'Light-Up Frame'],
    ['Canopy colour', config.canopyColor.toUpperCase()],
    ['Quantity', String(config.quantity)],
    ['Production', quote?.leadTime ?? '5–7 business days'],
  ];
  let colY = y;
  for (let i = 0; i < summaryRows.length; i += 1) {
    const [key, value] = summaryRows[i];
    const col = i % 2;
    const row = Math.floor(i / 2);
    const x = margin + col * (contentW / 2);
    const yy = colY + row * 8;
    doc.setTextColor(...MUTED);
    doc.setFontSize(7.5);
    doc.text(key.toUpperCase(), x, yy);
    doc.setTextColor(...INK);
    doc.setFontSize(9.5);
    doc.setFont('helvetica', 'bold');
    doc.text(value, x, yy + 4.2);
    doc.setFont('helvetica', 'normal');
  }
  colY += Math.ceil(summaryRows.length / 2) * 8;
  y = colY + 4;

  const wallRows = (['front', 'left', 'back', 'right'] as const)
    .filter((id) => config.panels[id].mode !== 'none')
    .map((id) => {
      const p = config.panels[id];
      return `${PANEL_DEFS[id].shortLabel}: ${modeLabel(p.mode)} · ${sideLabel(p.printSide)} · ${p.design.layers.length} layer(s)`;
    });
  if (wallRows.length) {
    doc.setFontSize(8);
    doc.setTextColor(...MUTED);
    doc.text(wallRows.join('   |   '), margin, y, { maxWidth: contentW });
    y += 6;
  }

  y = sectionTitle('Pricing', y + 1);
  doc.setFontSize(8.5);
  const priceLines = quote?.lines ?? [];
  for (const line of priceLines) {
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...INK);
    doc.text(line.label, margin, y);
    doc.text(formatCurrency(line.amount), pageW - margin, y, { align: 'right' });
    doc.setDrawColor(...LINE);
    doc.setLineWidth(0.2);
    doc.line(margin, y + 1.6, pageW - margin, y + 1.6);
    y += 6;
    if (y > pageH - 45) {
      footer();
      doc.addPage();
      y = 22;
    }
  }
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(...INK);
  doc.text('TOTAL', margin, y + 2);
  doc.text(formatCurrency(quote?.total ?? 0), pageW - margin, y + 2, { align: 'right' });
  doc.setDrawColor(...INK);
  doc.setLineWidth(0.5);
  doc.line(margin, y + 4, pageW - margin, y + 4);
  y += 10;

  if (config.notes.trim()) {
    y = sectionTitle('Design notes', y + 1);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(...MUTED);
    const notes = doc.splitTextToSize(config.notes.trim(), contentW);
    doc.text(notes, margin, y);
  }

  footer();

  // ── Page 2: artwork previews ─────────────────────────────────────────────
  doc.addPage();
  y = 18;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(...INK);
  doc.text('Artwork previews', margin, y);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(...MUTED);
  doc.text('Each printed panel is shown with its production dimensions and print specification.', margin, y + 5);
  y += 14;

  const cardW = (contentW - 6) / 2;
  let cardX = margin;
  for (let i = 0; i < panelPreviews.length; i += 1) {
    const panel = panelPreviews[i];
    if (i > 0 && i % 2 === 0) {
      y += 58;
      cardX = margin;
    }
    if (y + 58 > pageH - 20) {
      footer();
      doc.addPage();
      y = 18;
      cardX = margin;
    }
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(...LINE);
    doc.setLineWidth(0.3);
    doc.roundedRect(cardX, y, cardW, 52, 1.5, 1.5, 'FD');
    const imageH = 34;
    const imageW = cardW - 4;
    doc.addImage(panel.dataUrl, 'PNG', cardX + 2, y + 2, imageW, imageH);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(...INK);
    doc.text(panel.label, cardX + 3, y + 41);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(...MUTED);
    doc.text(`${panel.mode} · ${panel.side} · ${panel.layers} layer(s)`, cardX + 3, y + 45.5);
    doc.text(
      `Print area ${PANEL_DEFS[panel.id].textureWidth} × ${PANEL_DEFS[panel.id].textureHeight} px`,
      cardX + 3,
      y + 49,
    );
    cardX += cardW + 6;
  }
  footer();

  // ── Page 3: production + Shopify handoff ────────────────────────────────
  doc.addPage();
  y = 18;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(...INK);
  doc.text('Production & Shopify handoff', margin, y);
  y += 8;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(...MUTED);
  const handoff = [
    'This PDF is generated from the same structured configuration that is sent to the pricing service and the Shopify cart adapter.',
    'Attach it to the Shopify order using the Order API or store it as an order metafield (custom.configuration_pdf) and reference it from the line item properties.',
    'The line item properties include the configuration hash, variant ID, selected options and a link to the stored summary. Production can open this document to reproduce the exact build.',
  ];
  for (const paragraph of handoff) {
    const lines = doc.splitTextToSize(paragraph, contentW);
    doc.text(lines, margin, y);
    y += lines.length * 4 + 2;
  }

  y += 2;
  y = sectionTitle('Panel specification', y);
  doc.setFontSize(8);
  for (const panel of panelPreviews) {
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...INK);
    doc.text(panel.label, margin, y);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...MUTED);
    doc.text(`${panel.mode} · ${panel.side} · ${panel.layers} layer(s)`, margin + 60, y);
    y += 5;
  }

  y += 2;
  y = sectionTitle('Structured configuration', y);
  doc.setFont('courier', 'normal');
  doc.setFontSize(6.5);
  doc.setTextColor(...MUTED);
  const json = JSON.stringify(config, null, 1);
  const jsonLines = doc.splitTextToSize(json, contentW);
  const maxLines = Math.floor((pageH - y - 22) / 3);
  doc.text(jsonLines.slice(0, maxLines), margin, y);
  footer();

  const blob = doc.output('blob');
  const dataUrl = doc.output('datauristring');
  return {
    blob,
    dataUrl,
    filename: `canopy-production-${config.size}-${summaryId}.pdf`,
    summaryId,
  };
}
