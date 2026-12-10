/**
 * Raised for configuration, bundling and output-safety failures.
 *
 * Bunest validates everything before it touches the output directory, so a
 * `BunestError` always means the previous build output was left intact.
 */
export class BunestError extends Error {
    override readonly name = 'BunestError';
}
