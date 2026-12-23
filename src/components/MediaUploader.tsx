import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  Film,
  Play,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { SAMPLE_MEDIA_LIBRARY } from '../data/seedData';
import {
  isCloudVideoReady,
  uploadMediaFileWithCloudSupport,
} from '../services/storage';
import { MediaAttachment, MediaCloudConfig } from '../types';

interface MediaUploaderProps {
  mediaList: MediaAttachment[];
  onChange: (media: MediaAttachment[]) => void;
  stage: 'dano' | 'reparacion';
  mediaConfig?: MediaCloudConfig;
  label?: string;
  subtitle?: string;
}

export const MediaUploader: React.FC<MediaUploaderProps> = ({
  mediaList,
  onChange,
  stage,
  mediaConfig,
  label = 'Evidencia Fotográfica',
  subtitle = 'Sube o toma fotografías del daño o de la zona reparada',
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [previewVideoUrl, setPreviewVideoUrl] = useState<string | null>(null);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [uploadWarning, setUploadWarning] = useState<string | null>(null);
  const videoReady = isCloudVideoReady(mediaConfig);

  const handleFilesSelected = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setUploadWarning(null);
    const added: MediaAttachment[] = [];
    try {
      for (const file of Array.from(files)) {
        const isVideo =
          file.type.startsWith('video/') ||
          /\.(mp4|webm|mov|avi)$/i.test(file.name);
        if (isVideo) {
          setUploadProgress(5);
        }
        const result = await uploadMediaFileWithCloudSupport(
          file,
          stage,
          (pct) => setUploadProgress(pct),
          mediaConfig
        );
        if (result.warning) {
          setUploadWarning(result.warning);
        }
        if (result.rejected || !result.url) {
          continue;
        }
        added.push({
          id: `med-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
          type: isVideo ? 'video' : 'image',
          url: result.url,
          fileName: file.name,
          caption: isVideo
            ? `Video grabado (${(file.size / (1024 * 1024)).toFixed(1)} MB)`
            : 'Foto adjunta en campo',
          timestamp: new Date().toISOString(),
          stage,
        });
      }

      if (added.length > 0) {
        onChange([...mediaList, ...added].slice(0, 4));
      }
    } finally {
      setUploadProgress(null);
      if (inputRef.current) {
        inputRef.current.value = '';
      }
    }
  };

  const handleAddSample = (sample: {
    title: string;
    type: 'image' | 'video';
    url: string;
  }) => {
    const item: MediaAttachment = {
      id: `sample-${Date.now()}-${Math.random().toString(36).substring(2, 5)}`,
      type: sample.type,
      url: sample.url,
      fileName: sample.title,
      caption: `Muestra agrícola: ${sample.title}`,
      timestamp: new Date().toISOString(),
      stage,
    };
    onChange([...mediaList, item].slice(0, 4));
  };

  const handleRemove = (id: string) => {
    onChange(mediaList.filter((item) => item.id !== id));
  };

  const handleCaptionChange = (id: string, caption: string) => {
    onChange(
      mediaList.map((item) => (item.id === id ? { ...item, caption } : item))
    );
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div>
          <label className="block text-xs font-bold text-slate-700">
            {label}
          </label>
          <p className="text-xs text-slate-600">{subtitle}</p>
        </div>
        <span className="text-xs font-semibold text-slate-500 tabular-nums shrink-0">
          {mediaList.length}/4 adjunto(s)
        </span>
      </div>

      <div
        onClick={() => uploadProgress === null && inputRef.current?.click()}
        className="border-2 border-dashed border-slate-300 hover:border-[#213182] rounded-xl p-4 sm:p-6 text-center bg-slate-50/70 hover:bg-[#EEF1FA]/50 cursor-pointer transition-all group"
      >
        <input
          ref={inputRef}
          type="file"
          accept={videoReady ? 'image/*,video/*' : 'image/*'}
          multiple
          className="hidden"
          onChange={handleFilesSelected}
        />
        <div className="flex flex-col items-center justify-center gap-2">
          <div className="flex items-center gap-2 p-2.5 rounded-full bg-white shadow-2xs group-hover:scale-105 transition-transform text-[#46922B]">
            <Camera className="w-5 h-5" />
            {videoReady && (
              <>
                <span className="text-xs font-bold text-slate-300">/</span>
                <Film className="w-5 h-5 text-[#213182]" />
              </>
            )}
          </div>
          <div>
            <p className="text-sm font-bold text-slate-800">
              {uploadProgress !== null
                ? `Subiendo video a Cloudinary (${uploadProgress}%)...`
                : videoReady
                ? 'Toca para tomar foto o seleccionar video'
                : 'Toca para tomar o subir fotografía'}
            </p>
            <p className="text-xs text-slate-600 mt-0.5">
              {videoReady
                ? 'Fotos (JPG, PNG, WEBP) y Videos hasta 50 MB (MP4, MOV, WEBM)'
                : 'Modo Solo Fotos activo en la nube (JPG, PNG, WEBP) · Sin costo'}
            </p>
          </div>
          {uploadProgress !== null ? (
            <div className="w-48 h-2 rounded-full bg-slate-200 overflow-hidden mt-1">
              <div
                className="h-full bg-[#213182] transition-all"
                style={{ width: `${uploadProgress}%` }}
              />
            </div>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#213182] mt-1">
              <Upload className="w-3.5 h-3.5" />
              Subir desde dispositivo
            </span>
          )}
        </div>
      </div>

      {uploadWarning && (
        <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
          <span>{uploadWarning}</span>
        </div>
      )}

      <div className="bg-slate-100/80 rounded-lg p-2.5 border border-slate-200">
        <span className="text-[11px] font-bold text-slate-600 flex items-center gap-1 mb-1.5">
          <Sparkles className="w-3 h-3 text-[#46922B]" />
          {videoReady
            ? '¿Deseas adjuntar una muestra fotográfica o video agrícola de prueba?'
            : '¿Deseas adjuntar una muestra fotográfica agrícola de prueba?'}
        </span>
        <div className="flex flex-wrap gap-1.5">
          {SAMPLE_MEDIA_LIBRARY.filter((sample) =>
            videoReady ? true : sample.type === 'image'
          ).map((sample, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => handleAddSample(sample)}
              className="text-[11px] font-medium bg-white hover:bg-[#EDF7E8] text-slate-700 hover:text-[#33701D] border border-slate-300 px-2.5 py-1 rounded-md transition-colors flex items-center gap-1 shadow-2xs cursor-pointer"
            >
              {sample.type === 'video' ? (
                <Film className="w-3 h-3 text-[#213182]" />
              ) : (
                <Camera className="w-3 h-3 text-[#46922B]" />
              )}
              <span>+ {sample.title}</span>
            </button>
          ))}
        </div>
      </div>

      {mediaList.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-3">
          {mediaList.map((item) => (
            <div
              key={item.id}
              className="relative rounded-xl border border-slate-200 bg-white p-2 flex gap-3 items-start shadow-2xs group"
            >
              <div className="relative w-24 h-20 bg-slate-900 rounded-lg overflow-hidden shrink-0 flex items-center justify-center">
                {item.type === 'video' ? (
                  <div
                    onClick={() => setPreviewVideoUrl(item.url)}
                    className="w-full h-full cursor-pointer relative flex items-center justify-center bg-slate-900"
                  >
                    <video
                      src={item.url}
                      className="w-full h-full object-cover opacity-70"
                    />
                    <div className="absolute inset-0 flex items-center justify-center">
                      <div className="w-8 h-8 rounded-full bg-white/90 text-slate-900 flex items-center justify-center shadow-md group-hover:scale-110 transition-transform">
                        <Play className="w-4 h-4 fill-slate-900 ml-0.5" />
                      </div>
                    </div>
                    <span className="absolute bottom-1 right-1 bg-black/80 text-white text-[9px] font-bold px-1 rounded">
                      VIDEO
                    </span>
                  </div>
                ) : (
                  <img
                    src={item.url}
                    alt={item.caption || 'Adjunto'}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                )}
              </div>

              <div className="flex-1 min-w-0 pr-6">
                <div className="flex items-center gap-1.5 mb-1">
                  <span
                    className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                      item.type === 'video'
                        ? 'bg-[#EEF1FA] text-[#213182]'
                        : 'bg-[#EDF7E8] text-[#33701D]'
                    }`}
                  >
                    {item.type === 'video' ? 'Video Grabado' : 'Fotografía'}
                  </span>
                  <span className="text-[10px] text-slate-400 tabular-nums">
                    {new Date(item.timestamp).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>
                <input
                  type="text"
                  value={item.caption || ''}
                  onChange={(e) => handleCaptionChange(item.id, e.target.value)}
                  placeholder="Añadir nota explicativa..."
                  className="w-full text-xs text-slate-800 border-b border-slate-200 focus:border-[#213182] focus:outline-hidden py-0.5 bg-transparent"
                />
                <p className="text-[10px] text-slate-400 truncate mt-1">
                  {item.fileName || 'Archivo multimedia'}
                </p>
              </div>

              <button
                type="button"
                onClick={() => handleRemove(item.id)}
                className="absolute top-2 right-2 text-slate-400 hover:text-rose-600 p-1 rounded-md hover:bg-slate-100 transition-colors cursor-pointer"
                title="Eliminar adjunto"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}

      {previewVideoUrl && (
        <div
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
          onClick={() => setPreviewVideoUrl(null)}
        >
          <div
            className="bg-black rounded-2xl overflow-hidden max-w-2xl w-full relative"
            onClick={(e) => e.stopPropagation()}
          >
            <video
              src={previewVideoUrl}
              controls
              autoPlay
              className="w-full max-h-[75vh] object-contain"
            />
            <div className="p-3 bg-slate-900 flex justify-between items-center text-white">
              <span className="text-xs font-semibold">
                Reproduciendo evidencia en video
              </span>
              <button
                type="button"
                onClick={() => setPreviewVideoUrl(null)}
                className="px-3 py-1 bg-slate-800 hover:bg-slate-700 text-xs font-bold rounded-lg cursor-pointer"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
