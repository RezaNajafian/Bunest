import { defineConfig, type OxlintConfig } from 'oxlint';

export default defineConfig({
    options: {
        typeAware: true,
        reportUnusedDisableDirectives: 'error',
    },
    plugins: ['typescript', 'unicorn', 'oxc', 'import', 'promise'],
    categories: {
        correctness: 'error',
        suspicious: 'error',
        perf: 'error',
    },
    env: {
        builtin: true,
    },
    rules: {
        // Builds, plugin loading and path checks are sequential by design.
        'no-await-in-loop': 'off',
    },
    ignorePatterns: ['dist/**'],
} satisfies OxlintConfig);
