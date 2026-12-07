# Vine UI

[English](README.md)

O Vine UI é um kit para montar painéis flutuantes com abas e controles. O navegador e os exemplos desktop em C++ e Rust usam o mesmo renderizador Web. No Roblox, o módulo Luau cria os controles com os componentes nativos do jogo.

A versão 0.2.0 inclui blocos de código, busca, linhas de ação e botões principais largos. O shine fica no texto e no ícone, sem mancha atrás. Recolher, minimizar e fechar ficam em coluna na lateral. Os efeitos de entrada e brilho são implementações próprias da Vine; os componentes de código e busca adaptam o Beautiful UI sob MIT.

![Vine UI em tema escuro](docs/assets/preview-dark.png)

## Rode a demonstração

Instale o Node.js 22 ou superior e execute os comandos abaixo no terminal. [Download do Node.js](https://nodejs.org/)

```sh
git clone https://github.com/Vitin11a/vine-ui.git
cd vine-ui
npm install
npm run build
npm run dev
```

Acesse a demonstração local. Para usá-la sem servidor ou internet, abra `examples/offline/index.html` após o build. O HTML já inclui código, estilos e fontes. [Demonstração local](http://127.0.0.1:5182/)

## Adicione seu painel

Salve este HTML como `painel.html` na raiz do repositório e abra a página com `npm run dev` em execução. [Seu painel](http://127.0.0.1:5182/painel.html)

```html
<!doctype html>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Ferramentas</title>
<div id="painel"></div>
<script type="module">
  import { createVine } from './packages/web/dist/index.js';

  const ui = createVine({ target: document.querySelector('#painel'), id: 'painel', title: 'Ferramentas' });
  const tab = ui.addTab({ id: 'geral', label: 'Geral' });
  const group = tab.addGroup({ id: 'preferencias', label: 'Preferências' });
  group.addToggle({ id: 'enabled', label: 'Ativar', value: false });
  group.addLabel({ id: 'status', label: 'Estado', value: 'Pronto' });
  group.addButton({ id: 'apply', label: 'Aplicar', onClick() {
    ui.setValue('status', ui.getValue('enabled') ? 'Aplicado' : 'Desativado');
  } });
</script>
```

Para integrar a um framework, crie o painel depois que seu elemento contêiner estiver no DOM. Chame `ui.destroy()` na desmontagem. Cada painel tem seu próprio tema e estado. Para guardar uma configuração, serialize o retorno de `ui.snapshot()` e use `ui.restore()` depois de recriar os controles com os mesmos IDs.

## Escolha a integração

- **Navegador** – use o módulo `packages/web/dist/index.js` ou o script clássico `packages/web/dist/vine-ui.global.js`, que expõe `VineUI`. O pacote `@vine-ui/core` é distribuído como código no GitHub. [Referência Web](docs/web.md)
- **Desktop C++ ou Rust** – gere o HTML offline com `npm run build` antes de rodar o exemplo. A janela usa a WebView instalada no sistema e conversa com o painel por mensagens JSON. [Exemplos desktop](docs/native.md) · [Formato das mensagens](docs/contract.md)
- **Roblox** – sincronize o exemplo com Rojo ou copie o `ModuleScript` para `ReplicatedStorage` e inicialize o painel de um `LocalScript`. Abra o jogo no modo Play do Studio para testar a interface. [Integração Luau](docs/luau.md)

Use `npm test` para os testes Web. Consulte o [guia de contribuição](CONTRIBUTING.md) para validar mudanças e os [avisos de terceiros](THIRD_PARTY_NOTICES.md) antes de redistribuir os arquivos gerados.

## Componentes reutilizáveis

Veja a [API dos componentes](docs/web.md#reusable-content-components) e a [prévia dos componentes](http://127.0.0.1:5182/?view=components) com o servidor local aberto. As integrações Web, C++ e Rust usam os mesmos componentes. Os efeitos respeitam movimento reduzido.

![Componentes Vine no desktop e celular](docs/assets/preview-components.png)
