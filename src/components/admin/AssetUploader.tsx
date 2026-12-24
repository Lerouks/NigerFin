'use client';

import { useState, useRef } from 'react';
import { Upload, Loader2, Image as ImageIcon, X } from 'lucide-react';
import { phraseDuServeur } from '@/app/admin/lib/appel-admin';
import { ACCEPT_IMAGES, IMAGE_TROP_LOURDE, TEXTE_FORMATS, preparerImage } from './envoi-image';

export interface AssetUploaderProps {
  value?: string;
  onChange: (url: string | undefined) => void;
  label?: string;
}

/**
 * Drag-and-drop or click-to-upload for newsletter images.
 * Posts to /api/admin/newsletter/upload-asset, returns public URL.
 */
export function AssetUploader({ value, onChange, label }: AssetUploaderProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);

  async function upload(file: File) {
    setError(null);
    setUploading(true);
    try {
      // Réduite dans le navigateur si besoin : au-delà de 4 Mo, Vercel coupe l'envoi.
      const preparee = await preparerImage(file);
      if (!preparee.ok) {
        setError(preparee.message);
        return;
      }
      const formData = new FormData();
      formData.append('file', preparee.fichier);
      const res = await fetch('/api/admin/newsletter/upload-asset', {
        method: 'POST',
        body: formData,
      });
      const json = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
      if (!res.ok || !json.url) {
        // La phrase du serveur passe le même filtre que dans tout l'admin :
        // jamais de message anglais ou technique à l'écran.
        setError(
          (typeof json.error === 'string' ? phraseDuServeur(json.error) : null)
            ?? (res.status === 413 ? IMAGE_TROP_LOURDE : `L’image n’a pas pu être envoyée (erreur ${res.status}). Réessayez.`),
        );
        return;
      }
      onChange(json.url);
    } catch {
      setError('Connexion impossible. Vérifiez le réseau, puis réessayez.');
    } finally {
      setUploading(false);
    }
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    // Vidé pour qu'un même fichier, choisi à nouveau après un échec, reparte.
    e.target.value = '';
    if (f) upload(f);
  }

  function handleDrop(e: React.DragEvent<HTMLButtonElement>) {
    e.preventDefault();
    setDragActive(false);
    const f = e.dataTransfer.files?.[0];
    if (f) upload(f);
  }

  return (
    <div>
      {label ? <label className="block text-xs font-semibold uppercase tracking-wider text-foreground/60 mb-1.5">{label}</label> : null}
      {value ? (
        <div className="relative inline-block max-w-xs rounded-md border border-foreground/10 overflow-hidden bg-white">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={value}
            alt={label ? `Aperçu\u00a0: ${label}` : 'Aperçu de l’image envoyée'}
            className="block max-h-48 w-auto"
          />
          <button
            type="button"
            onClick={() => onChange(undefined)}
            className="group/retirer absolute right-0 top-0 inline-flex h-11 w-11 items-center justify-center"
            aria-label="Retirer l’image"
          >
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-foreground/80 text-white transition group-hover/retirer:bg-foreground">
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
          </button>
        </div>
      ) : (
        <>
        <button
          type="button"
          disabled={uploading}
          onDragEnter={(e) => { e.preventDefault(); setDragActive(true); }}
          onDragOver={(e) => { e.preventDefault(); setDragActive(true); }}
          onDragLeave={() => setDragActive(false)}
          onDrop={handleDrop}
          onClick={() => inputRef.current?.click()}
          className={`group flex w-full text-left cursor-pointer items-center gap-3 rounded-md border-2 border-dashed bg-white px-4 py-3 transition disabled:cursor-wait ${
            dragActive ? 'border-gold bg-gold/5' : 'border-foreground/15 hover:border-foreground/30'
          }`}
        >
          {uploading ? (
            <Loader2 className="h-5 w-5 animate-spin text-foreground/50" aria-hidden="true" />
          ) : (
            <Upload className="h-5 w-5 text-foreground/50" aria-hidden="true" />
          )}
          <span className="flex-1 min-w-0 block">
            <span className="block text-sm text-foreground">
              {uploading ? 'Envoi en cours…' : 'Choisir ou glisser une image'}
            </span>
            <span className="block text-xs text-foreground/55">{TEXTE_FORMATS}</span>
          </span>
          <ImageIcon className="h-4 w-4 text-foreground/30 group-hover:text-foreground/50" aria-hidden="true" />
        </button>
        <input
          ref={inputRef}
          type="file"
          accept={ACCEPT_IMAGES}
          onChange={handleFileChange}
          className="sr-only"
          tabIndex={-1}
          aria-hidden="true"
        />
        </>
      )}
      {error ? <p role="alert" className="mt-1 text-xs text-red-700">{error}</p> : null}
    </div>
  );
}
