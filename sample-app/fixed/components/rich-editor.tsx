"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { Icon } from "@/components/icon";
import { webAddress, writeRichText, type Run } from "@/lib/rich-text";

/** Reads what is in the editor back as review text. */
export function readEditor(editor: HTMLElement): string {
  const runs: Run[] = [];
  const walk = (node: Node) => {
    if (node instanceof Text) {
      const parent = node.parentElement!;
      const style = getComputedStyle(parent);
      const href = parent.closest("a")?.getAttribute("href");
      runs.push({
        text: node.data.replace(/\u00a0/g, " "),
        bold: Number(style.fontWeight) >= 600,
        italic: style.fontStyle === "italic",
        href: (href && webAddress(href)) || undefined,
      });
    } else if (node instanceof HTMLBRElement) {
      runs.push({ text: "\n" });
    } else {
      // Some browsers wrap a new line in a <div>.
      if (node instanceof HTMLDivElement && node !== editor && node.previousSibling) runs.push({ text: "\n" });
      node.childNodes.forEach(walk);
    }
  };
  walk(editor);
  return writeRichText(runs);
}

/** A text box with bold, italics and links. What you see is how it will look. */
export function RichEditor({ editor, label, describedBy, invalid, onChange, foot }: {
  editor: RefObject<HTMLDivElement | null>;
  label: string;
  describedBy?: string;
  invalid?: boolean;
  /** Called with the review text whenever it changes. */
  onChange?: (text: string) => void;
  foot?: React.ReactNode;
}) {
  const [bold, setBold] = useState(false);
  const [italic, setItalic] = useState(false);
  const [inLink, setInLink] = useState(false);
  const [linking, setLinking] = useState(false);
  const [badLink, setBadLink] = useState(false);
  const range = useRef<Range | null>(null);
  const address = useRef<HTMLInputElement>(null);

  // The last place the cursor was in the text. Typing a link's address moves the cursor away.
  useEffect(() => {
    const box = editor.current!;
    const follow = () => {
      const selection = document.getSelection();
      if (!selection?.rangeCount || !box.contains(selection.anchorNode) || !box.contains(selection.focusNode)) return;
      range.current = selection.getRangeAt(0).cloneRange();
      setBold(document.queryCommandState("bold"));
      setItalic(document.queryCommandState("italic"));
      setInLink(!!linkAround(selection.anchorNode));
    };
    const before = (event: InputEvent) => {
      if (event.inputType === "insertParagraph") {
        event.preventDefault();
        document.execCommand("insertLineBreak");
      } else if (event.inputType.startsWith("format") && !["formatBold", "formatItalic"].includes(event.inputType)) {
        event.preventDefault(); // underlining and the like wouldn't be kept
      }
    };
    document.addEventListener("selectionchange", follow);
    box.addEventListener("beforeinput", before);
    return () => {
      document.removeEventListener("selectionchange", follow);
      box.removeEventListener("beforeinput", before);
    };
  }, [editor]);

  useEffect(() => { if (linking) address.current?.focus(); }, [linking]);

  const backToText = () => {
    const box = editor.current!;
    box.focus();
    if (!range.current) {
      range.current = document.createRange();
      range.current.selectNodeContents(box);
      range.current.collapse(false);
    }
    const selection = document.getSelection()!;
    selection.removeAllRanges();
    selection.addRange(range.current);
  };

  const changed = () => onChange?.(readEditor(editor.current!));

  const toggle = (style: "bold" | "italic") => {
    backToText();
    document.execCommand(style);
    (style === "bold" ? setBold : setItalic)(document.queryCommandState(style));
  };

  const toggleLink = () => {
    const link = linkAround(range.current?.startContainer);
    if (!link) return setLinking(!linking);
    link.replaceWith(...link.childNodes);
    setInLink(false);
    editor.current!.focus();
    changed();
  };

  const addLink = () => {
    const typed = address.current!.value;
    const href = webAddress(typed);
    if (!href) return setBadLink(true);
    backToText();
    const selection = document.getSelection()!;
    if (selection.isCollapsed) {
      // Nothing was selected, so the address itself becomes the text.
      const link = document.createElement("a");
      link.href = href;
      link.textContent = typed.trim().replace(/^https?:\/\//i, "");
      const after = document.createTextNode("\u00a0");
      const at = selection.getRangeAt(0);
      at.insertNode(after);
      at.insertNode(link);
      selection.collapse(after, 1);
    } else {
      document.execCommand("createLink", false, href);
      selection.collapseToEnd();
    }
    closeLink();
    changed();
  };

  const closeLink = () => { setLinking(false); setBadLink(false); };
  // Pressing a button would otherwise take the cursor, and the selection, out of the text.
  const keepCursor = (event: React.PointerEvent | React.MouseEvent) => event.preventDefault();

  return (
    <div className="editor" data-invalid={invalid}>
      <div className="editor-tools" role="toolbar" aria-label="Formatting">
        <button type="button" aria-pressed={bold} aria-label="Bold" onMouseDown={keepCursor} onClick={() => toggle("bold")}><strong>B</strong></button>
        <button type="button" aria-pressed={italic} aria-label="Italic" onMouseDown={keepCursor} onClick={() => toggle("italic")}><em>I</em></button>
        <i aria-hidden="true" />
        <button type="button" aria-expanded={linking} data-on={inLink} aria-label={inLink ? "Remove link" : "Add a link"} onMouseDown={keepCursor} onClick={toggleLink}><Icon name="link" /></button>
      </div>
      {linking && (
        <div className="editor-link">
          <input
            ref={address}
            type="text"
            inputMode="url"
            autoCapitalize="none"
            autoComplete="off"
            spellCheck={false}
            maxLength={500}
            placeholder="instagram.com/yournails"
            aria-label="Web address"
            aria-invalid={badLink}
            onChange={() => setBadLink(false)}
            onKeyDown={(event) => {
              if (event.key === "Enter") { event.preventDefault(); addLink(); }
              if (event.key === "Escape") { closeLink(); backToText(); }
            }}
          />
          <button type="button" className="text-link" onClick={addLink}>Add link</button>
          {badLink && <small className="invalid" role="alert">That doesn&apos;t look like a web address.</small>}
        </div>
      )}
      <div
        ref={editor}
        className="editor-text rich-text"
        contentEditable
        suppressContentEditableWarning
        role="textbox"
        aria-multiline="true"
        aria-label={label}
        aria-describedby={describedBy}
        aria-invalid={invalid}
        onInput={changed}
        onPaste={(event) => {
          // Only the words: other sites' fonts and colours wouldn't be kept.
          event.preventDefault();
          document.execCommand("insertText", false, event.clipboardData.getData("text/plain"));
        }}
        onDrop={(event) => event.preventDefault()}
      />
      {foot && <div className="editor-foot">{foot}</div>}
    </div>
  );
}

function linkAround(node?: Node | null) {
  const element = node instanceof Element ? node : node?.parentElement;
  return element?.closest<HTMLAnchorElement>(".editor-text a") ?? null;
}
