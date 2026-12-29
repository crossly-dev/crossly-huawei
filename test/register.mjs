// Loaded with `node --import ./test/register.mjs`: lets the tests import the watch pages, whose
// `@system.*` imports only exist on the watch, by pointing them at the fakes in test/stubs.
import { register } from 'node:module';

register('./hooks.mjs', import.meta.url);
