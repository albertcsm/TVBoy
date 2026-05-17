# Agent Notes

This is a Samsung TV Tizen web app for gaming.

- Use Vite only for quick local browser preview and hot reload with `npm run dev`.
- Do not use Vite to produce the production TV artifact.
- Production packaging is handled by the VS Code Tizen Extension from the project files listed in `tizen_web_project.yaml`.
- Keep `config.xml` and `tizen_web_project.yaml` aligned
- Prefer implementing as ESM modules
- In JavaScript modules, exported symbols and unprefixed class methods are public API.
- Prefix internal class methods with `_`; keep top-level non-exported helpers module-private.
- Treat instance fields as internal state unless a public method exposes them.
- Pass `InputManager` as a constructor dependency; components bind to it internally with private methods.
