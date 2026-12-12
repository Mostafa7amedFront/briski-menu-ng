declare module 'qrcode' {
  export function toDataURL(text: string, opts?: unknown): Promise<string>;
  const _default: { toDataURL: (text: string, opts?: unknown) => Promise<string> };
  export default _default;
}
