const g=globalThis as typeof globalThis & {studioPreviewKey?:string}
export function usePreviewKey(value:string){g.studioPreviewKey=value}
export function previewKey(){return process.env.PREVIEW_SECRET||g.studioPreviewKey}
