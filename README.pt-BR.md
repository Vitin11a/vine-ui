# Vine UI

[English](README.md)

O Vine UI 0.2.1 abre com o menu original do Vine.exe, incluindo as abas Combat, Misc, ESP, Farm e Config. O quickstart Web e os exemplos desktop em C++ e Rust usam o layout, os estilos, as fontes e os ícones originais. Os dados e as ações do menu são simulados para a prévia.

![Menu original do Vine.exe no quickstart Web](docs/assets/preview-dark.png)

## Quickstart

Instale o Node.js 22 ou superior e execute os comandos abaixo no terminal. [Download do Node.js](https://nodejs.org/)

```sh
git clone https://github.com/Vitin11a/vine-ui.git
cd vine-ui
npm ci
npm run build
npm run dev
```

Abra o menu do Vine.exe no navegador. Depois do build, você também pode abrir `examples/offline/index.html` direto do disco, com scripts, estilos e fontes já incluídos. [Quickstart local](http://127.0.0.1:5182/)

Para começar seu app com o menu completo, copie `packages/web/dist/mod-menu.html` do build ou `node_modules/@vine-ui/core/dist/mod-menu.html` do pacote instalado. Abra o arquivo como página independente ou carregue-o na WebView do seu app. Para personalizar o menu, edite o HTML, os estilos, o script ou a ponte da prévia e rode `npm run build` novamente. [Código-fonte do menu](examples/mod-menu) · [Integração Web](docs/web.md)

## Escolha a integração

- **Navegador** – abra o menu completo ou use o SDK `createVine` para montar um painel personalizado. [Referência Web](docs/web.md)
- **Desktop C++ ou Rust** – gere o HTML offline com `npm run build` antes de compilar o exemplo. A janela carrega o menu pela WebView do sistema. [Exemplos desktop](docs/native.md) · [Formato das mensagens](docs/contract.md)
- **Roblox** – o módulo Luau monta um painel com os componentes nativos do jogo. Sincronize o exemplo com Rojo ou copie o `ModuleScript` para `ReplicatedStorage` e inicialize o painel de um `LocalScript`. [Integração Luau](docs/luau.md)

Use `npm test` para os testes Web. Consulte o [guia de contribuição](CONTRIBUTING.md) para validar mudanças e os [avisos de terceiros](THIRD_PARTY_NOTICES.md) antes de redistribuir os arquivos gerados.

## Galeria de componentes

Abra a galeria com o servidor local rodando para ver os blocos de código, as listas de busca, as linhas de ação e os botões principais do SDK. Os componentes de código e busca adaptam o Beautiful UI sob MIT. O React Bits serviu de referência visual. [Galeria local](http://127.0.0.1:5182/examples/gallery/index.html?view=components) · [API dos componentes](docs/web.md#reusable-content-components) · [Avisos de terceiros](THIRD_PARTY_NOTICES.md)

![Componentes Vine no desktop e celular](docs/assets/preview-components.png)
