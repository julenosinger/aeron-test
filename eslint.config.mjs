import js from '@eslint/js';
import globals from 'globals';

export default [
 js.configs.recommended,
 {files:['src/*.mjs'],languageOptions:{globals:globals.browser}},
 {files:['tests/*.mjs','scripts/*.mjs'],languageOptions:{globals:globals.node}},
];
