# Contributing

Run these commands from the repository root to install dependencies, build the package, and run the browser tests.

```sh
npm install
npm exec -- playwright-core install chromium
npm run build
npm test
```

On Linux, install Chromium's system dependencies with `npm exec -- playwright-core install --with-deps chromium`. To use an existing Chrome executable, set `VINE_CHROME_EXECUTABLE` to its path. `npm run dev` serves the demo at `http://127.0.0.1:5182/`. Set `PORT` to select another port. See the [platform guides](README.md#platform-guides) for C++, Rust, and Luau setup.

Report reproducible bugs and proposals through the issue tracker. Include the platform, runtime version, revision, and the smallest example that reproduces the problem. [GitHub issues](https://github.com/Vitin11a/vine-ui/issues)

Report security issues privately. [Security reporting guide](SECURITY.md)

Keep API changes synchronized across the implementation, type declarations, and examples. When changing the [v1 wire contract](docs/contract.md), verify the same inputs in all implemented codecs. When changing the renderer, exercise mouse, touch, keyboard, reduced motion, and multiple mounted panels where relevant. Include any limits of your verification in the pull request.
