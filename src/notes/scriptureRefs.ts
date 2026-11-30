import { Extension } from '@tiptap/core';
import { Plugin, PluginKey } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';
import { findReferences } from '../bible/reference';

export interface ScriptureRefOptions {
  /** Called when a reference in the note is clicked. `rect` is where it is on screen. */
  onOpen: (reference: string, rect: DOMRect) => void;
}

/**
 * Underlines scripture references in the note ("John 3:16", "Rom 8:28-30") and reports a click on one,
 * so the editor can show the verse. Nothing is added to the note itself: the references are only marked on screen.
 */
export const ScriptureRefs = Extension.create<ScriptureRefOptions>({
  name: 'scriptureRefs',

  addOptions() {
    return { onOpen: () => undefined };
  },

  addProseMirrorPlugins() {
    const options = this.options;
    return [
      new Plugin({
        key: new PluginKey('scriptureRefs'),
        state: {
          init: (_, { doc }) => mark(doc),
          apply: (tr, old) => (tr.docChanged ? mark(tr.doc) : old)
        },
        props: {
          decorations(state) {
            return this.getState(state);
          },
          handleDOMEvents: {
            click(_view, event) {
              const el = (event.target as HTMLElement | null)?.closest?.('.scripture-ref') as HTMLElement | null;
              if (!el) return false;
              options.onOpen(el.dataset.ref ?? el.textContent ?? '', el.getBoundingClientRect());
              return true;
            }
          }
        }
      })
    ];
  }
});

function mark(doc: Parameters<typeof DecorationSet.create>[0]): DecorationSet {
  const decorations: Decoration[] = [];
  doc.descendants((node, pos) => {
    if (!node.isText || !node.text) return;
    for (const r of findReferences(node.text)) {
      decorations.push(Decoration.inline(pos + r.from, pos + r.to, { class: 'scripture-ref', 'data-ref': r.text }));
    }
  });
  return DecorationSet.create(doc, decorations);
}
