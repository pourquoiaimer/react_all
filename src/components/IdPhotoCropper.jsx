
import React, { useState, useRef, useEffect, useCallback } from 'react';
import Cropper from 'react-cropper';
import 'cropperjs/dist/cropper.css';
import { removeBackground } from '@imgly/background-removal';
import Sortable from 'sortablejs';
import imageCompression from 'browser-image-compression';
import { PDFDocument } from 'pdf-lib';

// --- Main Component with Menu ---
const DocumentImageTools = () => {
  const [activeTool, setActiveTool] = useState(null);

  const renderTool = () => {
    switch (activeTool) {
      case 'id_photo':
        return <IdPhotoCropperTool />;
      case 'sticker':
        return <LineStickerCropperTool />;
      case 'converter':
        return <ImageConverterTool />;
      case 'pdf':
        return <PdfTool />;
      default:
        return (
          <div style={{ padding: '20px', textAlign: 'center' }}>
            <h2>文件圖片處理工具</h2>
            <button onClick={() => setActiveTool('id_photo')} style={menuButtonStyle}>證件照裁切</button>
            <button onClick={() => setActiveTool('sticker')} style={menuButtonStyle}>LINE 貼圖裁切</button>
            <button onClick={() => setActiveTool('converter')} style={menuButtonStyle}>圖片轉檔與壓縮</button>
            <button onClick={() => setActiveTool('pdf')} style={menuButtonStyle}>PDF 工具</button>
          </div>
        );
    }
  };

  return (
    <div>
      {activeTool && (
        <button onClick={() => setActiveTool(null)} style={{ margin: '10px', padding: '8px 12px' }}>
          &larr; 返回選單
        </button>
      )}
      {renderTool()}
    </div>
  );
};

const menuButtonStyle = {
  fontSize: '18px',
  padding: '15px 30px',
  margin: '10px',
  cursor: 'pointer',
  borderRadius: '8px',
  border: '1px solid #ccc',
  backgroundColor: '#f0f0f0'
};


// --- Tool 1: ID Photo Cropper ---

const cropperStyle = `
  .cropper-view-box {
    outline: 2px solid #39f;
    outline-color: rgba(51, 153, 255, 0.75);
  }
  .cropper-modal {
    opacity: 0.5;
    background-color: #000;
  }
  .cropper-dashed {
    display: none;
  }
`;

const ID_PHOTO_REGIONS = {
  tw: {
    label: '台灣證件照',
    specs: {
      tw_2inch_head: {
        id: 'tw_2inch_head',
        name: '兩吋大頭照 — 身分證／護照／台胞證 (35mm × 45mm)',
        shortName: '兩吋大頭照',
        widthMm: 35,
        heightMm: 45,
        aspectRatio: 35 / 45,
        guides: {
          topRatio: 4 / 45,
          chinMinRatio: 36 / 45,
          chinIdealRatio: 38 / 45,
          chinMaxRatio: 40 / 45,
          eyeRatio: 20 / 45,
        },
        chinDesc: '頭頂至下巴 3.2–3.6 cm',
        sheetCols: 4,
        sheetRows: 2,
        sheetLandscape: true,
        filePrefix: 'id_photo_tw_2inch_head',
      },
      tw_2inch_half: {
        id: 'tw_2inch_half',
        name: '兩吋半身照 — 健保卡／履歷／學生證 (42mm × 47mm)',
        shortName: '兩吋半身照',
        widthMm: 42,
        heightMm: 47,
        aspectRatio: 42 / 47,
        guides: {
          topRatio: 5 / 47,
          chinMinRatio: 30 / 47,
          chinIdealRatio: 32.5 / 47,
          chinMaxRatio: 35 / 47,
          eyeRatio: 18.5 / 47,
        },
        chinDesc: '頭頂至下巴 2.5–3.0 cm',
        sheetCols: 3,
        sheetRows: 2,
        sheetLandscape: true,
        filePrefix: 'id_photo_tw_2inch_half',
      },
      tw_1inch: {
        id: 'tw_1inch',
        name: '一吋證件照 — 駕照／體檢表 (28mm × 35mm)',
        shortName: '一吋證件照',
        widthMm: 28,
        heightMm: 35,
        aspectRatio: 28 / 35,
        guides: {
          topRatio: 3.5 / 35,
          chinMinRatio: 25.5 / 35,
          chinIdealRatio: 27.5 / 35,
          chinMaxRatio: 29.5 / 35,
          eyeRatio: 15.5 / 35,
        },
        chinDesc: '頭頂至下巴 2.2–2.6 cm',
        sheetCols: 5,
        sheetRows: 2,
        sheetLandscape: true,
        filePrefix: 'id_photo_tw_1inch',
      },
    },
  },
  hk: {
    label: '香港證件照',
    specs: {
      hk_passport: {
        id: 'hk_passport',
        name: '香港特區護照 (40mm × 50mm)',
        shortName: '香港特區護照',
        widthMm: 40,
        heightMm: 50,
        aspectRatio: 40 / 50,
        guides: {
          topRatio: 0.08,
          chinMinRatio: 0.72,
          chinIdealRatio: 0.76,
          chinMaxRatio: 0.80,
          eyeRatio: 0.44,
        },
        chinDesc: '頭頂至下巴約 32–36 mm',
        sheetCols: 2,
        sheetRows: 2,
        sheetLandscape: false,
        filePrefix: 'id_photo_hk_passport',
      },
    },
  },
};

const mmToPx = (mm, dpi) => Math.round((mm / 25.4) * dpi);

const setJpegDpi = (arrayBuffer, dpi) => {
  const bytes = new Uint8Array(arrayBuffer);
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8) return arrayBuffer;

  let offset = 2;
  while (offset < bytes.length - 4) {
    if (bytes[offset] !== 0xff) break;
    const marker = bytes[offset + 1];
    const segLen = (bytes[offset + 2] << 8) | bytes[offset + 3];

    if (
      marker === 0xe0 &&
      bytes[offset + 4] === 0x4a &&
      bytes[offset + 5] === 0x46 &&
      bytes[offset + 6] === 0x49 &&
      bytes[offset + 7] === 0x46 &&
      bytes[offset + 8] === 0x00
    ) {
      bytes[offset + 11] = 1;
      bytes[offset + 12] = (dpi >> 8) & 0xff;
      bytes[offset + 13] = dpi & 0xff;
      bytes[offset + 14] = (dpi >> 8) & 0xff;
      bytes[offset + 15] = dpi & 0xff;
      return bytes.buffer;
    }
    offset += 2 + segLen;
  }

  const jfif = new Uint8Array([
    0xff, 0xe0, 0x00, 0x10,
    0x4a, 0x46, 0x49, 0x46, 0x00,
    0x01, 0x01,
    0x01,
    (dpi >> 8) & 0xff, dpi & 0xff,
    (dpi >> 8) & 0xff, dpi & 0xff,
    0x00, 0x00,
  ]);
  const merged = new Uint8Array(bytes.length + jfif.length);
  merged.set(bytes.slice(0, 2), 0);
  merged.set(jfif, 2);
  merged.set(bytes.slice(2), 2 + jfif.length);
  return merged.buffer;
};

const canvasToJpegDataUrlWithDpi = (canvas, dpi, quality = 0.94) =>
  new Promise((resolve, reject) => {
    canvas.toBlob(
      async (blob) => {
        if (!blob) {
          reject(new Error('無法產生影像檔案'));
          return;
        }
        try {
          const buffer = await blob.arrayBuffer();
          const patched = setJpegDpi(buffer, dpi);
          const outBlob = new Blob([patched], { type: 'image/jpeg' });
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result);
          reader.onerror = () => reject(new Error('讀取影像資料失敗'));
          reader.readAsDataURL(outBlob);
        } catch (err) {
          reject(err);
        }
      },
      'image/jpeg',
      quality
    );
  });

const IdPhotoCropperTool = () => {
  const [regionKey, setRegionKey] = useState('tw');
  const [specKey, setSpecKey] = useState('tw_2inch_head');
  const [dpi, setDpi] = useState(300);
  const [showGuides, setShowGuides] = useState(true);
  const [showCutLines, setShowCutLines] = useState(true);
  const [image, setImage] = useState(null);
  const [cropData, setCropData] = useState(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [replaceBackground, setReplaceBackground] = useState(false);
  const [guideBox, setGuideBox] = useState(null);
  const cropperRef = useRef(null);
  const containerRef = useRef(null);

  const currentRegion = ID_PHOTO_REGIONS[regionKey];
  const selectedSpec = currentRegion.specs[specKey] || Object.values(currentRegion.specs)[0];
  const outputWidth = mmToPx(selectedSpec.widthMm, dpi);
  const outputHeight = mmToPx(selectedSpec.heightMm, dpi);

  const onCrop = useCallback(() => {
    const cropperInstance = cropperRef.current?.cropper;
    const containerElement = containerRef.current;
    if (!cropperInstance || !containerElement || !cropperInstance.cropper) return;

    const viewBox = cropperInstance.cropper.querySelector('.cropper-view-box');
    if (!viewBox) return;

    const containerRect = containerElement.getBoundingClientRect();
    const viewBoxRect = viewBox.getBoundingClientRect();
    const nextBox = {
      left: viewBoxRect.left - containerRect.left,
      top: viewBoxRect.top - containerRect.top,
      width: viewBoxRect.width,
      height: viewBoxRect.height,
    };

    setGuideBox((prev) => {
      if (
        prev &&
        Math.abs(prev.left - nextBox.left) < 0.5 &&
        Math.abs(prev.top - nextBox.top) < 0.5 &&
        Math.abs(prev.width - nextBox.width) < 0.5 &&
        Math.abs(prev.height - nextBox.height) < 0.5
      ) {
        return prev;
      }
      return nextBox;
    });
  }, []);

  useEffect(() => {
    const cropperInstance = cropperRef.current?.cropper;
    if (cropperInstance && image) {
      cropperInstance.setAspectRatio(selectedSpec.aspectRatio);
    }
    setCropData(null);
    const timer = setTimeout(() => {
      onCrop();
    }, 50);
    return () => clearTimeout(timer);
  }, [selectedSpec.aspectRatio, selectedSpec.id, image, onCrop]);

  useEffect(() => {
    setCropData(null);
  }, [dpi]);

  const handleRegionChange = (e) => {
    const nextRegion = e.target.value;
    const firstSpecKey = Object.keys(ID_PHOTO_REGIONS[nextRegion].specs)[0];
    setRegionKey(nextRegion);
    setSpecKey(firstSpecKey);
  };

  const handleImageUpload = (e) => {
    e.preventDefault();
    let files;
    if (e.dataTransfer) files = e.dataTransfer.files;
    else if (e.target) files = e.target.files;

    if (files && files[0]) {
      const reader = new FileReader();
      reader.onload = () => {
        setImage(reader.result);
        setCropData(null);
      };
      reader.readAsDataURL(files[0]);
    }
  };

  const getCropData = async () => {
    if (!cropperRef.current?.cropper) return;

    setIsProcessing(true);
    setCropData(null);

    try {
      const croppedCanvas = cropperRef.current.cropper.getCroppedCanvas({
        width: outputWidth,
        height: outputHeight,
        fillColor: '#ffffff',
        imageSmoothingEnabled: true,
        imageSmoothingQuality: 'high',
      });

      if (replaceBackground) {
        const croppedImageForProcessing = croppedCanvas.toDataURL('image/png');
        const transparentBlob = await removeBackground(croppedImageForProcessing);
        const bgRemovedImg = new Image();
        const url = URL.createObjectURL(transparentBlob);

        const finalCanvas = await new Promise((resolve, reject) => {
          bgRemovedImg.onload = () => {
            URL.revokeObjectURL(url);
            const canvas = document.createElement('canvas');
            canvas.width = outputWidth;
            canvas.height = outputHeight;
            const ctx = canvas.getContext('2d');
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.drawImage(bgRemovedImg, 0, 0, canvas.width, canvas.height);
            resolve(canvas);
          };
          bgRemovedImg.onerror = (error) => {
            URL.revokeObjectURL(url);
            reject(error);
          };
          bgRemovedImg.src = url;
        });

        const finalUrl = await canvasToJpegDataUrlWithDpi(finalCanvas, dpi, 0.94);
        setCropData(finalUrl);
      } else {
        const finalUrl = await canvasToJpegDataUrlWithDpi(croppedCanvas, dpi, 0.94);
        setCropData(finalUrl);
      }
    } catch (error) {
      console.error('Could not process image:', error);
      if (cropperRef.current?.cropper) {
        const fallbackCanvas = cropperRef.current.cropper.getCroppedCanvas({
          width: outputWidth,
          height: outputHeight,
          fillColor: '#ffffff',
        });
        const fallbackUrl = await canvasToJpegDataUrlWithDpi(fallbackCanvas, dpi, 0.94);
        setCropData(fallbackUrl);
      }
    } finally {
      setIsProcessing(false);
    }
  };

  const downloadImage = () => {
    if (!cropData) return;
    const link = document.createElement('a');
    link.href = cropData;
    link.download = `${selectedSpec.filePrefix}_${selectedSpec.widthMm}x${selectedSpec.heightMm}mm_${dpi}dpi.jpg`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const download4x6Sheet = async () => {
    if (!cropData) return;

    const img = new Image();
    await new Promise((resolve, reject) => {
      img.onload = resolve;
      img.onerror = reject;
      img.src = cropData;
    });

    const sheetW = Math.round((selectedSpec.sheetLandscape ? 6 : 4) * dpi);
    const sheetH = Math.round((selectedSpec.sheetLandscape ? 4 : 6) * dpi);
    const photoW = outputWidth;
    const photoH = outputHeight;
    const cols = selectedSpec.sheetCols;
    const rows = selectedSpec.sheetRows;
    const gap = mmToPx(2, dpi);

    const sheetCanvas = document.createElement('canvas');
    sheetCanvas.width = sheetW;
    sheetCanvas.height = sheetH;
    const ctx = sheetCanvas.getContext('2d');

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, sheetW, sheetH);

    const totalGridW = cols * photoW + (cols - 1) * gap;
    const totalGridH = rows * photoH + (rows - 1) * gap;
    const startX = Math.round((sheetW - totalGridW) / 2);
    const startY = Math.round((sheetH - totalGridH) / 2);

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = startX + c * (photoW + gap);
        const y = startY + r * (photoH + gap);
        ctx.drawImage(img, x, y, photoW, photoH);

        if (showCutLines) {
          ctx.save();
          ctx.strokeStyle = '#cbd5e1';
          ctx.lineWidth = Math.max(1, Math.round(dpi / 300));
          ctx.strokeRect(x - 0.5, y - 0.5, photoW + 1, photoH + 1);
          ctx.restore();
        }
      }
    }

    const sheetUrl = await canvasToJpegDataUrlWithDpi(sheetCanvas, dpi, 0.94);
    const count = cols * rows;
    const link = document.createElement('a');
    link.href = sheetUrl;
    link.download = `${selectedSpec.filePrefix}_4x6_${count}pcs_${dpi}dpi.jpg`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const printImages = () => {
    if (!cropData) return;
    const printableWindow = window.open('', '_blank');
    if (!printableWindow) return;

    const cols = selectedSpec.sheetCols;
    const rows = selectedSpec.sheetRows;
    const count = cols * rows;
    const pageSize = selectedSpec.sheetLandscape ? '6in 4in' : '4in 6in';
    const photoBorder = showCutLines ? 'border: 0.5pt solid #cbd5e1; box-sizing: border-box;' : '';
    const photosHtml = Array.from({ length: count }, () => `<img src="${cropData}" class="photo" />`).join('');

    printableWindow.document.write(`
      <html><head><title>Print ID Photos (${selectedSpec.shortName})</title><style>
        @media print { @page { size: ${pageSize}; margin: 0; } body { margin: 0; display: flex; justify-content: center; align-items: center; min-height: 100vh; } }
        body { margin: 0; display: flex; justify-content: center; align-items: center; min-height: 100vh; }
        .container { display: grid; grid-template-columns: repeat(${cols}, ${selectedSpec.widthMm}mm); grid-template-rows: repeat(${rows}, ${selectedSpec.heightMm}mm); gap: 2mm; page-break-inside: avoid; }
        .photo { width: ${selectedSpec.widthMm}mm; height: ${selectedSpec.heightMm}mm; object-fit: cover; ${photoBorder} }
      </style></head><body>
        <div class="container">${photosHtml}</div>
      </body></html>
    `);
    printableWindow.document.close();
    printableWindow.focus();
    setTimeout(() => {
      printableWindow.print();
    }, 500);
  };

  const renderGuideOverlay = () => {
    if (!showGuides || !guideBox || guideBox.width <= 0 || guideBox.height <= 0) {
      return null;
    }

    const { left, top, width, height } = guideBox;
    const { guides } = selectedSpec;
    const topY = height * guides.topRatio;
    const chinMinY = height * guides.chinMinRatio;
    const chinIdealY = height * guides.chinIdealRatio;
    const chinMaxY = height * guides.chinMaxRatio;
    const eyeY = height * guides.eyeRatio;
    const centerX = width / 2;
    const ovalCenterY = (topY + chinIdealY) / 2;
    const ovalRy = (chinIdealY - topY) / 2;
    const ovalRx = ovalRy * 0.68;

    return (
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        style={{
          position: 'absolute',
          left: `${left}px`,
          top: `${top}px`,
          pointerEvents: 'none',
          zIndex: 10,
        }}
      >
        <rect
          x="0"
          y={chinMinY}
          width={width}
          height={Math.max(0, chinMaxY - chinMinY)}
          fill="rgba(245, 158, 11, 0.14)"
        />
        <line
          x1={centerX}
          y1="0"
          x2={centerX}
          y2={height}
          stroke="rgba(71, 85, 105, 0.7)"
          strokeWidth="1.2"
          strokeDasharray="5,5"
        />
        <line
          x1="0"
          y1={eyeY}
          x2={width}
          y2={eyeY}
          stroke="rgba(71, 85, 105, 0.65)"
          strokeWidth="1.2"
          strokeDasharray="4,4"
        />
        <ellipse
          cx={centerX}
          cy={ovalCenterY}
          rx={ovalRx}
          ry={ovalRy}
          fill="none"
          stroke="rgba(56, 189, 248, 0.75)"
          strokeWidth="1.5"
          strokeDasharray="6,4"
        />
        <line
          x1="0"
          y1={topY}
          x2={width}
          y2={topY}
          stroke="#0ea5e9"
          strokeWidth="2"
          strokeDasharray="6,4"
        />
        <line
          x1="0"
          y1={chinMinY}
          x2={width}
          y2={chinMinY}
          stroke="#f59e0b"
          strokeWidth="1.5"
          strokeDasharray="5,4"
        />
        <line
          x1="0"
          y1={chinMaxY}
          x2={width}
          y2={chinMaxY}
          stroke="#f59e0b"
          strokeWidth="1.5"
          strokeDasharray="5,4"
        />
        <line
          x1={Math.max(0, centerX - 50)}
          y1={chinIdealY}
          x2={Math.min(width, centerX + 50)}
          y2={chinIdealY}
          stroke="#f59e0b"
          strokeWidth="2"
          strokeDasharray="3,3"
        />
        <rect x="6" y={Math.max(4, topY - 20)} width="110" height="17" rx="3" fill="rgba(255, 255, 255, 0.85)" />
        <text x="10" y={Math.max(16, topY - 8)} fill="#0284c7" fontSize="11" fontWeight="700">
          ▲ 頭頂／頭髮上緣
        </text>
        <rect x="6" y={Math.min(height - 21, chinMaxY + 4)} width="118" height="17" rx="3" fill="rgba(255, 255, 255, 0.85)" />
        <text x="10" y={Math.min(height - 9, chinMaxY + 16)} fill="#d97706" fontSize="11" fontWeight="700">
          ▼ 下巴對齊此範圍
        </text>
      </svg>
    );
  };

  const sheetCount = selectedSpec.sheetCols * selectedSpec.sheetRows;

  return (
    <div style={{ padding: '20px' }}>
      <style>{cropperStyle}</style>
      <h2>證件照相片裁切（台灣／香港規格）</h2>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', alignItems: 'center', marginBottom: '12px' }}>
        <label>
          地區：
          <select value={regionKey} onChange={handleRegionChange} style={{ marginLeft: '6px', padding: '5px 8px' }}>
            {Object.entries(ID_PHOTO_REGIONS).map(([key, region]) => (
              <option key={key} value={key}>
                {region.label}
              </option>
            ))}
          </select>
        </label>

        <label>
          規格：
          <select value={selectedSpec.id} onChange={(e) => setSpecKey(e.target.value)} style={{ marginLeft: '6px', padding: '5px 8px' }}>
            {Object.values(currentRegion.specs).map((spec) => (
              <option key={spec.id} value={spec.id}>
                {spec.name}
              </option>
            ))}
          </select>
        </label>

        <label>
          輸出解析度：
          <select value={dpi} onChange={(e) => setDpi(Number(e.target.value))} style={{ marginLeft: '6px', padding: '5px 8px' }}>
            <option value={300}>300 DPI（標準沖洗／線上申辦）</option>
            <option value={600}>600 DPI（高解析度）</option>
          </select>
        </label>
      </div>

      <p style={{ marginTop: '0.5rem', marginBottom: '0.75rem', fontSize: '14px', color: '#444' }}>
        目前規格：<strong>{selectedSpec.widthMm} × {selectedSpec.heightMm} mm</strong>（{outputWidth} × {outputHeight} px，{dpi} DPI）｜{selectedSpec.chinDesc}。
        請載入照片並拖曳／滾輪縮放，讓頭頂對齊藍線、下巴對齊橘線區間（匯出時不含虛線）。
      </p>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '16px', alignItems: 'center' }}>
        <input type="file" accept="image/*" onChange={handleImageUpload} />
        <label style={{ cursor: 'pointer', userSelect: 'none' }}>
          <input
            type="checkbox"
            checked={showGuides}
            onChange={(e) => setShowGuides(e.target.checked)}
          />{' '}
          顯示頭頂／下巴輔助虛線
        </label>
      </div>

      {image && (
        <div ref={containerRef} style={{ position: 'relative', marginTop: '1rem', width: '100%', maxWidth: '600px' }}>
          <Cropper
            ref={cropperRef}
            style={{ height: 420, width: '100%' }}
            aspectRatio={selectedSpec.aspectRatio}
            src={image}
            viewMode={1}
            guides={true}
            dragMode="move"
            modal={true}
            minCropBoxHeight={50}
            background={false}
            responsive={true}
            autoCropArea={1}
            checkOrientation={false}
            crop={onCrop}
            ready={onCrop}
          />
          {renderGuideOverlay()}

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: '0.75rem' }}>
            <button type="button" onClick={() => cropperRef.current?.cropper?.zoom(0.1)}>放大 (+)</button>
            <button type="button" onClick={() => cropperRef.current?.cropper?.zoom(-0.1)}>縮小 (-)</button>
            <button type="button" onClick={() => cropperRef.current?.cropper?.rotate(-90)}>↺ 轉 90°</button>
            <button type="button" onClick={() => cropperRef.current?.cropper?.rotate(90)}>↻ 轉 90°</button>
            <button type="button" onClick={() => cropperRef.current?.cropper?.reset()}>重設位置</button>
          </div>

          <div style={{ marginTop: '0.75rem' }}>
            <input
              type="checkbox"
              id="replaceBackground"
              checked={replaceBackground}
              onChange={(e) => setReplaceBackground(e.target.checked)}
            />
            <label htmlFor="replaceBackground"> 更換為白色背景（自動去背）</label>
          </div>

          <button onClick={getCropData} style={{ marginTop: '0.75rem', padding: '8px 16px' }} disabled={isProcessing}>
            {isProcessing ? '處理中...' : '裁切影像（無虛線預覽）'}
          </button>
        </div>
      )}

      {cropData && (
        <div style={{ marginTop: '1.25rem' }}>
          <h3>裁切預覽（{selectedSpec.widthMm} × {selectedSpec.heightMm} mm · {outputWidth} × {outputHeight} px）</h3>
          <img
            style={{ maxWidth: '100%', width: '240px', border: '1px solid #ccc', display: 'block', marginBottom: '0.75rem' }}
            src={cropData}
            alt="cropped"
          />
          <div style={{ marginBottom: '0.75rem' }}>
            <label style={{ cursor: 'pointer', userSelect: 'none' }}>
              <input
                type="checkbox"
                checked={showCutLines}
                onChange={(e) => setShowCutLines(e.target.checked)}
              />{' '}
              4×6 排版加上細裁切線
            </label>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
            <button onClick={downloadImage} style={{ padding: '8px 14px' }}>
              下載單張照片 (.jpg)
            </button>
            <button onClick={download4x6Sheet} style={{ padding: '8px 14px' }}>
              下載 4×6 沖洗排版 JPG（{sheetCount} 張）
            </button>
            <button onClick={printImages} style={{ padding: '8px 14px' }}>
              開啟 4×6 列印視窗（{sheetCount} 張）
            </button>
          </div>
        </div>
      )}
    </div>
  );
};


// --- Tool 2: LINE Sticker Cropper ---

const STICKER_WIDTH = 370;
const STICKER_HEIGHT = 320;
const ASPECT_RATIO = STICKER_WIDTH / STICKER_HEIGHT;

const LineStickerCropperTool = () => {
  const [image, setImage] = useState(null);
  const [croppedImages, setCroppedImages] = useState([]);
  const [cropBox, setCropBox] = useState({ x: 0, y: 0, width: 0, height: 0 });
  const [interactionMode, setInteractionMode] = useState(null);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0, initialBox: null });
  const [showCropBox, setShowCropBox] = useState(true);

  const imageRef = useRef(null);
  const imageContainerRef = useRef(null);
  const sortableRef = useRef(null);

  useEffect(() => {
    let sortable = null;
    if (sortableRef.current) {
      sortable = Sortable.create(sortableRef.current, {
        animation: 150,
        onEnd: (evt) => {
          setCroppedImages(currentImages => {
              const reorderedImages = [...currentImages];
              const [movedItem] = reorderedImages.splice(evt.oldIndex, 1);
              reorderedImages.splice(evt.newIndex, 0, movedItem);
              return reorderedImages;
          });
        },
      });
    }
    return () => {
      if (sortable) {
        sortable.destroy();
      }
    };
  }, []);

  const handleImageUpload = (e) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        setImage(event.target.result);
        setCroppedImages([]); 
      };
      reader.readAsDataURL(file);
    }
  };

  useEffect(() => {
    if (image && imageRef.current) {
      const imgW = imageRef.current.clientWidth;
      const imgH = imageRef.current.clientHeight;

      const initialWidth = imgW * 0.3; 
      const initialHeight = initialWidth / ASPECT_RATIO;

      setCropBox({
        x: (imgW - initialWidth) / 2,
        y: (imgH - initialHeight) / 2,
        width: initialWidth,
        height: initialHeight,
      });
    }
  }, [image]);

  const handleMouseDown = (e, mode) => {
    e.preventDefault();
    e.stopPropagation();

    const clientX = e.clientX;
    const clientY = e.clientY;

    setInteractionMode(mode);
    setDragStart({ x: clientX, y: clientY, initialBox: { ...cropBox } });
  };

  const handleMouseMove = (e) => {
    if (!interactionMode || !imageRef.current) return;
    e.preventDefault();

    const currentX = e.clientX;
    const currentY = e.clientY;
    const deltaX = currentX - dragStart.x;
    const deltaY = currentY - dragStart.y;
    const containerW = imageRef.current.clientWidth;
    const containerH = imageRef.current.clientHeight;

    if (interactionMode === 'move') {
      let newX = dragStart.initialBox.x + deltaX;
      let newY = dragStart.initialBox.y + deltaY;
      newX = Math.max(0, Math.min(newX, containerW - cropBox.width));
      newY = Math.max(0, Math.min(newY, containerH - cropBox.height));
      setCropBox((prev) => ({ ...prev, x: newX, y: newY }));
    } else if (interactionMode === 'resize') {
      let newWidth = dragStart.initialBox.width + deltaX;
      if (newWidth < 50) newWidth = 50;
      let newHeight = newWidth / ASPECT_RATIO;

      if (dragStart.initialBox.x + newWidth > containerW) {
        newWidth = containerW - dragStart.initialBox.x;
        newHeight = newWidth / ASPECT_RATIO;
      }
      if (dragStart.initialBox.y + newHeight > containerH) {
        newHeight = containerH - dragStart.initialBox.y;
        newWidth = newHeight * ASPECT_RATIO;
      }
      setCropBox((prev) => ({ ...prev, width: newWidth, height: newHeight }));
    }
  };

  const handleMouseUp = () => setInteractionMode(null);

  const handleCropAndAdd = () => {
    if (!image) return;
    const originalImage = new Image();
    originalImage.src = image;
    originalImage.onload = () => {
      const scaleX = originalImage.naturalWidth / imageRef.current.clientWidth;
      const scaleY = originalImage.naturalHeight / imageRef.current.clientHeight;
      const sourceX = cropBox.x * scaleX;
      const sourceY = cropBox.y * scaleY;
      const sourceWidth = cropBox.width * scaleX;
      const sourceHeight = cropBox.height * scaleY;

      const canvas = document.createElement('canvas');
      canvas.width = STICKER_WIDTH;
      canvas.height = STICKER_HEIGHT;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(originalImage, sourceX, sourceY, sourceWidth, sourceHeight, 0, 0, STICKER_WIDTH, STICKER_HEIGHT);
      setCroppedImages([...croppedImages, { src: canvas.toDataURL('image/png'), id: `sticker-${Date.now()}` }]);
    };
  };
  
  const handleDownload = (src, index) => {
    const link = document.createElement('a');
    link.href = src;
    link.download = `sticker_${index + 1}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleDownloadAll = async () => {
    const JSZip = (await import('jszip')).default;
    const zip = new JSZip();
    croppedImages.forEach((img, index) => {
      const base64Data = img.src.split(',')[1];
      zip.file(`sticker_${String(index + 1).padStart(2, '0')}.png`, base64Data, { base64: true });
    });
    zip.generateAsync({ type: 'blob' }).then((content) => {
      const link = document.createElement('a');
      link.href = URL.createObjectURL(content);
      link.download = 'stickers.zip';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    });
  };

  return (
    <div style={{ padding: '20px', fontFamily: 'Arial, sans-serif' }}>
      <h2>LINE Sticker Cropper</h2>
      <div style={{ marginBottom: '15px' }}>
        <input type="file" accept="image/*" onChange={handleImageUpload} />
        <label style={{ marginLeft: '15px', cursor: 'pointer' }}>
          <input type="checkbox" checked={showCropBox} onChange={() => setShowCropBox(!showCropBox)} />
          顯示裁切框
        </label>
      </div>

      <div ref={imageContainerRef} style={{ position: 'relative', maxWidth: '1000px', border: '1px solid #ddd', display: 'inline-block', userSelect: 'none' }} onMouseMove={handleMouseMove} onMouseUp={handleMouseUp} onMouseLeave={handleMouseUp}>
        {image && (
          <>
            <img ref={imageRef} src={image} alt="Upload" style={{ maxWidth: '100%', display: 'block', pointerEvents: 'none' }} />
            {showCropBox && (
              <div style={{ position: 'absolute', top: `${cropBox.y}px`, left: `${cropBox.x}px`, width: `${cropBox.width}px`, height: `${cropBox.height}px`, border: '2px solid #00c300', boxSizing: 'border-box', cursor: 'move', zIndex: 10 }} onMouseDown={(e) => handleMouseDown(e, 'move')}>
                <button onMouseDown={(e) => e.stopPropagation()} onClick={handleCropAndAdd} style={{ position: 'absolute', top: '-40px', right: '0', backgroundColor: '#00c300', color: 'white', border: 'none', borderRadius: '4px', padding: '6px 12px', cursor: 'pointer', fontWeight: 'bold', boxShadow: '0 2px 4px rgba(0,0,0,0.3)', whiteSpace: 'nowrap', pointerEvents: 'auto', zIndex: 20 }}>
                  ✓ 裁切此區塊
                </button>
                <div style={{ position: 'absolute', top: '50%', left: 0, right: 0, height: '1px', background: 'rgba(255,255,255,0.8)', pointerEvents: 'none', boxShadow: '0 0 2px rgba(0,0,0,0.5)' }}></div>
                <div style={{ position: 'absolute', left: '50%', top: 0, bottom: 0, width: '1px', background: 'rgba(255,255,255,0.8)', pointerEvents: 'none', boxShadow: '0 0 2px rgba(0,0,0,0.5)' }}></div>
                <div style={{ position: 'absolute', bottom: '-6px', right: '-6px', width: '16px', height: '16px', backgroundColor: '#fff', border: '2px solid #00c300', cursor: 'nwse-resize', borderRadius: '50%', zIndex: 20 }} onMouseDown={(e) => handleMouseDown(e, 'resize')}></div>
              </div>
            )}
          </>
        )}
      </div>

      {image && (
        <div style={{ marginTop: '15px' }}>
          <button onClick={handleCropAndAdd} style={{ padding: '10px 20px', fontSize: '16px', cursor: 'pointer', backgroundColor: '#00c300', color: 'white', border: 'none', borderRadius: '5px' }}>
            裁切並加入列表
          </button>
          {croppedImages.length > 0 && ( <button onClick={handleDownloadAll} style={{ marginLeft: '10px', padding: '10px 20px', fontSize: '16px', cursor: 'pointer' }}> 下載全部 (Zip) </button> )}
        </div>
      )}

      <div style={{ marginTop: '30px' }}>
        <h3>已裁切貼圖 (可拖曳排序) - 總數: {croppedImages.length}</h3>
        <div ref={sortableRef} style={{ display: 'flex', flexWrap: 'wrap', gap: '15px' }}>
          {croppedImages.map((img, index) => (
            <div key={img.id} style={{ textAlign: 'center', cursor: 'grab' }}>
              <div style={{ border: '1px solid #ccc', padding: '5px', borderRadius: '5px' }}>
                <img src={img.src} alt={`Sticker ${index + 1}`} style={{ width: '185px', height: '160px', objectFit: 'contain', background: '#f0f0f0' }} />
              </div>
              <div style={{ marginTop: '5px' }}>
                <small>#{index + 1}</small>
                <button onClick={() => handleDownload(img.src, index)} style={{ marginLeft: '5px' }}> 下載 </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

// --- Tool 3: Image Converter and Compressor ---

const ImageConverterTool = () => {
  const [originalFile, setOriginalFile] = useState(null);
  const [originalUrl, setOriginalUrl] = useState('');
  const [compressedUrl, setCompressedUrl] = useState('');
  const [originalSize, setOriginalSize] = useState(0);
  const [compressedSize, setCompressedSize] = useState(0);
  const [options, setOptions] = useState({
    maxSizeMB: 1,
    fileType: 'image/jpeg',
  });
  const [isProcessing, setIsProcessing] = useState(false);
  const [showSizeWarning, setShowSizeWarning] = useState(false);

  const handleFileChange = (event) => {
    const file = event.target.files[0];
    if (file) {
      setOriginalFile(file);
      setOriginalUrl(URL.createObjectURL(file));
      setOriginalSize(file.size / 1024 / 1024); // MB
      setCompressedUrl('');
      setCompressedSize(0);
      setShowSizeWarning(false);
    }
  };
  
  const handleValueChange = (e) => {
    const { name, value } = e.target;
    setOptions(prev => ({ ...prev, [name]: value }));
  };

  const handleCompress = async () => {
    if (!originalFile) {
      alert('請先選擇一個檔案');
      return;
    }

    setIsProcessing(true);
    setCompressedUrl('');
    setCompressedSize(0);
    setShowSizeWarning(false);

    const compressionOptions = {
      maxSizeMB: Number(options.maxSizeMB),
      useWebWorker: true,
      fileType: options.fileType,
    };

    try {
      console.log("Compression options:", compressionOptions);
      const compressedFile = await imageCompression(originalFile, compressionOptions);
      
      setCompressedUrl(URL.createObjectURL(compressedFile));
      setCompressedSize(compressedFile.size / 1024 / 1024); // MB

      if (compressedFile.size > originalFile.size) {
        setShowSizeWarning(true);
      }

    } catch (error) {
      console.error('壓縮失敗:', error);
      alert(`壓縮失敗: ${error.message}`);
    } finally {
      setIsProcessing(false);
    }
  };
  
  const getOutputExtension = () => {
    return options.fileType === 'image/png' ? 'png' : 'jpg';
  }

  return (
    <div style={{ padding: '20px' }}>
      <h2>圖片轉檔與壓縮</h2>
      <input type="file" accept="image/jpeg,image/png,image/webp" onChange={handleFileChange} />

      {originalUrl && (
        <div style={{ marginTop: '20px', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }}>
          <div>
            <h3>原始圖片</h3>
            <img src={originalUrl} alt="Original" style={{ maxWidth: '100%', border: '1px solid #ccc' }} />
            <p>檔案大小: {originalSize.toFixed(3)} MB</p>
          </div>
          <div>
            <h3>預覽與設定</h3>
            <div style={{ marginBottom: '15px' }}>
              <label>
                目標檔案類型:
                <select name="fileType" value={options.fileType} onChange={handleValueChange} style={{ marginLeft: '10px' }}>
                  <option value="image/jpeg">JPG</option>
                  <option value="image/png">PNG</option>
                </select>
              </label>
            </div>
            <div style={{ marginBottom: '15px' }}>
              <label>
                最大檔案大小 (MB):
                <input
                  type="number"
                  name="maxSizeMB"
                  value={options.maxSizeMB}
                  onChange={handleValueChange}
                  style={{ marginLeft: '10px', width: '80px' }}
                  step="0.1"
                  min="0.1"
                />
              </label>
            </div>
            <button onClick={handleCompress} disabled={isProcessing}>
              {isProcessing ? '處理中...' : '開始壓縮'}
            </button>
            
            {compressedUrl && (
              <div style={{ marginTop: '20px' }}>
                <h3>壓縮/轉檔結果</h3>
                {showSizeWarning && (
                  <div style={{ padding: '10px', marginBottom: '10px', border: '1px solid #f0ad4e', backgroundColor: '#fcf8e3', color: '#8a6d3b', borderRadius: '4px' }}>
                    <strong>注意：</strong> 轉檔後的檔案大小比原始檔案大。這通常發生在將高壓縮率的 JPG 轉為無損的 PNG 格式時。
                  </div>
                )}
                <img src={compressedUrl} alt="Compressed" style={{ maxWidth: '100%', border: '1px solid #ccc' }} />
                <p>檔案大小: {compressedSize.toFixed(3)} MB ({((originalSize - compressedSize) / originalSize * 100).toFixed(1)}% 減少)</p>
                <a href={compressedUrl} download={`compressed_image.${getOutputExtension()}`}>
                  <button>下載圖片</button>
                </a>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};


// --- Tool 4: PDF Tool ---

const PdfTool = () => {
  const [files, setFiles] = useState([]); // Now stores {file, name, pageCount, id}
  const [mode, setMode] = useState('merge'); // merge, split, extract
  const [pageRange, setPageRange] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const sortableListRef = useRef(null);
  const fileInputRef = useRef(null);

  useEffect(() => {
    let sortableInstance = null;
    if (mode === 'merge' && sortableListRef.current) {
      sortableInstance = Sortable.create(sortableListRef.current, {
        animation: 150,
        handle: '.handle',
        onEnd: (evt) => {
          const { oldIndex, newIndex } = evt;
          setFiles(currentFiles => {
            const reorderedFiles = [...currentFiles];
            const [movedItem] = reorderedFiles.splice(oldIndex, 1);
            reorderedFiles.splice(newIndex, 0, movedItem);
            return reorderedFiles;
          });
        },
      });
    }
    return () => {
      if (sortableInstance) {
        sortableInstance.destroy();
      }
    };
  }, [mode, files]);

  const handleFileChange = async (e) => {
    const selectedFiles = Array.from(e.target.files);
    if (selectedFiles.length === 0) return;

    setIsProcessing(true);
    
    const filesWithInfo = [];
    for (const file of selectedFiles) {
        try {
            const pdfBytes = await file.arrayBuffer();
            const pdf = await PDFDocument.load(pdfBytes, { ignoreEncryption: true });
            filesWithInfo.push({
                file,
                name: file.name,
                pageCount: pdf.getPageCount(),
                id: `${file.name}-${file.lastModified}-${file.size}`
            });
        } catch(err) {
            alert(`無法讀取檔案 ${file.name}。它可能已損壞或受密碼保護。`);
            console.error(err);
        }
    }

    if (mode === 'merge') {
      setFiles(currentFiles => [...currentFiles, ...filesWithInfo]);
    } else {
      setFiles(filesWithInfo);
    }
    
    setIsProcessing(false);
    if(fileInputRef.current) fileInputRef.current.value = null;
  };

  const handleProcess = async () => {
    if (files.length === 0) {
      alert('請先選擇 PDF 檔案');
      return;
    }
    setIsProcessing(true);

    try {
      if (mode === 'merge') await mergePdfs();
      else if (mode === 'split') await splitPdf();
      else if (mode === 'extract') await extractPages();
    } catch (error) {
      alert(`處理失敗: ${error.message}`);
      console.error(error);
    } finally {
      setIsProcessing(false);
    }
  };

  const mergePdfs = async () => {
    if (files.length < 2) {
      alert('請至少選擇兩個 PDF 檔案來合併。');
      return;
    }
    const mergedPdf = await PDFDocument.create();
    for (const fileInfo of files) {
      const pdfBytes = await fileInfo.file.arrayBuffer();
      const pdf = await PDFDocument.load(pdfBytes);
      const copiedPages = await mergedPdf.copyPages(pdf, pdf.getPageIndices());
      copiedPages.forEach((page) => mergedPdf.addPage(page));
    }
    const mergedPdfBytes = await mergedPdf.save();
    downloadPdf(mergedPdfBytes, 'merged.pdf');
  };

  const splitPdf = async () => {
    if (files.length !== 1) {
      alert('切割功能一次只能處理一個檔案');
      return;
    }
    const pdfBytes = await files[0].file.arrayBuffer();
    const pdf = await PDFDocument.load(pdfBytes);
    const pageCount = pdf.getPageCount();

    for (let i = 0; i < pageCount; i++) {
      const newPdf = await PDFDocument.create();
      const [copiedPage] = await newPdf.copyPages(pdf, [i]);
      newPdf.addPage(copiedPage);
      const newPdfBytes = await newPdf.save();
      downloadPdf(newPdfBytes, `${files[0].name.replace(/\.pdf$/, '')}_page_${i + 1}.pdf`);
    }
  };

  const extractPages = async () => {
    if (files.length !== 1) { alert('提取功能一次只能處理一個檔案'); return; }
    if (!pageRange) { alert('請輸入要提取的頁碼範圍'); return; }
    
    const indices = parsePageRange(pageRange, files[0].pageCount);
    if (!indices.length) { alert('頁碼格式不正確或超出範圍。請使用如：1, 3-5, 8 的格式'); return; }

    const pdfBytes = await files[0].file.arrayBuffer();
    const pdf = await PDFDocument.load(pdfBytes);
    const newPdf = await PDFDocument.create();
    const copiedPages = await newPdf.copyPages(pdf, indices);
    copiedPages.forEach((page) => newPdf.addPage(page));

    const newPdfBytes = await newPdf.save();
    downloadPdf(newPdfBytes, 'extracted_pages.pdf');
  };
  
  const parsePageRange = (rangeStr, maxPage) => {
      const indices = new Set();
      const parts = rangeStr.replace(/\s/g, '').split(',');
      for (const part of parts) {
          if (part.includes('-')) {
              let [start, end] = part.split('-').map(Number);
              if(start > end) [start, end] = [end, start];
              for (let i = start; i <= end; i++) {
                  if(i > 0 && i <= maxPage) indices.add(i - 1);
              }
          } else {
              const pageNum = Number(part);
              if(pageNum > 0 && pageNum <= maxPage) indices.add(pageNum - 1);
          }
      }
      return Array.from(indices).sort((a,b)=>a-b);
  }

  const downloadPdf = (bytes, filename) => {
    const blob = new Blob([bytes], { type: 'application/pdf' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const removeFile = (id) => {
      setFiles(currentFiles => currentFiles.filter(f => f.id !== id));
  }

  return (
    <div style={{ padding: '20px' }}>
      <h2>PDF 工具</h2>
      <div style={{ marginBottom: '15px' }}>
        <label>
          選擇模式:
          <select value={mode} onChange={(e) => { setMode(e.target.value); setFiles([]); }} style={{ marginLeft: '10px' }}>
            <option value="merge">合併 PDF</option>
            <option value="split">切割 PDF (所有頁面)</option>
            <option value="extract">提取特定頁面</option>
          </select>
        </label>
      </div>
      
      <div style={{ marginBottom: '15px' }}>
          <input type="file" ref={fileInputRef} accept=".pdf" multiple={mode === 'merge'} onChange={handleFileChange} />
      </div>

      { /* PDF List for Merging */ }
      {mode === 'merge' && files.length > 0 && (
        <div style={{border: '1px solid #ccc', borderRadius: '5px', padding: '10px'}}>
            <h4>待合併檔案 (可拖曳排序)</h4>
            <ul ref={sortableListRef} style={{listStyle: 'none', padding: 0}}>
                {files.map(f => (
                    <li key={f.id} data-id={f.id} style={{display: 'flex', alignItems: 'center', padding: '8px', border: '1px solid #eee', marginBottom: '5px', backgroundColor: 'white'}}>
                        <span className="handle" style={{cursor: 'grab', marginRight: '10px', fontSize: '18px'}}>&#x2630;</span>
                        <span style={{flexGrow: 1}}>{f.name} ({f.pageCount} 頁)</span>
                        <button onClick={() => removeFile(f.id)} style={{border: 'none', background: 'transparent', color: 'red', cursor: 'pointer', fontSize: '16px'}}>&#x2716;</button>
                    </li>
                ))}
            </ul>
             <button onClick={() => setFiles([])} style={{marginTop: '10px'}}>全部清除</button>
        </div>
      )}

      { /* File Info for Split/Extract */ }
      {(mode === 'split' || mode === 'extract') && files.length > 0 && (
          <p>已選擇檔案: <strong>{files[0].name}</strong> (共 {files[0].pageCount} 頁)</p>
      )}

      {mode === 'extract' && (
        <div style={{ marginBottom: '15px', marginTop: '10px' }}>
          <label>
            頁碼:
            <input 
              type="text" 
              value={pageRange} 
              onChange={(e) => setPageRange(e.target.value)} 
              placeholder="例如: 1, 3-5, 8" 
              style={{ marginLeft: '10px', width: '200px' }}
            />
          </label>
        </div>
      )}
      
      <button onClick={handleProcess} disabled={isProcessing || files.length === 0} style={{marginTop: '10px'}}>
        {isProcessing ? '處理中...' : `開始${mode === 'merge' ? '合併' : mode === 'split' ? '切割' : '提取'}`}
      </button>
      
      <div style={{ marginTop: '20px', fontSize: '14px', color: '#555' }}>
          <h4>使用說明:</h4>
          <ul>
              <li><b>合併 PDF:</b> 選擇或拖入多個 PDF 檔案，在列表中拖曳排序後，點擊「開始合併」。</li>
              <li><b>切割 PDF:</b> 選擇一個 PDF 檔案，工具會將每一頁都存成一個獨立的 PDF 檔案。</li>
              <li><b>提取特定頁面:</b> 選擇一個 PDF 檔案，並在頁碼欄位中輸入您想要的頁面。例如: "1, 3-5, 8" 會提取第 1, 3, 4, 5, 8 頁。</li>
          </ul>
      </div>

    </div>
  );
};


export default DocumentImageTools;
