// The app version, read from package.json at build time (only this field
// is bundled). Bump it there with `npm version patch|minor|major`.
import { version } from "../package.json";

export const APP_VERSION = `v${version}`;
