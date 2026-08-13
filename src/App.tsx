import { useState, useCallback, useRef, useEffect } from 'react';
import Cropper from 'react-easy-crop';
import { Upload, Download, Share, RefreshCcw } from 'lucide-react';
// @ts-ignore
import heic2any from 'heic2any';
import { getCroppedImg } from './cropImage';
import { toPng } from 'html-to-image';

const BUILDER_TITLES = [
  "Pixel Wizard", "AI Alchemist", "Waveform Wizard", "Latency Whisperer",
  "Sandbox Sovereign", "Creative Coder", "Code Explorer", "Server Ninja",
  "Full-Stack Wave Rider", "Logic Lord", "Database Dynamo"
];

// Reusable Palm Tree SVG
const PalmTree = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 100 100" fill="currentColor" className={className}>
    <path d="M48,95 C45,75 42,55 45,35 C46,30 49,25 50,30 C51,50 53,70 52,95 Z" />
    <path d="M45,35 C30,20 15,10 5,15 C10,25 25,35 40,38 Z" />
    <path d="M50,30 C65,15 80,5 90,10 C85,20 70,30 55,33 Z" />
    <path d="M40,38 C20,35 5,45 0,55 C15,50 30,45 42,42 Z" />
    <path d="M55,33 C75,30 90,40 95,50 C80,45 65,40 53,37 Z" />
    <circle cx="43" cy="38" r="4" fill="#6B4423" />
    <circle cx="53" cy="35" r="4" fill="#6B4423" />
  </svg>
);

export default function App() {
  const [imageSrc, setImageSrc] = useState<string | null>(null);
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [croppedAreaPixels, setCroppedAreaPixels] = useState(null);
  const [error, setError] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  
  // ID Card Fields
  const [name, setName] = useState("");
  const [stack, setStack] = useState("");
  const [title, setTitle] = useState("Builder");
  const [finalImageObjUrl, setFinalImageObjUrl] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const idCardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (stack.length > 2) {
      const randomTitle = BUILDER_TITLES[stack.length % BUILDER_TITLES.length];
      setTitle(randomTitle);
    }
  }, [stack]);

  // Cleanup object urls to prevent memory leaks
  useEffect(() => {
    return () => {
      if (finalImageObjUrl) URL.revokeObjectURL(finalImageObjUrl);
    }
  }, [finalImageObjUrl]);

  const handleUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setError(null);
    setIsProcessing(true);
    try {
      if (file.size > 20 * 1024 * 1024) throw new Error("File is too large.");
      
      let processFile: Blob = file;
      if (file.type === 'image/heic' || file.name.toLowerCase().endsWith('.heic')) {
        const convertedBlob = await heic2any({ blob: file, toType: 'image/jpeg' });
        processFile = Array.isArray(convertedBlob) ? convertedBlob[0] : convertedBlob;
      }

      const reader = new FileReader();
      reader.onload = () => {
        setImageSrc(reader.result as string);
        setIsProcessing(false);
      };
      reader.readAsDataURL(processFile);
    } catch (err: any) {
      setError(err.message || "Failed to process image.");
      setIsProcessing(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const onCropComplete = useCallback((_croppedArea: any, croppedAreaPixels: any) => {
    setCroppedAreaPixels(croppedAreaPixels);
  }, []);

  const handleReset = () => {
    setImageSrc(null);
    setCrop({ x: 0, y: 0 });
    setZoom(1);
    setName("");
    setStack("");
    setError(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const generateCardImage = async (): Promise<Blob | null> => {
    if (!imageSrc || !croppedAreaPixels || !idCardRef.current) return null;
    setIsProcessing(true);
    try {
      // 1. Get raw cropped photo
      const photoBlob = await getCroppedImg(imageSrc, croppedAreaPixels);
      if (!photoBlob) throw new Error("Failed to crop");
      
      const photoUrl = URL.createObjectURL(photoBlob);
      setFinalImageObjUrl(photoUrl);

      // Wait a tick for React to render the image in the hidden ID card
      await new Promise(r => setTimeout(r, 100));

      // 2. Snapshot the DOM
      const dataUrl = await toPng(idCardRef.current, {
        quality: 1,
        pixelRatio: 1, // keeping it manageable but high res (1080x1350 is base)
        style: { transform: 'scale(1)', transformOrigin: 'top left' }
      });
      
      // Convert dataURL to Blob
      const res = await fetch(dataUrl);
      const blob = await res.blob();
      setIsProcessing(false);
      return blob;
    } catch (e) {
      console.error(e);
      setError("Failed to generate image");
      setIsProcessing(false);
      return null;
    }
  };

  const handleExport = async () => {
    const blob = await generateCardImage();
    if (blob) {
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'hhgoa_builder_card.png';
      a.click();
      URL.revokeObjectURL(url);
    }
  };

  const handleShare = async () => {
    setIsProcessing(true);
    const blob = await generateCardImage();
    if (blob) {
      const file = new File([blob], 'hhgoa_builder_card.png', { type: 'image/png' });
      const shareData = { title: 'HH Goa 2026', text: `I'm locking in as a ${title || 'Builder'} at HH Goa! #FrameInGoa`, files: [file] };
      
      // Native Mobile Share
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share(shareData);
        setIsProcessing(false);
        return;
      }

      // Desktop / Web Fallback (ImgBB Upload -> Vercel Serverless Function -> Twitter Intent)
      const apiKey = import.meta.env.VITE_IMGBB_API_KEY;
      if (apiKey) {
        try {
          const formData = new FormData();
          formData.append('image', file);
          const response = await fetch(`https://api.imgbb.com/1/upload?key=${apiKey}`, {
            method: 'POST',
            body: formData,
          });
          const data = await response.json();
          if (data.success) {
            const imgUrl = data.data.url;
            // The production URL of the deployed Vercel app
            const appUrl = window.location.origin;
            const shareUrl = `${appUrl}/api/share?img=${encodeURIComponent(imgUrl)}&title=${encodeURIComponent(title || 'Builder')}`;
            const tweetText = `I'm locking in as a ${title || 'Builder'} at HH Goa! #FrameInGoa\n\n${shareUrl}`;
            window.open(`https://twitter.com/intent/tweet?text=${encodeURIComponent(tweetText)}`, '_blank');
            setIsProcessing(false);
            return;
          }
        } catch (e) {
          console.error("ImgBB upload failed", e);
        }
      }

      // Ultimate Fallback: Just trigger export and standard tweet if API key is missing or upload fails
      handleExport();
      window.open(`https://twitter.com/intent/tweet?text=I'm%20locking%20in%20as%20a%20${encodeURIComponent(title || 'Builder')}%20at%20HH%20Goa!%20%23FrameInGoa`, '_blank');
    }
    setIsProcessing(false);
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-4 bg-[#F5F0E6]">
      <div className="max-w-xl w-full bg-white rounded-2xl shadow-xl overflow-hidden p-6 text-center border-t-8 border-[#1A4D2E] relative z-10">
        <h1 className="text-4xl font-bold font-outfit text-[#1A4D2E] mb-2 uppercase">Builder Pass</h1>
        <p className="text-gray-500 mb-6 font-medium">Generate your official Hacker House Goa 2026 ID.</p>

        {error && <div className="bg-red-50 text-red-600 p-3 rounded-lg mb-4 text-sm font-medium border border-red-100">{error}</div>}

        {!imageSrc ? (
          <div className="border-2 border-dashed border-[#1A4D2E]/40 rounded-xl p-10 cursor-pointer hover:bg-green-50 transition-colors group" onClick={() => fileInputRef.current?.click()}>
            <Upload className="w-12 h-12 text-[#1A4D2E] mx-auto mb-4 group-hover:scale-110 transition-transform" />
            <p className="text-[#1A4D2E] font-bold text-lg">Upload your photo to start</p>
            <p className="text-gray-400 text-xs mt-2">JPG, PNG, or HEIC up to 20MB</p>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="grid grid-cols-2 gap-4 text-left">
              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase mb-1">Name</label>
                <input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="John Doe" className="w-full border-2 border-gray-200 rounded-lg p-2 focus:border-[#1A4D2E] focus:ring-0 outline-none font-medium" />
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase mb-1">Stack / Role</label>
                <input type="text" value={stack} onChange={(e) => setStack(e.target.value)} placeholder="React & Node.js" className="w-full border-2 border-gray-200 rounded-lg p-2 focus:border-[#1A4D2E] focus:ring-0 outline-none font-medium" />
              </div>
            </div>
            <div className="text-left">
              <label className="block text-xs font-bold text-gray-700 uppercase mb-1">Fancy Builder Title</label>
              <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Waveform Wizard" className="w-full border-2 border-gray-200 rounded-lg p-2 focus:border-[#1A4D2E] focus:ring-0 outline-none font-medium" />
            </div>

            <div className="relative w-full aspect-square bg-gray-100 rounded-xl overflow-hidden shadow-inner ring-4 ring-[#1A4D2E]/20">
              <Cropper
                image={imageSrc} crop={crop} zoom={zoom} aspect={1} cropShape="round" showGrid={false}
                onCropChange={setCrop} onCropComplete={onCropComplete} onZoomChange={setZoom}
              />
            </div>

            <div className="flex items-center gap-4 bg-gray-50 p-3 rounded-xl border border-gray-100">
              <span className="text-xs text-[#1A4D2E] font-bold uppercase tracking-wider">Zoom</span>
              <input type="range" value={zoom} min={1} max={3} step={0.1} onChange={(e) => setZoom(Number(e.target.value))} className="w-full accent-[#1A4D2E] cursor-pointer" />
            </div>

            {isProcessing && <div className="text-orange-500 font-bold animate-pulse text-sm">Generating ID Card...</div>}

            <div className="grid grid-cols-2 gap-3">
              <button onClick={handleReset} className="flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-gray-200 text-gray-800 font-bold hover:bg-gray-300 transition-colors">
                <RefreshCcw className="w-5 h-5" /> Start Over
              </button>
              <button onClick={handleExport} disabled={isProcessing} className="flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-[#1A4D2E] text-white font-bold hover:bg-[#11331f] transition-colors disabled:opacity-50">
                <Download className="w-5 h-5" /> Export ID
              </button>
            </div>
            
            <button onClick={handleShare} disabled={isProcessing} className="w-full flex items-center justify-center gap-2 py-4 px-4 rounded-xl bg-gradient-to-r from-black to-gray-800 text-white font-bold hover:shadow-lg hover:-translate-y-0.5 transition-all uppercase tracking-wider disabled:opacity-50">
              <Share className="w-5 h-5" /> Share to X
            </button>
          </div>
        )}
        <input type="file" ref={fileInputRef} onChange={handleUpload} accept="image/jpeg,image/png,image/heic,image/heif" className="hidden" />
      </div>

      {/* HIDDEN ID CARD FOR DOM-TO-IMAGE */}
      <div className="fixed -left-[9999px] top-0 pointer-events-none">
        <div 
          ref={idCardRef}
          className="relative overflow-hidden flex flex-col pt-12 pb-0"
          style={{ width: '1080px', height: '1350px', backgroundColor: '#0c5c36' }}
        >
          {/* Header */}
          <div className="w-full flex flex-col items-center px-10 z-20">
            <div className="w-full flex justify-end px-4 mb-2">
               <span className="text-[#FFDE00] font-black text-2xl tracking-[4px]" style={{ fontFamily: "'Space Mono', monospace" }}>
                 BUILDER PASS
               </span>
            </div>
            
            <div className="relative flex items-center justify-center w-full mt-2">
              <h1 
                className="text-[#FFDE00] font-bold tracking-tighter m-0 leading-none flex items-center justify-center w-full whitespace-nowrap"
                style={{ fontFamily: "'Playfair Display', serif", fontSize: '135px', transform: 'scaleY(1.3)' }}
              >
                <span className="mr-3">HACKER</span>
                <span 
                  className="absolute text-[#FF007F] font-bold" 
                  style={{ 
                    fontFamily: "sans-serif", 
                    fontSize: '85px', 
                    transform: 'rotate(-5deg) scaleY(0.8)',
                    WebkitTextStroke: '2px #FFDE00',
                    top: '25px',
                    zIndex: 10
                  }}
                >
                  गोवा
                </span>
                <span className="ml-3">HOUSE</span>
              </h1>
            </div>
            
            <div className="flex items-center justify-between w-full mt-10 px-8">
              <span className="text-[#FFDE00] font-bold text-xl uppercase tracking-widest" style={{ fontFamily: "'Space Mono', monospace" }}>
                GOA, INDIA &nbsp;&middot;&nbsp; 28 - 31 OCT 2026
              </span>
              <span className="text-[#FFDE00] font-bold text-xl uppercase tracking-widest" style={{ fontFamily: "'Space Mono', monospace" }}>
                2:47 PM STUDIO
              </span>
            </div>
          </div>

          {/* Photo Slot and Side Decorations */}
          <div className="relative mt-8 mb-4 flex justify-center items-center z-20 w-full px-4">
            
            {/* LEFT SIDE DECORATIONS (Filling the empty space) */}
            <div className="absolute left-6 flex flex-col items-center gap-6 opacity-80 z-10">
               {/* Decorative Barcode */}
               <div className="flex gap-1 h-32 items-end opacity-60">
                 <div className="w-1.5 h-full bg-[#FFDE00]"></div>
                 <div className="w-1 h-24 bg-[#FFDE00]"></div>
                 <div className="w-2.5 h-32 bg-[#FFDE00]"></div>
                 <div className="w-1 h-16 bg-[#FFDE00]"></div>
                 <div className="w-1.5 h-28 bg-[#FFDE00]"></div>
                 <div className="w-3 h-32 bg-[#FFDE00]"></div>
                 <div className="w-1 h-20 bg-[#FFDE00]"></div>
                 <div className="w-2 h-full bg-[#FFDE00]"></div>
               </div>
               {/* Vertical Text */}
               <div className="origin-top-left -rotate-90 translate-y-40 translate-x-4">
                 <span className="text-[#FFDE00] font-bold text-lg tracking-[8px] uppercase whitespace-nowrap" style={{ fontFamily: "'Space Mono', monospace" }}>
                   ID: HH-26-001
                 </span>
               </div>
               <PalmTree className="w-28 h-28 text-[#FFDE00] opacity-20 -rotate-12 mt-16" />
            </div>

            {/* THE PHOTO */}
            <div className="relative w-[480px] h-[480px] bg-[#F5F0E6] rounded-[40px] border-[10px] border-[#FFDE00] p-3 shadow-[0_20px_50px_rgba(0,0,0,0.5)] flex items-center justify-center overflow-hidden z-20">
              {finalImageObjUrl ? (
                <img src={finalImageObjUrl} alt="Cropped user" className="w-full h-full object-cover rounded-[24px]" />
              ) : (
                <div className="w-full h-full bg-[#0c5c36]/20 rounded-[24px]"></div>
              )}
              <div className="absolute top-4 left-4 w-4 h-4 rounded-full bg-[#FF007F]"></div>
              <div className="absolute top-4 right-4 w-4 h-4 rounded-full bg-[#FF007F]"></div>
              <div className="absolute bottom-4 left-4 w-4 h-4 rounded-full bg-[#FF007F]"></div>
              <div className="absolute bottom-4 right-4 w-4 h-4 rounded-full bg-[#FF007F]"></div>
            </div>

            {/* RIGHT SIDE DECORATIONS (Filling the empty space) */}
            <div className="absolute right-6 flex flex-col items-center gap-8 opacity-80 z-10">
               {/* Circular Stamp */}
               <div className="relative w-28 h-28 border-4 border-[#FFDE00] rounded-full flex items-center justify-center opacity-60">
                 <div className="absolute w-24 h-24 border border-dashed border-[#FFDE00] rounded-full"></div>
                 <span className="text-[#FFDE00] font-bold text-center leading-tight tracking-widest text-xs" style={{ fontFamily: "'Space Mono', monospace" }}>
                   OPEN<br/>TRIALS
                 </span>
               </div>
               
               {/* Palm Trees */}
               <PalmTree className="w-36 h-36 text-[#FFDE00] opacity-20 scale-x-[-1] rotate-12" />
               <PalmTree className="w-20 h-20 text-[#FF007F] opacity-40 scale-x-[-1] -rotate-6 -mt-8" />
            </div>

          </div>

          {/* Details */}
          <div className="text-center z-10 flex flex-col items-center bg-[#F5F0E6] mx-8 pt-6 rounded-t-[40px] shadow-[0_-10px_40px_rgba(0,0,0,0.3)] flex-grow relative overflow-hidden">
            
            {/* Side Decorations to make it look "full" */}
            <PalmTree className="absolute top-20 -left-16 w-64 h-64 text-[#0c5c36] opacity-10 rotate-12 z-0" />
            <PalmTree className="absolute top-40 -right-16 w-64 h-64 text-[#0c5c36] opacity-10 scale-x-[-1] -rotate-12 z-0" />
            <PalmTree className="absolute top-96 -left-10 w-48 h-48 text-[#0c5c36] opacity-10 rotate-[20deg] z-0" />
            <PalmTree className="absolute top-80 -right-10 w-48 h-48 text-[#0c5c36] opacity-10 scale-x-[-1] -rotate-[20deg] z-0" />

            <h2 className="text-[#0c5c36] font-black text-6xl uppercase max-w-[800px] leading-tight truncate px-8 tracking-wide z-20" style={{ fontFamily: "'Space Mono', monospace" }}>
              {name || "YOUR NAME"}
            </h2>
            
            <p className="text-gray-900 font-bold text-xl tracking-[4px] uppercase mt-1 max-w-[800px] truncate z-20" style={{ fontFamily: "'Space Mono', monospace" }}>
              {stack || "YOUR STACK OR ROLE"}
            </p>

            {/* Builder Title Ribbon */}
            <div className="mt-6 relative z-20">
              <svg className="absolute -left-12 top-0 w-[600px] h-[60px]" viewBox="0 0 600 60" preserveAspectRatio="none">
                <path d="M20,0 L580,0 L600,30 L580,60 L20,60 L0,30 Z" fill="#FFDE00"/>
              </svg>
              <div className="relative z-10 flex items-center justify-center h-[60px] px-16 min-w-[500px]">
                 <span className="text-[#0c5c36] font-bold text-2xl uppercase tracking-widest" style={{ fontFamily: "'Space Mono', monospace" }}>
                   {title || "BUILDER"}
                 </span>
              </div>
            </div>

            {/* Bottom Scenery (Using official illustration, scaled down to prevent overlap) */}
            <div 
              className="absolute bottom-0 left-0 w-full h-[350px] z-10 flex flex-col justify-end items-center pointer-events-none"
              style={{
                backgroundImage: 'url(/beach-bg.png)',
                backgroundSize: 'cover',
                backgroundPosition: 'center 80%',
                backgroundRepeat: 'no-repeat'
              }}
            >
              {/* Gradient fade to blend top of image with the cream background */}
              <div className="absolute top-0 left-0 w-full h-32 bg-gradient-to-b from-[#F5F0E6] via-[#F5F0E6]/80 to-transparent"></div>
              
              {/* FrameInGoa Tag - Shifted up slightly to be highly visible */}
              <div className="relative z-20 mb-8">
                <div className="bg-[#FF007F] text-[#FFDE00] px-12 py-3 shadow-[8px_8px_0px_rgba(12,92,54,1)] transform -rotate-2 border-4 border-[#0c5c36]">
                  <span className="font-black text-3xl uppercase tracking-[6px]" style={{ fontFamily: "'Playfair Display', serif", WebkitTextStroke: '1px #0c5c36' }}>
                    #FRAMEINGOA
                  </span>
                </div>
              </div>
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}
