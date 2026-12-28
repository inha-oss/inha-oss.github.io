import { days, describe, gridPeriods, type Choice } from './model';
import { node } from './dom';

interface Entry { label: string; section: Choice; ordinal: number; credits: number }
const width = 1080;
const margin = 38, step = 49, top = 160;
const colors = ['#174ec6','#006c60','#6c43b5','#945309'];
const font = 'system-ui, sans-serif';

// Export the selected combination, not a screenshot of the surrounding form or the pinned alternative.
export function renderImage(summary: string, entries: Entry[]) {
  const canvas = node('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const lines: {label:string; text:string; strong:boolean; color:string}[] = [];
  for (const {ordinal,label,section,credits} of entries) {
    const color = colors[ordinal % colors.length];
    for (const strong of [true,false]) {
      ctx.font = `${strong ? 700 : 400} 24px ${font}`;
      const text = strong ? `${label} · ${credits}학점` : section.sessions.map(describe).join(' / ');
      let line = '', badge = strong ? String(ordinal+1) : '';
      for (const ch of text) {
        if (ctx.measureText(line+ch).width > width-2*margin-65) {
          lines.push({label:badge,text:line,strong,color});
          line = badge = '';
        }
        line += ch;
      }
      lines.push({label:badge,text:line,strong,color});
      if (lines.length > 240) return null;
    }
  }
  canvas.width = width;
  const last = gridPeriods(entries);
  const bottom = top + (last + 1) * step;
  canvas.height = bottom + 90 + lines.length*38;
  ctx.fillStyle = '#fff';
  ctx.fillRect(0,0,width,canvas.height);
  ctx.fillStyle = '#11223f';
  ctx.font = `bold 38px ${font}`;
  ctx.fillText('내 시간표',margin,65);
  ctx.fillStyle = '#174ec6';
  ctx.font = `bold 24px ${font}`;
  ctx.fillText('INHA OSS',width-margin-132,62);
  ctx.fillStyle = '#415270';
  ctx.fillText(summary,margin,115,width-2*margin);
  const column = (width-2*margin)/7;
  ctx.textAlign = 'center';
  ctx.strokeStyle = '#ccd6e9';
  for (let row=0; row<=last; row++) {
    for (let col=0; col<=6; col++) {
      const x = margin + col*column, y = top + row*step;
      if (!row || !col) {
        ctx.fillStyle = '#edf3ff';
        ctx.fillRect(x,y,column,step);
        ctx.fillStyle = '#344467';
        ctx.fillText(row ? String(row) : days[col-1] ?? '교시',x+column/2,y+33);
      }
      ctx.strokeRect(x,y,column,step);
    }
  }
  for (const {ordinal,section} of entries) {
    for (const slot of section.sessions) {
      if (slot.kind !== 'fixed') continue;
      for (let row=slot.start; row<=Math.min(slot.end,last); row++) {
        const x = margin + slot.day*column, y = top + row*step;
        ctx.fillStyle = colors[ordinal%colors.length];
        ctx.fillRect(x+1,y+1,column-2,step-2);
        ctx.fillStyle = '#fff';
        ctx.fillText(String(ordinal+1),x+column/2,y+33);
      }
    }
  }
  ctx.textAlign = 'left';
  let y = bottom + 54;
  for (const {label,text,strong,color} of lines) {
    ctx.font = `${strong ? 700 : 400} 24px ${font}`;
    ctx.fillStyle = strong ? color : '#415270';
    if (label) ctx.fillText(label,margin,y);
    ctx.fillText(text,margin+65,y);
    y += 38;
  }
  return canvas;
}
