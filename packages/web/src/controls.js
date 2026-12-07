import { button, element, requireRecord, requireText } from './dom.js';
import { isNumber, isScalar, isText } from './protocol.js';

const textValue = value => value === null ? '' : String(value);

function decimalParts(value) {
  const [decimal, exponent = '0'] = String(value).split('e');
  const [integer, fraction = ''] = decimal.split('.');
  return { digits: BigInt(integer + fraction), exponent: Number(exponent) - fraction.length };
}

function sliderRules(options) {
  const { min, max, step = 1 } = options;
  if (!isNumber(min) || !isNumber(max) || !isNumber(step) || min >= max || step <= 0) {
    throw new TypeError('Slider requires finite min < max and a positive finite step');
  }
  const tickCount = (max - min) / step;
  const magnitude = Math.max(Math.abs(min), Math.abs(max));
  const power = 2 ** Math.floor(Math.log2(magnitude));
  const resolution = Math.max(Number.MIN_VALUE, (power > magnitude ? power / 2 : power) * Number.EPSILON);
  if (!isNumber(tickCount) || step < resolution) {
    throw new TypeError('Slider step is too small for its numeric range');
  }

  // A decimal grid keeps values such as .3 canonical and gives native range
  // inputs integer positions even when the real minimum has many digits.
  const start = decimalParts(min);
  const increment = decimalParts(step);
  const exponent = Math.min(start.exponent, increment.exponent);
  const normalize = parts => parts.digits * 10n ** BigInt(parts.exponent - exponent);
  const base = normalize(start);
  const stride = normalize(increment);
  const valueAt = tick => Number(`${base + BigInt(tick) * stride}e${exponent}`);

  let lastTick = Math.round(tickCount);
  if (lastTick > 0 && valueAt(lastTick) > max) lastTick--;
  if (lastTick < Number.MAX_SAFE_INTEGER && valueAt(lastTick + 1) <= max) lastTick++;
  if (lastTick < 1) throw new TypeError('Slider range must contain at least one step');

  const tickOf = value => Math.round((value - min) / step);
  return {
    initial: min, lastTick, tickOf, valueAt,
    accepts(value) {
      if (!isNumber(value) || value < min || value > max) return false;
      const tick = tickOf(value);
      if (tick < 0 || tick > lastTick) return false;
      const units = (value - min) / step;
      const tolerance = Math.min(1e-6, Number.EPSILON * 8 * Math.max(1, Math.abs(units)));
      return value === valueAt(tick) || Math.abs(units - tick) <= tolerance;
    },
  };
}

function valueRules(kind, options) {
  if (kind === 'toggle') return { initial: false, accepts: value => typeof value === 'boolean' };
  if (kind === 'input') {
    if (options.placeholder !== undefined) requireText(options.placeholder, 'Input placeholder', true);
    return { initial: '', accepts: value => isText(value) && !/[\r\n]/.test(value) };
  }
  if (kind === 'label') return { initial: '', accepts: isScalar };
  if (kind === 'slider') return sliderRules(options);

  if (!Array.isArray(options.options) || !options.options.length) {
    throw new TypeError('Select requires a nonempty options array');
  }
  const indexes = new Map();
  const entries = Array.from(options.options, (entry, index) => {
    requireRecord(entry, 'Select option');
    requireText(entry.label, 'Select option label');
    if (!isScalar(entry.value)) throw new TypeError('Select options require finite JSON scalar values');
    if (indexes.has(entry.value)) throw new TypeError('Select option values must be unique');
    indexes.set(entry.value, index);
    return { label: entry.label, value: entry.value };
  });
  return { initial: entries[0].value, accepts: value => indexes.has(value), entries, indexes };
}

export function buildControl(doc, kind, options, domId, listen, commit, activate) {
  const { id, label, description, onChange, onClick } = options;
  requireText(label, 'Control label');
  if (description !== undefined) requireText(description, 'Control description', true);
  if (onChange !== undefined && typeof onChange !== 'function') throw new TypeError('onChange must be a function');
  if (onClick !== undefined && typeof onClick !== 'function') throw new TypeError('onClick must be a function');

  const row = element(doc, 'div', `row row-${kind}`);
  row.dataset.control = id;
  if (kind === 'button') {
    const action = button(doc, 'action');
    action.textContent = label;
    row.append(action);
    if (description) {
      const help = element(doc, 'span', 'description', description);
      help.id = `${domId}-description`;
      action.setAttribute('aria-describedby', help.id);
      row.append(help);
    }
    listen(action, 'click', () => activate(id));
    return { row, kind, onClick };
  }

  const rules = valueRules(kind, options);
  const value = options.value === undefined ? rules.initial : options.value;
  if (!rules.accepts(value)) throw new TypeError(`Invalid ${kind} value for "${id}"`);

  const copy = element(doc, 'div', 'row-copy');
  const nativeField = kind === 'slider' || kind === 'select' || kind === 'input';
  const caption = element(doc, nativeField ? 'label' : 'span', 'control-label', label);
  caption.id = `${domId}-caption`;
  if (nativeField) caption.htmlFor = domId;
  copy.append(caption);
  let help;
  if (description) {
    help = element(doc, 'span', 'description', description);
    help.id = `${domId}-description`;
    copy.append(help);
  }
  row.append(copy);

  let field;
  let paint;
  if (kind === 'toggle') {
    field = button(doc, 'switch');
    field.setAttribute('role', 'switch');
    field.setAttribute('aria-labelledby', caption.id);
    const track = element(doc, 'span', 'switch-track');
    track.setAttribute('aria-hidden', 'true');
    field.append(track);
    listen(field, 'click', () => commit(id, field.getAttribute('aria-checked') !== 'true'));
    paint = value => field.setAttribute('aria-checked', String(value));
  } else if (kind === 'slider') {
    field = element(doc, 'input', 'range');
    field.type = 'range';
    field.min = '0';
    field.max = String(rules.lastTick);
    field.step = '1';
    field.setAttribute('aria-valuemin', String(options.min));
    field.setAttribute('aria-valuemax', String(rules.valueAt(rules.lastTick)));
    const output = element(doc, 'span', 'range-value');
    output.setAttribute('aria-hidden', 'true');
    copy.append(output);
    const update = () => commit(id, rules.valueAt(field.valueAsNumber));
    listen(field, 'input', update);
    listen(field, 'change', update);
    paint = value => {
      field.value = String(rules.tickOf(value));
      field.setAttribute('aria-valuenow', String(value));
      field.setAttribute('aria-valuetext', String(value));
      output.textContent = String(value);
    };
  } else if (kind === 'select') {
    field = element(doc, 'select', 'field');
    for (const [index, entry] of rules.entries.entries()) {
      const option = element(doc, 'option', '', entry.label);
      option.value = String(index);
      field.append(option);
    }
    listen(field, 'change', () => {
      if (field.selectedIndex >= 0) commit(id, rules.entries[field.selectedIndex].value);
    });
    paint = value => { field.selectedIndex = rules.indexes.get(value); };
  } else if (kind === 'input') {
    field = element(doc, 'input', 'field');
    field.type = 'text';
    field.placeholder = options.placeholder ?? '';
    const update = event => { if (!event.isComposing) commit(id, field.value); };
    listen(field, 'input', update);
    listen(field, 'change', update);
    listen(field, 'compositionend', update);
    paint = value => { if (field.value !== value) field.value = value; };
  } else {
    field = element(doc, 'output', 'label-value');
    field.setAttribute('aria-labelledby', caption.id);
    paint = value => { field.textContent = textValue(value); };
  }

  field.id = domId;
  if (help) field.setAttribute('aria-describedby', help.id);
  row.append(field);
  paint(value);
  return { row, kind, accepts: rules.accepts, onChange, paint, value };
}
