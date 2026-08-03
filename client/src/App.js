import React, { useState, useEffect } from 'react';
import Scanner from './Scanner';

export default function App() {
  const [signedIn, setSignedIn] = useState(false);
  const [barcode, setBarcode] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState('');

  useEffect(() => {
    fetch('http://localhost:4000/auth/status', { credentials: 'include' })
      .then(r => r.json())
      .then(j => setSignedIn(j.signedIn))
      .catch(() => setSignedIn(false));
  }, []);

  function signIn() {
    window.location.href = 'http://localhost:4000/auth/google';
  }

  async function appendRow() {
    setStatus('saving...');
    try {
      const res = await fetch('http://localhost:4000/append', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sheetId: '', barcode, description, metadata: {} })
      });
      const data = await res.json();
      if (data.ok) setStatus('Saved to sheet'); else setStatus('Save failed: ' + (data.error||JSON.stringify(data)));
    } catch (err) {
      setStatus('Error: ' + err.message);
    }
  }

  return (
    <div style={{ padding: 20, fontFamily: 'Arial, sans-serif' }}>
      <h2>Equipment Scanner Prototype</h2>
      {!signedIn ? (
        <div>
          <p>You must sign in with Google to write to your sheet.</p>
          <button onClick={signIn}>Sign in with Google</button>
        </div>
      ) : (
        <div>
          <p>Signed in. Use your camera to scan a barcode.</p>
          <Scanner onDetected={code => { setBarcode(code); setDescription(''); setStatus(''); }} />
          <div style={{ marginTop: 12 }}>
            <label>Barcode: <input value={barcode} onChange={e=>setBarcode(e.target.value)} style={{ width: 300 }} /></label>
          </div>
          <div style={{ marginTop: 8 }}>
            <label>Description: <input value={description} onChange={e=>setDescription(e.target.value)} style={{ width: 300 }} /></label>
          </div>
          <div style={{ marginTop: 8 }}>
            <button onClick={appendRow}>Append to Sheet</button>
            <span style={{ marginLeft: 12 }}>{status}</span>
          </div>
        </div>
      )}

      <hr />
      <h4>Notes</h4>
      <p>After signing in, edit the <code>SHEET_ID</code> in <code>server/.env</code> or supply it via the client payload before appending.</p>
    </div>
  );
}
