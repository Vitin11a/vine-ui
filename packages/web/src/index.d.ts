export type JsonScalar = string | number | boolean | null;
export type Theme = 'dark' | 'light';
export * from './components.js';
export * from './motion.js';
export const tabIcons: readonly ['grid', 'activity', 'sliders', 'settings', 'info', 'folder'];
export type TabIcon = typeof tabIcons[number];

export const themeTokens: Readonly<{
  paper: '--vine-paper';
  sidebar: '--vine-sidebar';
  surface: '--vine-surface';
  hover: '--vine-hover';
  text: '--vine-text';
  muted: '--vine-muted';
  border: '--vine-border';
  accent: '--vine-accent';
  switchOn: '--vine-switch-on';
  switchOff: '--vine-switch-off';
  radius: '--vine-radius';
}>;

export type ThemeTokenKey = keyof typeof themeTokens;

export interface VineOptions {
  target?: HTMLElement | ShadowRoot;
  id?: string;
  title?: string;
  width?: number;
  height?: number;
  x?: number;
  y?: number;
  theme?: Theme;
  persist?: boolean;
  reducedMotion?: boolean | 'system';
  onClose?(): void;
  branding?: { name?: string; mark?: string | null };
  tokens?: Partial<Record<ThemeTokenKey, string>>;
}

export interface ControlOptions {
  id: string;
  label: string;
  description?: string;
}

export interface ChangeEvent<Value extends JsonScalar = JsonScalar> {
  readonly type: 'change';
  readonly id: string;
  readonly value: Value;
}

export interface ClickEvent {
  readonly type: 'click';
  readonly id: string;
}

export interface DestroyEvent { readonly type: 'destroy' }

export interface VineEvents {
  change: ChangeEvent;
  click: ClickEvent;
  destroy: DestroyEvent;
}

export interface ValueOptions<Value extends JsonScalar> extends ControlOptions {
  value?: Value;
  onChange?(value: Value, event: ChangeEvent<Value>): void;
}

export interface SliderOptions extends ValueOptions<number> {
  min: number;
  max: number;
  step?: number;
}

export interface SelectOptions<Value extends JsonScalar = JsonScalar> extends ValueOptions<Value> {
  options: ReadonlyArray<{ value: Value; label: string }>;
}

export interface InputOptions extends ValueOptions<string> { placeholder?: string }
export interface ButtonOptions extends ControlOptions { onClick?(event: ClickEvent): void }

export interface VineGroup {
  addToggle(options: ValueOptions<boolean>): void;
  addSlider(options: SliderOptions): void;
  addSelect<Value extends JsonScalar>(options: SelectOptions<Value>): void;
  addInput(options: InputOptions): void;
  addButton(options: ButtonOptions): void;
  addLabel(options: ValueOptions<JsonScalar>): void;
}

export interface VineTab {
  addGroup(options: { id: string; label: string }): VineGroup;
  addContent(node: HTMLElement): void;
}

export interface VineSnapshot {
  version: 1;
  theme: Theme;
  selectedTab: string | null;
  values: Record<string, JsonScalar>;
}

export interface Vine {
  addTab(options: { id: string; label: string; icon?: TabIcon }): VineTab;
  setValue(id: string, value: JsonScalar, options?: { emit?: boolean }): void;
  getValue(id: string): JsonScalar;
  on<Type extends keyof VineEvents>(type: Type, listener: (event: VineEvents[Type]) => void): () => void;
  setTheme(theme: Theme): void;
  selectTab(id: string): void;
  setMinimized(minimized: boolean): void;
  setSidebarCollapsed(collapsed: boolean): void;
  snapshot(): VineSnapshot;
  restore(snapshot: VineSnapshot): void;
  destroy(): void;
}

export type Message =
  | { v: 1; type: 'change'; id: string; value: JsonScalar }
  | { v: 1; type: 'click'; id: string }
  | { v: 1; type: 'set'; id: string; value: JsonScalar }
  | { v: 1; type: 'theme'; value: Theme };

export interface ValidationError { ok: false; error: string }
export type ReceiveResult = { ok: true } | ValidationError;
export type ParseResult = { ok: true; message: Message } | ValidationError;
export type EncodeResult = { ok: true; json: string } | ValidationError;

export interface Transport {
  send(json: string): void;
  subscribe?(receive: (json: string) => ReceiveResult): (() => void) | void;
}

export interface HostConnection {
  receive(json: string): ReceiveResult;
  disconnect(): void;
}

export function createVine(options?: VineOptions): Vine;
export default createVine;
export function connectHost(ui: Vine, transport: Transport): HostConnection;
export function parseMessage(json: unknown): ParseResult;
export function encodeMessage(message: unknown): EncodeResult;
