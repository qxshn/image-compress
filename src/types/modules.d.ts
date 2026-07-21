declare module 'gifenc' {
  export function GIFEncoder(): {
    writeFrame(
      index: Uint8Array,
      width: number,
      height: number,
      opts?: { palette?: number[][]; transparent?: boolean; delay?: number }
    ): void;
    finish(): void;
    bytes(): Uint8Array;
  };
  export function quantize(data: Uint8ClampedArray | Uint8Array, maxColors: number): number[][];
  export function applyPalette(data: Uint8ClampedArray | Uint8Array, palette: number[][]): Uint8Array;
}

declare module 'utif' {
  export function decode(buffer: ArrayBuffer): IFD[];
  export function decodeImage(buffer: ArrayBuffer, ifd: IFD): void;
  export function toRGBA8(ifd: IFD): Uint8Array;

  interface IFD {
    width: number;
    height: number;
    [key: string]: unknown;
  }
}

declare module 'libheif-js' {
  export function HeifDecoder(): {
    decode(buffer: ArrayBuffer): DecodedImage[];
  };

  interface DecodedImage {
    get_width(): number;
    get_height(): number;
    display(imageData: { data: Uint8ClampedArray; width: number; height: number }, callback?: () => void): void;
  }
}
