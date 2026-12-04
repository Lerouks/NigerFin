'use client';

import { useEditor, EditorContent, Node, mergeAttributes } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Underline from '@tiptap/extension-underline';
import Link from '@tiptap/extension-link';
import { Table } from '@tiptap/extension-table';
import { TableRow } from '@tiptap/extension-table-row';
import { TableCell } from '@tiptap/extension-table-cell';
import { TableHeader } from '@tiptap/extension-table-header';
import Highlight from '@tiptap/extension-highlight';
import Placeholder from '@tiptap/extension-placeholder';
import { useCallback, useRef, useState } from 'react';
import {
  Bold, Italic, Underline as UnderlineIcon, Strikethrough, Highlighter,
  Heading2, Heading3, List, ListOrdered, Quote, Minus, Link as LinkIcon,
  Image as ImageIcon, Table as TableIcon, Type, Loader2, X,
} from 'lucide-react';

// ─── Custom Extensions ───────────────────────────────────────────────────────

// Key Figure block: <div data-type="key-figure" data-value="..." data-label="...">
const KeyFigure = Node.create({
  name: 'keyFigure',
  group: 'block',
  atom: true,
  addAttributes() {
    return {
      value: { default: '' },
      label: { default: '' },
    };
  },
  parseHTML() {
    return [{ tag: 'div[data-type="key-figure"]' }];
  },
  renderHTML({ HTMLAttributes }) {
    return ['div', mergeAttributes(HTMLAttributes, { 'data-type': 'key-figure' }),
      ['span', { class: 'key-figure-value' }, HTMLAttributes.value || ''],
      ['span', { class: 'key-figure-label' }, HTMLAttributes.label || ''],
    ];
  },
  addNodeView() {
    return ({ node, getPos, editor }) => {
      const dom = document.createElement('div');
      dom.classList.add('key-figure-node');
      dom.contentEditable = 'false';

      const valueEl = document.createElement('div');
      valueEl.classList.add('kf-value');
      valueEl.textContent = node.attrs.value || 'Chiffre';
      valueEl.contentEditable = 'true';
      valueEl.addEventListener('blur', () => {
        if (typeof getPos === 'function') {
          editor.chain().focus().command(({ tr }) => {
            tr.setNodeMarkup(getPos()!, undefined, { ...node.attrs, value: valueEl.textContent || '' });
            return true;
          }).run();
        }
      });

      const labelEl = document.createElement('div');
      labelEl.classList.add('kf-label');
      labelEl.textContent = node.attrs.label || 'Label';
      labelEl.contentEditable = 'true';
      labelEl.addEventListener('blur', () => {
        if (typeof getPos === 'function') {
          editor.chain().focus().command(({ tr }) => {
            tr.setNodeMarkup(getPos()!, undefined, { ...node.attrs, label: labelEl.textContent || '' });
            return true;
          }).run();
        }
      });

      dom.appendChild(valueEl);
      dom.appendChild(labelEl);

      return { dom };
    };
  },
});

// "À retenir" callout block
const Callout = Node.create({
  name: 'callout',
  group: 'block',
  content: 'block+',
  parseHTML() {
    return [{ tag: 'div[data-type="callout"]' }];
  },
  renderHTML({ HTMLAttributes }) {
    return ['div', mergeAttributes(HTMLAttributes, { 'data-type': 'callout' }), 0];
  },
});

// Image with caption and credit
// Le crédit (« source ») est obligatoire pour publier (voir lib/credits-photos).
// HTML : <figure data-type="image" data-source="AFP"><img><figcaption>
// <span class="legende-photo">…</span><span class="credit-photo">AFP</span></figcaption>.
// Les attributs se relisent depuis ce HTML : avant, rouvrir un article perdait
// l'adresse, le texte alternatif et la légende de ses photos.
// Une photo collée seule (<img> copiée d'une page web) devient elle aussi une
// photo avec légende et crédit : sans ce cadre, elle échappait au crédit.
const imageDe = (el: HTMLElement) => (el.tagName === 'IMG' ? el : el.querySelector('img'));

const FigureImage = Node.create({
  name: 'figureImage',
  group: 'block',
  atom: true,
  addAttributes() {
    return {
      src: { default: '', parseHTML: (el: HTMLElement) => imageDe(el)?.getAttribute('src') ?? '' },
      alt: { default: '', parseHTML: (el: HTMLElement) => imageDe(el)?.getAttribute('alt') ?? '' },
      caption: {
        default: '',
        parseHTML: (el: HTMLElement) =>
          (el.querySelector('.legende-photo') ?? (el.querySelector('.credit-photo') ? null : el.querySelector('figcaption')))?.textContent?.trim() ?? '',
      },
      source: {
        default: '',
        parseHTML: (el: HTMLElement) => el.getAttribute('data-source') ?? el.querySelector('.credit-photo')?.textContent?.trim() ?? '',
      },
    };
  },
  parseHTML() {
    return [{ tag: 'figure[data-type="image"]' }, { tag: 'img[src]' }];
  },
  renderHTML({ HTMLAttributes }) {
    const legende = String(HTMLAttributes.caption || '').trim();
    const source = String(HTMLAttributes.source || '').trim();
    const textes: [string, Record<string, string>, string][] = [];
    if (legende) textes.push(['span', { class: 'legende-photo' }, legende]);
    if (source) textes.push(['span', { class: 'credit-photo' }, source]);
    return ['figure', mergeAttributes({ 'data-type': 'image' }, source ? { 'data-source': source } : {}),
      ['img', { src: HTMLAttributes.src, alt: HTMLAttributes.alt || '' }],
      ...(textes.length ? [['figcaption', {}, ...textes]] : []),
    ];
  },
  addNodeView() {
    return ({ node, getPos, editor }) => {
      const dom = document.createElement('figure');
      dom.classList.add('figure-image-node');
      dom.contentEditable = 'false';

      const img = document.createElement('img');
      img.src = node.attrs.src;
      img.alt = node.attrs.alt || '';

      const caption = document.createElement('figcaption');
      caption.textContent = node.attrs.caption || '';
      caption.contentEditable = 'true';
      caption.dataset.placeholder = 'Légende de la photo (facultative)';

      const credit = document.createElement('input');
      credit.type = 'text';
      credit.value = node.attrs.source || '';
      credit.placeholder = 'Crédit de la photo, obligatoire pour publier (ex. Reuters, AFP, DR)';
      credit.setAttribute('aria-label', 'Crédit de la photo');
      credit.className = 'credit-photo-saisie';

      // La légende et le crédit s'écrivent dans l'article à chaque frappe, sans
      // rendre la main à l'éditeur. Avant, quitter la légende y remettait le
      // curseur, la photo sélectionnée : le crédit tapé ensuite la remplaçait.
      const enregistrer = (champs: { caption?: string; source?: string }) => {
        const pos = typeof getPos === 'function' ? getPos() : undefined;
        if (typeof pos !== 'number') return;
        const actuel = editor.state.doc.nodeAt(pos);
        if (!actuel || actuel.type.name !== 'figureImage') return;
        if (Object.entries(champs).every(([cle, valeur]) => actuel.attrs[cle] === valeur)) return;
        editor.view.dispatch(editor.state.tr.setNodeMarkup(pos, undefined, { ...actuel.attrs, ...champs }));
      };
      const lireLegende = () => enregistrer({ caption: (caption.textContent ?? '').trim() });
      const lireCredit = () => enregistrer({ source: credit.value.trim() });
      caption.addEventListener('input', lireLegende);
      caption.addEventListener('blur', lireLegende);
      caption.addEventListener('keydown', (event) => {
        // Une légende tient sur une ligne : Entrée ne la coupe pas.
        if (event.key === 'Enter') event.preventDefault();
        // Tout sélectionner reste dans la légende : Safari prenait tout
        // l'article, et la frappe suivante l'effaçait.
        if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'a') {
          event.preventDefault();
          const plage = document.createRange();
          plage.selectNodeContents(caption);
          const selection = window.getSelection();
          selection?.removeAllRanges();
          selection?.addRange(plage);
        }
      });
      credit.addEventListener('input', lireCredit);
      credit.addEventListener('change', lireCredit);
      // Entrée dans le crédit ne fait rien d'autre que valider ce qui est tapé.
      credit.addEventListener('keydown', (event) => {
        if (event.key === 'Enter') event.preventDefault();
      });

      dom.appendChild(img);
      dom.appendChild(caption);
      dom.appendChild(credit);
      return {
        dom,
        // La légende et le crédit se tapent au clavier : l'éditeur les laisse faire.
        stopEvent: (event: Event) => {
          const cible = event.target as HTMLElement | null;
          return !!cible && (cible === credit || caption.contains(cible));
        },
        ignoreMutation: () => true,
        // Le même cadre reste en place quand la légende ou le crédit changent :
        // recréé, il perdait le champ où l'on venait de cliquer. Un champ en
        // cours de frappe n'est jamais réécrit.
        update: (suivant) => {
          if (suivant.type !== node.type) return false;
          if (img.getAttribute('src') !== suivant.attrs.src) img.src = suivant.attrs.src;
          img.alt = suivant.attrs.alt || '';
          if (document.activeElement !== caption) caption.textContent = suivant.attrs.caption || '';
          if (document.activeElement !== credit) credit.value = suivant.attrs.source || '';
          return true;
        },
      };
    };
  },
});

// ─── Toolbar Button ──────────────────────────────────────────────────────────

function ToolbarButton({
  onClick, active, disabled, title, children
}: {
  onClick: () => void; active?: boolean; disabled?: boolean; title: string; children: React.ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={title}
      className={`p-1.5 rounded transition-colors ${
        active ? 'bg-[#111] text-white' : 'text-gray-600 hover:bg-gray-100'
      } ${disabled ? 'opacity-30 cursor-not-allowed' : ''}`}
    >
      {children}
    </button>
  );
}

function ToolbarDivider() {
  return <div className="w-px h-6 bg-gray-200 mx-1" />;
}

// ─── Main Editor Component ──────────────────────────────────────────────────

interface RichTextEditorProps {
  content: string;
  onChange: (html: string) => void;
  onImageUpload?: (file: File) => Promise<string>;
}

export function RichTextEditor({ content, onChange, onImageUpload }: RichTextEditorProps) {
  const [uploading, setUploading] = useState(false);
  const [showLinkInput, setShowLinkInput] = useState(false);
  const [linkUrl, setLinkUrl] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3] },
      }),
      Underline,
      Highlight.configure({ multicolor: false }),
      Link.configure({
        openOnClick: false,
        HTMLAttributes: { rel: 'noopener noreferrer', target: '_blank' },
      }),
      FigureImage,
      Table.configure({ resizable: false }),
      TableRow,
      TableCell,
      TableHeader,
      KeyFigure,
      Callout,
      Placeholder.configure({
        placeholder: 'Commencez à rédiger votre article...',
      }),
    ],
    content,
    onUpdate: ({ editor }) => {
      onChange(editor.getHTML());
    },
    editorProps: {
      attributes: {
        class: 'rich-editor-content',
      },
    },
  });

  const handleImageUpload = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !onImageUpload || !editor) return;
    setUploading(true);
    try {
      const url = await onImageUpload(file);
      editor.chain().focus().insertContent({
        type: 'figureImage',
        attrs: { src: url, alt: '', caption: '' },
      }).run();
    } catch {
      // handled externally
    }
    setUploading(false);
    if (fileInputRef.current) fileInputRef.current.value = '';
  }, [editor, onImageUpload]);

  const handleSetLink = useCallback(() => {
    if (!editor) return;
    if (!linkUrl) {
      editor.chain().focus().unsetLink().run();
    } else {
      editor.chain().focus().extendMarkRange('link').setLink({ href: linkUrl }).run();
    }
    setShowLinkInput(false);
    setLinkUrl('');
  }, [editor, linkUrl]);

  const insertKeyFigure = useCallback(() => {
    if (!editor) return;
    editor.chain().focus().insertContent({
      type: 'keyFigure',
      attrs: { value: '4,2 Mds FCFA', label: 'Chiffre clé' },
    }).run();
  }, [editor]);

  const insertCallout = useCallback(() => {
    if (!editor) return;
    editor.chain().focus().insertContent({
      type: 'callout',
      content: [
        { type: 'heading', attrs: { level: 3 }, content: [{ type: 'text', text: 'À retenir' }] },
        { type: 'bulletList', content: [
          { type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Point clé 1' }] }] },
          { type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Point clé 2' }] }] },
        ]},
      ],
    }).run();
  }, [editor]);

  const insertTable = useCallback(() => {
    if (!editor) return;
    editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run();
  }, [editor]);

  if (!editor) return null;

  return (
    <div className="border border-black/8 rounded-lg overflow-hidden bg-white">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-0.5 px-2 py-1.5 border-b border-black/6 bg-gray-50/80">
        {/* Structure */}
        <ToolbarButton onClick={() => editor.chain().focus().setParagraph().run()} active={editor.isActive('paragraph')} title="Paragraphe">
          <Type className="w-4 h-4" />
        </ToolbarButton>
        <ToolbarButton onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()} active={editor.isActive('heading', { level: 2 })} title="Titre H2">
          <Heading2 className="w-4 h-4" />
        </ToolbarButton>
        <ToolbarButton onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()} active={editor.isActive('heading', { level: 3 })} title="Titre H3">
          <Heading3 className="w-4 h-4" />
        </ToolbarButton>
        <ToolbarButton onClick={() => editor.chain().focus().toggleBlockquote().run()} active={editor.isActive('blockquote')} title="Citation">
          <Quote className="w-4 h-4" />
        </ToolbarButton>

        <ToolbarDivider />

        {/* Formatting */}
        <ToolbarButton onClick={() => editor.chain().focus().toggleBold().run()} active={editor.isActive('bold')} title="Gras">
          <Bold className="w-4 h-4" />
        </ToolbarButton>
        <ToolbarButton onClick={() => editor.chain().focus().toggleItalic().run()} active={editor.isActive('italic')} title="Italique">
          <Italic className="w-4 h-4" />
        </ToolbarButton>
        <ToolbarButton onClick={() => editor.chain().focus().toggleUnderline().run()} active={editor.isActive('underline')} title="Souligné">
          <UnderlineIcon className="w-4 h-4" />
        </ToolbarButton>
        <ToolbarButton onClick={() => editor.chain().focus().toggleStrike().run()} active={editor.isActive('strike')} title="Barré">
          <Strikethrough className="w-4 h-4" />
        </ToolbarButton>
        <ToolbarButton onClick={() => editor.chain().focus().toggleHighlight().run()} active={editor.isActive('highlight')} title="Mise en exergue">
          <Highlighter className="w-4 h-4" />
        </ToolbarButton>

        <ToolbarDivider />

        {/* Lists */}
        <ToolbarButton onClick={() => editor.chain().focus().toggleBulletList().run()} active={editor.isActive('bulletList')} title="Liste à puces">
          <List className="w-4 h-4" />
        </ToolbarButton>
        <ToolbarButton onClick={() => editor.chain().focus().toggleOrderedList().run()} active={editor.isActive('orderedList')} title="Liste numérotée">
          <ListOrdered className="w-4 h-4" />
        </ToolbarButton>

        <ToolbarDivider />

        {/* Media & enrichment */}
        <ToolbarButton onClick={() => { setShowLinkInput(!showLinkInput); setLinkUrl(editor.getAttributes('link').href || ''); }} active={editor.isActive('link')} title="Lien">
          <LinkIcon className="w-4 h-4" />
        </ToolbarButton>
        <ToolbarButton onClick={() => fileInputRef.current?.click()} disabled={uploading} title="Image avec légende">
          {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <ImageIcon className="w-4 h-4" />}
        </ToolbarButton>
        <ToolbarButton onClick={insertTable} title="Tableau">
          <TableIcon className="w-4 h-4" />
        </ToolbarButton>

        <ToolbarDivider />

        {/* Financial data blocks */}
        <ToolbarButton onClick={insertKeyFigure} title="Chiffre clé">
          <span className="text-[11px] font-bold px-0.5">#</span>
        </ToolbarButton>
        <ToolbarButton onClick={insertCallout} title="Encadré À retenir">
          <span className="text-[11px] font-bold px-0.5">!</span>
        </ToolbarButton>
        <ToolbarButton onClick={() => editor.chain().focus().setHorizontalRule().run()} title="Séparateur">
          <Minus className="w-4 h-4" />
        </ToolbarButton>
      </div>

      {/* Link input popup */}
      {showLinkInput && (
        <div className="flex items-center gap-2 px-3 py-2 border-b border-black/6 bg-blue-50/50">
          <input
            type="url"
            value={linkUrl}
            onChange={(e) => setLinkUrl(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); handleSetLink(); } }}
            placeholder="https://..."
            className="flex-1 px-3 py-1.5 border border-black/8 rounded-sm text-sm focus:outline-hidden focus:ring-2 focus:ring-black bg-white"
            autoFocus
          />
          <button onClick={handleSetLink} className="px-3 py-1.5 bg-[#111] text-white rounded-sm text-[12px]">
            Appliquer
          </button>
          {editor.isActive('link') && (
            <button onClick={() => { editor.chain().focus().unsetLink().run(); setShowLinkInput(false); }} className="px-3 py-1.5 bg-red-100 text-red-700 rounded-sm text-[12px]">
              Retirer
            </button>
          )}
          <button onClick={() => setShowLinkInput(false)} className="p-1 text-gray-500 hover:text-gray-600">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Hidden file input */}
      <input ref={fileInputRef} type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />

      {/* Editor content */}
      <EditorContent editor={editor} className="rich-editor-wrapper" />

    </div>
  );
}
