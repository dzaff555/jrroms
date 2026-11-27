'use client';

import React, { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { Check, ImagePlus, X } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { MAX_PROFILE_BACKGROUND_LENGTH } from '@/lib/profile/background';

const Cropper = dynamic(() => import('react-easy-crop'), { ssr: false });

const BACKGROUND_ASPECT = 1920 / 500;
const MAX_SOURCE_SIZE = 4 * 1024 * 1024;
const OUTPUT_WIDTHS = [3840, 3200, 2560, 1920];
const OUTPUT_QUALITIES = [0.96, 0.92, 0.88];

interface CropArea {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface ProfileBackgroundUploadProps {
  error: string;
  onChange: (background: string) => void;
  onError: (error: string) => void;
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') {
        reject(new Error('Hasil background tidak dapat dibaca.'));
        return;
      }
      resolve(reader.result);
    };
    reader.onerror = () => reject(new Error('Hasil background tidak dapat dibaca.'));
    reader.readAsDataURL(blob);
  });
}

async function createCroppedBackground(source: string, area: CropArea): Promise<string> {
  const image = new Image();
  const imageLoaded = new Promise<void>((resolve, reject) => {
    image.onload = () => resolve();
    image.onerror = () => reject(new Error('Gambar background tidak dapat dibuka.'));
  });
  image.src = source;
  await imageLoaded;

  for (const maxWidth of OUTPUT_WIDTHS) {
    const scale = Math.min(1, maxWidth / area.width);
    const width = Math.max(1, Math.round(area.width * scale));
    const height = Math.max(1, Math.round(area.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;

    const context = canvas.getContext('2d');
    if (!context) throw new Error('Browser tidak dapat memproses gambar background.');
    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = 'high';
    context.drawImage(image, area.x, area.y, area.width, area.height, 0, 0, width, height);

    for (const quality of OUTPUT_QUALITIES) {
      const blob = await new Promise<Blob | null>((resolve) => {
        canvas.toBlob(resolve, 'image/webp', quality);
      });
      if (!blob) throw new Error('Hasil crop background tidak dapat dibuat.');

      const dataUrlLength = `data:${blob.type};base64,`.length + Math.ceil(blob.size / 3) * 4;
      if (dataUrlLength <= MAX_PROFILE_BACKGROUND_LENGTH) {
        return blobToDataUrl(blob);
      }
    }
  }

  throw new Error('Hasil crop masih terlalu besar. Coba pilih area yang lebih kecil.');
}

export function ProfileBackgroundUpload({
  error,
  onChange,
  onError,
}: ProfileBackgroundUploadProps) {
  const [cropSource, setCropSource] = useState('');
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [croppedArea, setCroppedArea] = useState<CropArea | null>(null);
  const [isApplying, setIsApplying] = useState(false);

  useEffect(() => {
    return () => {
      if (cropSource) URL.revokeObjectURL(cropSource);
    };
  }, [cropSource]);

  const closeCropper = () => {
    setCropSource('');
    setCroppedArea(null);
  };

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.currentTarget.value = '';
    if (!file) return;

    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      onError('Pilih gambar berformat JPG, PNG, atau WebP.');
      return;
    }
    if (file.size > MAX_SOURCE_SIZE) {
      onError('Ukuran gambar background maksimal 4MB.');
      return;
    }

    onError('');
    setCrop({ x: 0, y: 0 });
    setZoom(1);
    setCroppedArea(null);
    setCropSource(URL.createObjectURL(file));
  };

  const handleApply = async () => {
    if (!cropSource || !croppedArea) return;
    setIsApplying(true);
    onError('');
    try {
      onChange(await createCroppedBackground(cropSource, croppedArea));
      closeCropper();
    } catch (cropFailure: unknown) {
      onError(cropFailure instanceof Error ? cropFailure.message : 'Background tidak dapat diproses.');
    } finally {
      setIsApplying(false);
    }
  };

  return (
    <>
      <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-white/30 bg-slate-950/35 px-3 py-2 text-xs font-semibold text-white backdrop-blur-sm transition hover:bg-slate-950/55">
        <ImagePlus className="h-4 w-4" />
        Ganti Background
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="sr-only"
          aria-label="Pilih gambar background profil"
          onChange={handleFileChange}
        />
      </label>

      <Modal
        isOpen={Boolean(cropSource)}
        onClose={closeCropper}
        title="Atur Background Profil"
        description="Geser dan perbesar gambar. Area potong mengikuti rasio cover profil."
        maxWidth="2xl"
        animation="none"
        scrollable
        portal
      >
        <div className="space-y-4">
          <div
            className="relative mx-auto h-[min(50dvh,320px)] min-h-[180px] w-full overflow-hidden rounded-xl bg-slate-950"
            onContextMenu={(event) => event.preventDefault()}
            onDragStart={(event) => event.preventDefault()}
          >
            {cropSource && (
              <Cropper
                image={cropSource}
                crop={crop}
                zoom={zoom}
                rotation={0}
                aspect={BACKGROUND_ASPECT}
                minZoom={1}
                maxZoom={4}
                cropShape="rect"
                zoomSpeed={1}
                onCropChange={setCrop}
                onZoomChange={setZoom}
                onCropComplete={(_area, areaPixels) => setCroppedArea(areaPixels)}
                showGrid
                restrictPosition
                style={{}}
                classes={{}}
                mediaProps={{}}
                cropperProps={{}}
                keyboardStep={5}
              />
            )}
          </div>
          <label className="block space-y-2 text-xs font-semibold text-slate-700">
            Perbesar
            <input
              type="range"
              min="1"
              max="4"
              step="0.05"
              value={zoom}
              onChange={(event) => setZoom(Number(event.target.value))}
              className="w-full accent-blue-600"
            />
          </label>
          {error && <p className="text-xs font-medium text-rose-600">{error}</p>}
          <p className="text-xs text-slate-500">
            Gambar asli maksimal 4MB. Hasil crop disimpan dengan kualitas tinggi dan batas penyimpanan 2MB.
          </p>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={closeCropper}
              icon={<X className="h-4 w-4" />}
            >
              Batal
            </Button>
            <Button
              type="button"
              variant="primary"
              onClick={handleApply}
              isLoading={isApplying}
              loadingText="Memproses..."
              disabled={!croppedArea}
              icon={<Check className="h-4 w-4" />}
            >
              Gunakan Background
            </Button>
          </div>
        </div>
      </Modal>
    </>
  );
}
