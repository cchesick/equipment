import React, { useState } from 'react';
import { createWorker } from 'tesseract.js';

export default function OCRUpload({ onResult }) {
  const [processing, setProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [previewUrl, setPreviewUrl] = useState(null);

  async function handleFile(e) {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    setPreviewUrl(URL.createObjectURL(file));
    setProcessing(true);
    setProgress(0);
    const worker = createWorker({
      logger: m => {
        if (m.status === 'recognizing text' && m.progress) setProgress(Math.round(m.progress * 100));
      }
    });
    try {
      await worker.load();
      await worker.loadLanguage('eng');
      await worker.initialize('eng');
      const { data: { text } } = await worker.recognize(file);
      await worker.terminate();
      setProcessing(false);
      setProgress(100);
      if (onResult) onResult({ text });
    } catch (err) {
      console.error('OCR error', err);
      setProcessing(false);
      setProgress(0);
      if (onResult) onResult({ text: '', error: err.message });
    }
  }

  return (
    <div style={{ marginTop: 12, border: '1px dashed #ccc', padding: 10, borderRadius: 6 }}>
      <div style={{ marginBottom: 8 }}><strong>Upload asset-tag photo for OCR</strong></div>
      <input type="file" accept="image/*" onChange={handleFile} />
      {previewUrl && <div style={{ marginTop: 8 }}><img src={previewUrl} alt="preview" style={{ maxWidth: 240, maxHeight: 160, border: '1px solid #eee' }} /></div>}
      {processing && <div style={{ marginTop: 8 }}>Processing OCR: {progress}%</div>}
    </div>
  );
}
