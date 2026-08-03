import React, { useState, useEffect } from 'react';
import Scanner from './Scanner';
import OCRUpload from './OCRUpload';

function csvEscape(value) {
  if (value === null || value === undefined) return '';
  const s = String(value);
  // escape double quotes by doubling them
  if (s.includes(',') || s.includes('"') || s.includes('\n') || s.includes('\r')) {
    return '"' + s.replace(/"/g, '""') + '"';
  }
  return s;
}

function extractLikelyIdentifiers(text) {
  if (!text) return {};
  const lines = text.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  let serial = null;
  let other = [];
  const snRegex = /(?:S\/?N|SN|Serial(?:\s+No(?:\.|)|\s+Number)?|Serial#)[:\s-]*([A-Z0-9\-]{4,})/i;
  for (const line of lines) {
    const m = line.match(snRegex);
    if (m && m[1]) { serial = m[1]; break; }
  }
  // fallback: any long alphanumeric token
  if (!serial) {
    for (const line of lines) {
      const tok = line.replace(/[^A-Z0-9\-]/gi, ' ').split(/\s+/).find(t => t && t.length >= 6);
      if (tok) { serial = tok; break; }
    }
  }
  // collect remaining lines as other hints
  for (const line of lines) {
    if (!serial || !line.includes(serial)) other.push(line);
  }
  return { serial, text, hints: other };
}

export default function App() {
  const [barcode, setBarcode] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState('');
  const [items, setItems] = useState([]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem('equipment_items');
      if (raw) setItems(JSON.parse(raw));
    } catch (e) { }
  }, []);

  useEffect(() => {
    try { localStorage.setItem('equipment_items', JSON.stringify(items)); } catch (e) {}
  }, [items]);

  function addItem() {
    if (!barcode && !description) {
      setStatus('Enter a barcode or description before adding');
      return;
    }
    const item = {
      id: Date.now().toString(36),
      timestamp: new Date().toISOString(),
      barcode: barcode || '',
      description: description || '',
      metadata: {}
    };
    setItems(prev => [item, ...prev]);
    setBarcode('');
    setDescription('');
    setStatus('Item added');
    setTimeout(()=>setStatus(''), 1500);
  }

  function removeItem(id) {
    setItems(prev => prev.filter(it => it.id !== id));
  }

  function clearAll() {
    if (!confirm('Clear all scanned items from the local list? This cannot be undone.')) return;
    setItems([]);
  }

  function exportCsv() {
    if (!items || items.length === 0) {
      setStatus('No items to export');
      return;
    }
    const headers = ['timestamp','barcode','description','metadata'];
    const rows = items.map(it => [it.timestamp, it.barcode, it.description, JSON.stringify(it.metadata || {})]);
    const csvLines = [headers.map(csvEscape).join(',')];
    rows.forEach(r => csvLines.push(r.map(csvEscape).join(',')));
    const csv = csvLines.join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const now = new Date();
    const fname = `equipment_export_${now.toISOString().slice(0,19).replace(/:/g,'')}.csv`;
    a.href = url;
    a.download = fname;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    setStatus(`Exported ${items.length} items as ${fname}`);
    setTimeout(()=>setStatus(''), 2500);
  }

  async function handleOcrResult({ text, error }) {
    if (error) {
      setStatus('OCR error: ' + error);
      return;
    }
    const parsed = extractLikelyIdentifiers(text);
    let n = 0;
    if (parsed.serial) { setBarcode(parsed.serial); n++; }
    if (parsed.hints && parsed.hints.length) {
      const extra = parsed.hints.join(' | ');
      setDescription(prev => (prev ? prev + ' ' : '') + extra);
      n++;
    }
    if (n === 0) {
      setDescription(prev => (prev ? prev + ' ' : '') + text.slice(0,200));
    }
    setStatus('OCR complete — review extracted fields');
    setTimeout(()=>setStatus(''), 3000);
  }

  return (
    <div style={{ padding: 20, fontFamily: 'Arial, sans-serif' }}>
      <h2>Equipment Scanner Prototype (CSV Export + OCR)</h2>

      <p>Use your camera to scan a barcode or upload an asset-tag photo to extract text with OCR.</p>

      <div style={{ marginTop: 12 }}>
        <Scanner onDetected={code => { setBarcode(code); setDescription(''); setStatus(''); }} />
      </div>

      <div style={{ marginTop: 12 }}>
        <OCRUpload onResult={handleOcrResult} />
      </div>

      <div style={{ marginTop: 12 }}>
        <label style={{ display: 'block', marginBottom: 6 }}>Barcode: <input value={barcode} onChange={e=>setBarcode(e.target.value)} style={{ width: 300, marginLeft: 8 }} /></label>
        <label style={{ display: 'block', marginBottom: 6 }}>Description: <input value={description} onChange={e=>setDescription(e.target.value)} style={{ width: 300, marginLeft: 8 }} /></label>
        <div style={{ marginTop: 8 }}>
          <button onClick={addItem}>Add item to list</button>
          <button onClick={exportCsv} style={{ marginLeft: 8 }}>Export CSV</button>
          <button onClick={clearAll} style={{ marginLeft: 8 }}>Clear list</button>
          <span style={{ marginLeft: 12 }}>{status}</span>
        </div>
      </div>

      <div style={{ marginTop: 18 }}>
        <h3>Scanned items ({items.length})</h3>
        {items.length === 0 ? <div className="small">No items yet — scan and add.</div> : (
          <table style={{ borderCollapse: 'collapse', width: '100%' }}>
            <thead>
              <tr>
                <th style={{ textAlign: 'left', borderBottom: '1px solid #ccc', padding: '6px' }}>When</th>
                <th style={{ textAlign: 'left', borderBottom: '1px solid #ccc', padding: '6px' }}>Barcode</th>
                <th style={{ textAlign: 'left', borderBottom: '1px solid #ccc', padding: '6px' }}>Description</th>
                <th style={{ textAlign: 'left', borderBottom: '1px solid #ccc', padding: '6px' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.map(it => (
                <tr key={it.id}>
                  <td style={{ padding: '6px', borderBottom: '1px solid #eee', width: 220 }}>{new Date(it.timestamp).toLocaleString()}</td>
                  <td style={{ padding: '6px', borderBottom: '1px solid #eee' }}>{it.barcode}</td>
                  <td style={{ padding: '6px', borderBottom: '1px solid #eee' }}>{it.description}</td>
                  <td style={{ padding: '6px', borderBottom: '1px solid #eee' }}>
                    <button onClick={()=>removeItem(it.id)}>Remove</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div style={{ marginTop: 24 }}>
        <h4>Notes</h4>
        <ul>
          <li>The OCR runs in your browser using Tesseract.js (English model). Accuracy depends on photo quality.</li>
          <li>You can edit extracted fields before adding to the list.</li>
          <li>Tuning: for better results, take close, well-lit photos and rotate/crop to the tag region before upload.</li>
        </ul>
      </div>
    </div>
  );
}
