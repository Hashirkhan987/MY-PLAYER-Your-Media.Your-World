import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FolderPlus,
  Info,
  Keyboard,
  ListPlus,
  Plus,
  X,
  XCircle,
} from 'lucide-react';
import type { MediaItem, Playlist, ToastNotification } from '../types/media';

/* ---------------- Toast Stack ---------------- */
interface ToastStackProps {
  toasts: ToastNotification[];
  onDismiss: (id: string) => void;
}

export const ToastStack: React.FC<ToastStackProps> = ({ toasts, onDismiss }) => {
  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed top-4 right-4 z-[80] flex flex-col gap-2 max-w-sm w-[calc(100vw-2rem)] pointer-events-none"
      aria-live="polite"
    >
      {toasts.map((toast) => {
        const icon =
          toast.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
          ) : toast.type === 'warning' ? (
            <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
          ) : toast.type === 'error' ? (
            <XCircle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
          ) : (
            <Info className="w-4 h-4 text-blue-500 shrink-0 mt-0.5" />
          );

        return (
          <div
            key={toast.id}
            className="pointer-events-auto flex items-start gap-3 p-3.5 rounded-xl bg-white/95 dark:bg-[#0E1424]/95 backdrop-blur-xl border border-slate-200 dark:border-white/10 shadow-xl text-slate-900 dark:text-slate-100"
          >
            {icon}
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium leading-snug">{toast.title}</p>
              {toast.description && (
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5 leading-relaxed">
                  {toast.description}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              aria-label="Dismiss notification"
              className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
};

/* ---------------- Confirmation Dialog ---------------- */
interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  destructive = false,
  onConfirm,
  onCancel,
}) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
    >
      <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#0D1221] border border-slate-200 dark:border-white/10 p-6 shadow-2xl">
        <h3 id="confirm-dialog-title" className="text-lg font-display font-semibold text-slate-900 dark:text-white">
          {title}
        </h3>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
          {description}
        </p>
        <div className="mt-6 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 text-sm font-medium rounded-xl border border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5 transition-colors whitespace-nowrap"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`px-4 py-2 text-sm font-medium rounded-xl text-white transition-colors whitespace-nowrap ${
              destructive
                ? 'bg-rose-600 hover:bg-rose-500'
                : 'bg-blue-600 hover:bg-blue-500'
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};

/* ---------------- Create / Rename Playlist Modal ---------------- */
interface PlaylistFormModalProps {
  open: boolean;
  mode: 'create' | 'rename';
  initialName?: string;
  initialDescription?: string;
  onSubmit: (name: string, description: string) => void;
  onClose: () => void;
}

export const PlaylistFormModal: React.FC<PlaylistFormModalProps> = ({
  open,
  mode,
  initialName = '',
  initialDescription = '',
  onSubmit,
  onClose,
}) => {
  const [name, setName] = useState(initialName);
  const [description, setDescription] = useState(initialDescription);

  useEffect(() => {
    if (open) {
      setName(initialName);
      setDescription(initialDescription);
    }
  }, [open, initialName, initialDescription]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onSubmit(name.trim(), description.trim());
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md rounded-2xl bg-white dark:bg-[#0D1221] border border-slate-200 dark:border-white/10 p-6 shadow-2xl"
      >
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-display font-semibold text-slate-900 dark:text-white">
            {mode === 'create' ? 'Create Playlist' : 'Rename Playlist'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="mt-4 space-y-4">
          <div>
            <label
              htmlFor="playlist-name-input"
              className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5"
            >
              Playlist Name
            </label>
            <input
              id="playlist-name-input"
              type="text"
              autoFocus
              required
              maxLength={80}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Late Night Mix or Cinema Favorites"
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div>
            <label
              htmlFor="playlist-desc-input"
              className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5"
            >
              Description (optional)
            </label>
            <input
              id="playlist-desc-input"
              type="text"
              maxLength={160}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Short note about this collection"
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>

        <div className="mt-6 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium rounded-xl border border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5 transition-colors"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={!name.trim()}
            className="px-4 py-2 text-sm font-medium rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 hover:from-blue-500 hover:to-violet-500 disabled:opacity-40 text-white transition-all"
          >
            {mode === 'create' ? 'Create' : 'Save Changes'}
          </button>
        </div>
      </form>
    </div>
  );
};

/* ---------------- Add to Playlist Modal ---------------- */
interface AddToPlaylistModalProps {
  item: MediaItem | null;
  playlists: Playlist[];
  onAddToPlaylist: (playlistId: string, itemId: string) => void;
  onCreateAndAdd: (name: string, itemId: string) => void;
  onClose: () => void;
}

export const AddToPlaylistModal: React.FC<AddToPlaylistModalProps> = ({
  item,
  playlists,
  onAddToPlaylist,
  onCreateAndAdd,
  onClose,
}) => {
  const [newName, setNewName] = useState('');

  if (!item) return null;

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#0D1221] border border-slate-200 dark:border-white/10 p-6 shadow-2xl">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h3 className="text-lg font-display font-semibold text-slate-900 dark:text-white">
              Add to Playlist
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
              {item.title}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="mt-4 max-h-60 overflow-y-auto space-y-1.5 pr-1">
          {playlists.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400 py-4 text-center">
              No playlists created yet. Create one below.
            </p>
          ) : (
            playlists.map((pl) => {
              const alreadyIn = pl.itemIds.includes(item.id);
              return (
                <button
                  key={pl.id}
                  type="button"
                  disabled={alreadyIn}
                  onClick={() => {
                    onAddToPlaylist(pl.id, item.id);
                    onClose();
                  }}
                  className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/10 hover:bg-slate-100 dark:hover:bg-white/5 disabled:opacity-50 text-left transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <ListPlus className="w-4 h-4 text-blue-500 shrink-0" />
                    <span className="text-sm font-medium text-slate-900 dark:text-white truncate">
                      {pl.name}
                    </span>
                  </div>
                  <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums shrink-0 ml-2">
                    {alreadyIn ? 'Added' : `${pl.itemIds.length} tracks`}
                  </span>
                </button>
              );
            })
          )}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!newName.trim()) return;
            onCreateAndAdd(newName.trim(), item.id);
            setNewName('');
            onClose();
          }}
          className="mt-4 pt-4 border-t border-slate-200 dark:border-white/10 flex items-center gap-2"
        >
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="New playlist name..."
            className="flex-1 px-3 py-2 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <button
            type="submit"
            disabled={!newName.trim()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-40 text-white text-sm font-medium whitespace-nowrap transition-colors"
          >
            <Plus className="w-4 h-4" />
            Create
          </button>
        </form>
      </div>
    </div>
  );
};

/* ---------------- Keyboard Shortcuts Modal ---------------- */
interface ShortcutsModalProps {
  open: boolean;
  onClose: () => void;
}

export const KEYBOARD_SHORTCUTS = [
  { keys: ['Space', 'K'], action: 'Play or Pause playback' },
  { keys: ['←', 'J'], action: 'Seek backward 10 seconds' },
  { keys: ['→', 'L'], action: 'Seek forward 10 seconds' },
  { keys: ['↑', '↓'], action: 'Increase or decrease volume' },
  { keys: ['M'], action: 'Mute or unmute audio' },
  { keys: ['F'], action: 'Toggle fullscreen video' },
  { keys: ['P'], action: 'Toggle Picture-in-Picture' },
  { keys: ['C'], action: 'Toggle subtitles on or off' },
  { keys: ['[', ']'], action: 'Decrease or increase playback speed' },
  { keys: ['N', 'B'], action: 'Next or previous track in queue' },
  { keys: ['?'], action: 'Open keyboard shortcuts reference' },
];

export const ShortcutsModal: React.FC<ShortcutsModalProps> = ({ open, onClose }) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="shortcuts-title"
    >
      <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-[#0D1221] border border-slate-200 dark:border-white/10 p-6 shadow-2xl">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Keyboard className="w-5 h-5 text-blue-500" />
            <h3 id="shortcuts-title" className="text-lg font-display font-semibold text-slate-900 dark:text-white">
              Keyboard Shortcuts
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close shortcuts"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="mt-4 divide-y divide-slate-200 dark:divide-white/10 max-h-[60vh] overflow-y-auto">
          {KEYBOARD_SHORTCUTS.map((row) => (
            <div key={row.action} className="py-2.5 flex items-center justify-between gap-4">
              <span className="text-sm text-slate-700 dark:text-slate-300">{row.action}</span>
              <div className="flex items-center gap-1.5 shrink-0">
                {row.keys.map((key) => (
                  <kbd
                    key={key}
                    className="px-2 py-0.5 text-xs font-mono rounded-md bg-slate-100 dark:bg-white/10 border border-slate-300 dark:border-white/15 text-slate-800 dark:text-slate-200"
                  >
                    {key}
                  </kbd>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

/* ---------------- Relink Missing File Notice Modal ---------------- */
interface RelinkModalProps {
  item: MediaItem | null;
  onRelink: (item: MediaItem) => void;
  onClose: () => void;
}

export const RelinkModal: React.FC<RelinkModalProps> = ({ item, onRelink, onClose }) => {
  if (!item) return null;

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#0D1221] border border-slate-200 dark:border-white/10 p-6 shadow-2xl">
        <div className="flex items-center gap-2.5">
          <FolderPlus className="w-5 h-5 text-blue-500" />
          <h3 className="text-lg font-display font-semibold text-slate-900 dark:text-white">
            Locate Local Media File
          </h3>
        </div>
        <p className="mt-2.5 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
          For privacy and memory efficiency, large files are never uploaded to servers. Please select{' '}
          <span className="font-medium text-slate-900 dark:text-white">{item.name}</span> from your device to resume playback.
        </p>
        <div className="mt-6 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium rounded-xl border border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => onRelink(item)}
            className="px-4 py-2 text-sm font-medium rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 hover:from-blue-500 hover:to-violet-500 text-white"
          >
            Choose File
          </button>
        </div>
      </div>
    </div>
  );
};
