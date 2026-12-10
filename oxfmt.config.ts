import { defineConfig, type OxfmtConfig } from 'oxfmt';

export default defineConfig({
    // Core formatting
    printWidth: 80,
    tabWidth: 4,
    endOfLine: 'lf',

    // Style
    singleQuote: true,
    trailingComma: 'all',

    // Features
    sortImports: true,
    sortPackageJson: false,
    ignorePatterns: ['dist/**', 'bun.lock'],
} satisfies OxfmtConfig);
