import React, { useState, useCallback, useRef } from 'react';
import { createWorker } from 'tesseract.js';
import Cropper from 'react-easy-crop';

// helper to create an HTMLImageElement from a URL
function createImage(url) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.addEventListener('load', () => resolve(image));
    image.addEventListener('error', (err) => reject(err));
    image.setAttribute('crossOrigin', 'anonymous'); // needed to avoid CORS issues on some images
    image.src = url;
  });
}

// returns a Blob of the cropped area as JPEG
async function getCroppedImg(imageSrc, pixelCrop) {
  const image = await createImage(imageSrc);
  const canvas = document.createElement('canvas');
  canvas.width = pixelCrop.width;
  canvas.height = pixelCrop.height;
  const ctx = canvas.getContext('2d');

  // draw the cropped image on the canvas
  ctx.drawImage(
    image,
    pixelCrop.x,
    pixelCrop.y,
    pixelCrop.width,
    pixelCrop.height,
    0,
    0,
    pixelCrop.width,
    pixelCrop.height
  );

  return new Promise((resolve) => {
    canvas.toBlob((blob) => {
      resolve(blob);
    }, 'image/jpeg', 0.9);
  });
}

export default function OCRUpload({ onResult }) {
  const [processing, setProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [imageUrl, setImageUrl] = useState(null);

  // cropping state
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [croppedAreaPixels, setCroppedAreaPixels] = useState(null);
  const [showCropper, setShowCropper] = useState(false);

  const workerRef = useRef(null);

  const onCropComplete = useCallback((croppedArea, croppedAreaPx) => {
    setCroppedAreaPixels(croppedAreaPx);
  }, []);

  async function runOcrOnBlob(blob) {
    setProcessing(true);
    setProgress(0);
    try {
      if (!workerRef.current) {
        workerRef.current = createWorker({
          logger: (m) => {
            if (m.status === 'recognizing text' && m.progress) setProgress(Math.round(m.progress * 100));
          }
        });
        await workerRef.current.load();
        await workerRef.current.loadLanguage('eng');
        await workerRef.current.initialize('eng');
      }

      const { data: { text } } = await workerRef.current.recognize(blob);
      setProcessing(false);
      setProgress(100);
      if (onResult) onResult({ text });
    } catch (err) {
      console.error('OCR error', err);
      setProcessing(false);
      setProgress(0);
      if (onResult) onResult({ text: '', error: err.message || String(err) });
    }
  }

  async function handleFile(e) {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    setImageUrl(url);
    setShowCropper(true);
  }

  async function handleCropAndOcr() {
    if (!imageUrl || !croppedAreaPixels) return;
    const blob = await getCroppedImg(imageUrl, croppedAreaPixels);
    // close cropper
    setShowCropper(false);
    // revoke previous preview URL
    try { URL.revokeObjectURL(imageUrl); } catch (e) {}
    setImageUrl(null);
    // run OCR on cropped blob
    await runOcrOnBlob(blob);
  }

  async function handleUseFullImageOcr() {
    // user decides not to crop; run OCR on the original image
    if (!imageUrl) return;
    // fetch blob from imageUrl
    const res = await fetch(imageUrl);
    const blob = await res.blob();
    setShowCropper(false);
    try { URL.revokeObjectURL(imageUrl); } catch (e) {}
    setImageUrl(null);
    await runOcrOnBlob(blob);
  }

  return (
    <div style={{ marginTop: 12 }}>
      <div style={{ marginBottom: 8 }}><strong>Upload asset-tag photo for OCR (crop to tag for best results)</strong></div>
      <input type="file" accept="image/*" onChange={handleFile} />

      {showCropper && imageUrl && (
        <div style={{ marginTop: 12, position: 'relative', width: '100%', maxWidth: 600, height: 400, background: '#222' }}>
          <div style={{ position: 'absolute', inset: 0 }}>
            <Cropper
              image={imageUrl}
              crop={crop}
              zoom={zoom}
              aspect={4/1}
              onCropChange={setCrop}
              onZoomChange={setZoom}
              onCropComplete={onCropComplete}
            />
          </div>
          <div style={{ position: 'absolute', left: 12, top: 12, zIndex: 10 }}>
            <div style={{ marginBottom: 8 }}>
              <label style={{ color: '#fff' }}>Zoom: </label>
              <input type="range" min={1} max={3} step={0.1} value={zoom} onChange={e=>setZoom(Number(e.target.value))} />
            </div>
            <div>
              <button onClick={handleCropAndOcr} style={{ marginRight: 8 }}>Crop & OCR</button>
              <button onClick={handleUseFullImageOcr} style={{ marginRight: 8 }}>Use full image</button>
              <button onClick={() => { setShowCropper(false); try{ URL.revokeObjectURL(imageUrl);}catch(e){} setImageUrl(null); }}>Cancel</button>
            </div>
          </div>
        </div>
      )}

      {processing && <div style={{ marginTop: 8 }}>Processing OCR: {progress}%</div>}
    </div>
  );
}
