import type { TabIcon } from './index.js';

export interface ComponentHandle<Element extends HTMLElement = HTMLElement> {
  /** Append to an HTML container or pass to `VineTab.addContent`. */
  readonly element: Element;
  /** Remove the element and release its listeners and pending feedback. */
  destroy(): void;
}

export interface CodeBlockOptions {
  document?: Document;
  code: string;
  filename?: string;
  /** Accessible name for the code listing, defaulting to the filename or `Code`. */
  label?: string;
  /** Called after a successful copy. */
  onCopy?(code: string): void;
}

export interface CodeBlock extends ComponentHandle {
  /** Replace the displayed and copied code. Throws after destruction. */
  setCode(code: string): void;
}

export interface SearchItem {
  readonly id: string;
  /** Single-line text that can be placed in the search field. */
  readonly label: string;
  readonly description?: string;
}

export interface SearchListOptions {
  document?: Document;
  items: ReadonlyArray<SearchItem>;
  label?: string;
  placeholder?: string;
  /** Called with a selected item after its label becomes the search query. */
  onSelect?(item: SearchItem): void;
}

export interface SearchList extends ComponentHandle<HTMLDivElement> {
  /** Replace the items and keep the search query. Throws after destruction. */
  setItems(items: ReadonlyArray<SearchItem>): void;
}

export interface ActionRowOptions {
  document?: Document;
  label: string;
  description?: string;
  /** Trailing row text, defaulting to `Open`. */
  actionLabel?: string;
  variant?: 'row' | 'primary';
  /** Defaults to `folder` for a row. */
  icon?: TabIcon;
  onAction?(event: MouseEvent): void;
}

export interface ActionRow extends ComponentHandle<HTMLDivElement> {}

export function createCodeBlock(options: CodeBlockOptions): CodeBlock;
export function createSearchList(options: SearchListOptions): SearchList;
export function createActionRow(options: ActionRowOptions): ActionRow;
