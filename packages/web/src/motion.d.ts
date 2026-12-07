export interface MotionOptions {
  /** Animation duration in milliseconds, clamped to 150–1200. */
  duration?: number;
  /** Defaults to the current system preference. */
  reducedMotion?: boolean | 'system';
}

export interface ShineOptions extends MotionOptions {
  text: string;
  document?: Document;
  /** An optional control that plays the effect on pointer entry or focus. */
  trigger?: HTMLElement;
}

export interface ShineController {
  element: HTMLSpanElement;
  replay(): void;
  /** Stops the effect and leaves the readable text in place. */
  destroy(): void;
}

export interface ContentAnimation {
  /** Stops the effect and reveals the element's underlying styles. */
  cancel(): void;
}

export function createShine(options: ShineOptions): ShineController;
export function animateContent(element: HTMLElement, options?: MotionOptions): ContentAnimation;
