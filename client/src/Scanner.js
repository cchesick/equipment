import React, { useEffect, useRef } from 'react';

export default function Scanner({ onDetected }) {
  const divRef = useRef(null);
  const scannerRef = useRef(null);

  useEffect(() => {
    const elementId = 'reader';
    const config = { fps: 10, qrbox: 250 };
    const verbose = false;
    const onScanSuccess = (decodedText, decodedResult) => {
      if (onDetected) onDetected(decodedText);
      // optionally stop scanning
      if (scannerRef.current) scannerRef.current.clear().catch(()=>{});
    };
    const onScanFailure = (error) => { /* ignore */ };

    // Html5QrcodeScanner is available globally from CDN
    try {
      const Html5Qrcode = window.Html5Qrcode;
      const html5QrCode = new Html5Qrcode(elementId);
      scannerRef.current = html5QrCode;
      html5QrCode.start({ facingMode: 'environment' },
        { fps: 10, qrbox: 250 },
        (decodedText, res) => onScanSuccess(decodedText, res),
        (err) => onScanFailure(err)
      ).catch(err => console.error('start fail', err));
    } catch (err) {
      console.error('Scanner init error', err);
    }

    return () => {
      if (scannerRef.current) scannerRef.current.stop().then(()=>scannerRef.current.clear()).catch(()=>{});
    };
  }, [onDetected]);

  return <div>
    <div id="reader" style={{ width: 320, height: 240, border: '1px solid #ccc' }} ref={divRef}></div>
  </div>;
}
