// Minimal typings for the parts of `qrcode` we use. @types/qrcode is deliberately not installed:
// it depends on @types/node, which changes how vite.config.ts and server routes type-check.
declare module 'qrcode' {
	interface QRCodeToDataURLOptions {
		margin?: number;
		width?: number;
		errorCorrectionLevel?: 'L' | 'M' | 'Q' | 'H';
		color?: { dark?: string; light?: string };
	}

	export function toDataURL(text: string, options?: QRCodeToDataURLOptions): Promise<string>;

	const QRCode: { toDataURL: typeof toDataURL };
	export default QRCode;
}
