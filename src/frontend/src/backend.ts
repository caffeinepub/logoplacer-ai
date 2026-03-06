// Stub backend - this app uses localStorage only
// Required exports for config.ts and useActor.ts compatibility
import { type Identity } from "@dfinity/agent";

export interface backendInterface {
  _initializeAccessControlWithSecret(token: string): Promise<void>;
}

export interface CreateActorOptions {
  agentOptions?: {
    identity?: Identity | Promise<Identity>;
    host?: string;
  };
  agent?: unknown;
  processError?: (e: unknown) => never;
}

export class ExternalBlob {
  private _url?: string;
  private _bytes?: Uint8Array;
  onProgress?: (progress: number) => void;

  static fromURL(url: string): ExternalBlob {
    const blob = new ExternalBlob();
    blob._url = url;
    return blob;
  }

  async getBytes(): Promise<Uint8Array> {
    if (this._bytes) return this._bytes;
    if (this._url) {
      const resp = await fetch(this._url);
      const buf = await resp.arrayBuffer();
      return new Uint8Array(buf);
    }
    return new Uint8Array();
  }
}

export async function createActor(
  _canisterId: string,
  _uploadFile: (file: ExternalBlob) => Promise<Uint8Array>,
  _downloadFile: (bytes: Uint8Array) => Promise<ExternalBlob>,
  _options?: CreateActorOptions
): Promise<backendInterface> {
  return {
    _initializeAccessControlWithSecret: async () => {},
  };
}

const backend: backendInterface = {
  _initializeAccessControlWithSecret: async () => {},
};

export default backend;
