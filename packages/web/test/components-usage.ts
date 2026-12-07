import createVine, {
  createActionRow, createCodeBlock, createSearchList,
  type ActionRow, type CodeBlock, type ComponentHandle, type SearchItem, type SearchList,
} from '@vine-ui/core';

const ui = createVine();
const tab = ui.addTab({ id: 'components', label: 'Components' });
const code: CodeBlock = createCodeBlock({ code: 'export {}', onCopy(value: string) { console.log(value); } });
const search: SearchList = createSearchList({
  label: 'Commands', items: [{ id: 'run', label: 'Run' }],
  onSelect(item: SearchItem) { console.log(item.id); },
});
const action: ActionRow = createActionRow({
  label: 'Apply', variant: 'primary', document, onAction(event: MouseEvent) { console.log(event.type); },
});
for (const component of [code, search, action] satisfies ComponentHandle[]) {
  tab.addContent(component.element);
  ui.on('destroy', component.destroy);
}
code.setCode('');
search.setItems([{ id: 'reset', label: 'Reset', description: 'Clear user settings' }]);

// @ts-expect-error Code text must be a string.
code.setCode(42);
// @ts-expect-error Search requires stable string IDs.
search.setItems([{ label: 'Anonymous' }]);
// @ts-expect-error Action variants are closed.
createActionRow({ label: 'Other', variant: 'other' });
