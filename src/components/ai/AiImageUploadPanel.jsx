import React, { useRef } from 'react';
import { motion } from 'framer-motion';
import { ImagePlus, Trash2, RefreshCw, Sparkles, X } from 'lucide-react';

/**
 * Image-Based Part Identification Panel (Frontend UI Flow + Demo Notice)
 * Allows upload, preview, replace, remove, notes entry, and submit.
 */
export default function AiImageUploadPanel({
  imageData,
  notes,
  onNotesChange,
  onSelectFile,
  onRemoveImage,
  onSubmitImage,
  onClose,
}) {
  const fileInputRef = useRef(null);

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      onSelectFile({
        file,
        fileName: file.name,
        fileSize: `${Math.max(1, Math.round(file.size / 1024))} KB`,
        previewUrl: reader.result,
      });
    };
    reader.readAsDataURL(file);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 8 }}
      transition={{ duration: 0.25 }}
      className="rounded-2xl bg-[#14213D] border border-[#AEBBCB]/30 p-4 text-white shadow-lg space-y-3"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ImagePlus className="w-4 h-4 text-[#C92A2A]" />
          <span className="text-xs font-heading font-bold">Visual Part Identification</span>
          <span className="px-2 py-0.5 rounded bg-[#252D3A] border border-[#AEBBCB]/25 text-[10px] font-mono text-[#C5A46D]">
            DEMO UI FLOW
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1 rounded-lg text-[#AEBBCB] hover:text-white hover:bg-[#252D3A] transition-colors"
          aria-label="Close image panel"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleFileChange}
        className="hidden"
      />

      {!imageData ? (
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="w-full py-6 px-4 rounded-xl border-2 border-dashed border-[#AEBBCB]/35 hover:border-[#C92A2A]/70 bg-[#0E172B]/70 hover:bg-[#0E172B] flex flex-col items-center justify-center gap-2 transition-all cursor-pointer"
        >
          <div className="w-10 h-10 rounded-xl bg-[#252D3A] text-[#C92A2A] flex items-center justify-center">
            <ImagePlus className="w-5 h-5" />
          </div>
          <div className="text-center">
            <p className="text-xs font-semibold text-white">Click to upload spare part photo</p>
            <p className="text-[11px] text-[#AEBBCB] mt-0.5">
              PNG, JPG or WEBP • Simulated identification response until Vision API integration
            </p>
          </div>
        </button>
      ) : (
        <div className="flex flex-col sm:flex-row gap-3.5 items-start bg-[#0E172B] p-3 rounded-xl border border-[#252D3A]">
          <img
            src={imageData.previewUrl}
            alt={imageData.fileName}
            className="w-full sm:w-28 h-28 rounded-xl object-cover border border-[#AEBBCB]/25 shrink-0"
          />
          <div className="flex-1 w-full space-y-2">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-mono text-white truncate max-w-[200px]" title={imageData.fileName}>
                {imageData.fileName}
              </span>
              <span className="text-[10px] font-mono text-[#AEBBCB]">{imageData.fileSize}</span>
            </div>

            <input
              type="text"
              value={notes}
              onChange={(e) => onNotesChange(e.target.value)}
              placeholder="Optional note (e.g. brake pad, clutch plate, Toyota Axio 2015)..."
              className="w-full rounded-lg bg-[#14213D] border border-[#AEBBCB]/25 focus:border-[#C92A2A] px-3 py-1.5 text-xs text-white placeholder:text-[#AEBBCB]/55 focus:outline-none"
            />

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-2.5 py-1 rounded-lg bg-[#252D3A] hover:bg-[#323C4D] text-[#AEBBCB] hover:text-white text-[11px] font-medium flex items-center gap-1 transition-colors"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>Replace</span>
                </button>
                <button
                  type="button"
                  onClick={onRemoveImage}
                  className="px-2.5 py-1 rounded-lg bg-[#252D3A] hover:bg-rose-900/50 text-rose-300 text-[11px] font-medium flex items-center gap-1 transition-colors"
                >
                  <Trash2 className="w-3 h-3" />
                  <span>Remove</span>
                </button>
              </div>

              <button
                type="button"
                onClick={onSubmitImage}
                className="px-3.5 py-1.5 rounded-lg bg-[#C92A2A] hover:bg-[#A91F1F] text-white text-xs font-semibold flex items-center gap-1.5 transition-all shadow-sm"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Identify Part (Demo)</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </motion.div>
  );
}
