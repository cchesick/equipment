import React, { useState, useEffect } from 'react';
import Scanner from './Scanner';

function csvEscape(value) {
  if (value === null || value === undefined) return '';
  const s = String(value);
  // escape double quotes by doubling them
  if (s.includes(',') || s.includes('"') || s.includes('\n') || s.includes('\r')) {
    return '"' + s.replace(/"/g, '""') + '"';
  }
  return s;
}

export default function App() {
  const [barcode, setBarcode] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState('');
  const [items, setItems] = useState([]);

  useEffect(() => {
    // load any previously saved items from localStorage so the list survives page reloads
    try {
      const raw = localStorage.getItem('equipment_items');
      if (raw) setItems(JSON.parse(raw));
    } catch (e) { /* ignore */ }
  }, []);

  useEffect(() => {
    // persist to localStorage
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

  return (
    <div style={{ padding: 20, fontFamily: 'Arial, sans-serif' }}>
      <h2>Equipment Scanner Prototype (CSV Export)</h2>

      <p>Use your camera to scan a barcode. Add scanned items to a local list, then export as a comma-delimited CSV file.</p>

      <div style={{ marginTop: 12 }}>
        <Scanner onDetected={code => { setBarcode(code); setDescription(''); setStatus(''); }} />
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
          <li>The export file is a UTF-8 CSV. Open with Excel/Sheets or import as needed.</li>
          <li>If you need to preserve formatting for very large exports, consider server-side exports in a future iteration.</li>
        </ul>
      </div>
    </div>
  );
}
