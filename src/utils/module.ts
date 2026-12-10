/** Imports a module by absolute path and returns its default export, untyped. */
export async function importDefault(file: string): Promise<unknown> {
    const namespace: unknown = await import(Bun.pathToFileURL(file).href);

    if (
        typeof namespace === 'object' &&
        namespace !== null &&
        'default' in namespace
    ) {
        return namespace.default;
    }

    return undefined;
}
