import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import {
  createInitialCognitiveOsSnapshot,
  normalizeCognitiveOsSnapshot,
  type CognitiveOsSnapshot,
} from '../src/domain/mockApi';

export interface WorkspaceStore {
  getSnapshot: (workspaceId: string) => Promise<CognitiveOsSnapshot>;
  putSnapshot: (workspaceId: string, snapshot: CognitiveOsSnapshot) => Promise<CognitiveOsSnapshot>;
  patchSnapshot: (workspaceId: string, patch: Partial<CognitiveOsSnapshot>) => Promise<CognitiveOsSnapshot>;
  listWorkspaceIds: () => Promise<string[]>;
}

export interface MemoryWorkspaceStoreOptions {
  initialSnapshots?: Record<string, CognitiveOsSnapshot>;
  now?: () => string;
}

export class MemoryWorkspaceStore implements WorkspaceStore {
  private readonly snapshots = new Map<string, CognitiveOsSnapshot>();
  private readonly now: () => string;

  constructor(options: MemoryWorkspaceStoreOptions = {}) {
    this.now = options.now ?? (() => new Date().toISOString());
    Object.entries(options.initialSnapshots ?? {}).forEach(([workspaceId, snapshot]) => {
      this.snapshots.set(workspaceId, normalizeCognitiveOsSnapshot(snapshot, this.now()));
    });
  }

  async getSnapshot(workspaceId: string): Promise<CognitiveOsSnapshot> {
    const existing = this.snapshots.get(workspaceId);

    if (existing) {
      return existing;
    }

    const snapshot = createInitialCognitiveOsSnapshot(this.now());
    this.snapshots.set(workspaceId, snapshot);

    return snapshot;
  }

  async putSnapshot(workspaceId: string, snapshot: CognitiveOsSnapshot): Promise<CognitiveOsSnapshot> {
    const normalized = normalizeCognitiveOsSnapshot(
      {
        ...snapshot,
        persistedAt: this.now(),
      },
      this.now(),
    );
    this.snapshots.set(workspaceId, normalized);

    return normalized;
  }

  async patchSnapshot(workspaceId: string, patch: Partial<CognitiveOsSnapshot>): Promise<CognitiveOsSnapshot> {
    const current = await this.getSnapshot(workspaceId);

    return this.putSnapshot(workspaceId, {
      ...current,
      ...patch,
    });
  }

  async listWorkspaceIds(): Promise<string[]> {
    return [...this.snapshots.keys()];
  }
}

export interface FileWorkspaceStoreOptions {
  filePath: string;
  now?: () => string;
}

interface FileWorkspaceStoreState {
  schemaVersion: 'cognitive-os.workspace-store.v1';
  persistedAt: string;
  workspaces: Record<string, CognitiveOsSnapshot>;
}

export class FileWorkspaceStore implements WorkspaceStore {
  private readonly filePath: string;
  private readonly now: () => string;

  constructor(options: FileWorkspaceStoreOptions) {
    this.filePath = options.filePath;
    this.now = options.now ?? (() => new Date().toISOString());
  }

  async getSnapshot(workspaceId: string): Promise<CognitiveOsSnapshot> {
    const state = await this.readState();
    const existing = state.workspaces[workspaceId];

    if (existing) {
      return normalizeCognitiveOsSnapshot(existing, this.now());
    }

    const snapshot = createInitialCognitiveOsSnapshot(this.now());
    await this.writeState({
      ...state,
      workspaces: {
        ...state.workspaces,
        [workspaceId]: snapshot,
      },
    });

    return snapshot;
  }

  async putSnapshot(workspaceId: string, snapshot: CognitiveOsSnapshot): Promise<CognitiveOsSnapshot> {
    const state = await this.readState();
    const normalized = normalizeCognitiveOsSnapshot(
      {
        ...snapshot,
        persistedAt: this.now(),
      },
      this.now(),
    );

    await this.writeState({
      ...state,
      workspaces: {
        ...state.workspaces,
        [workspaceId]: normalized,
      },
    });

    return normalized;
  }

  async patchSnapshot(workspaceId: string, patch: Partial<CognitiveOsSnapshot>): Promise<CognitiveOsSnapshot> {
    const current = await this.getSnapshot(workspaceId);

    return this.putSnapshot(workspaceId, {
      ...current,
      ...patch,
    });
  }

  async listWorkspaceIds(): Promise<string[]> {
    const state = await this.readState();

    return Object.keys(state.workspaces);
  }

  private emptyState(): FileWorkspaceStoreState {
    return {
      schemaVersion: 'cognitive-os.workspace-store.v1',
      persistedAt: this.now(),
      workspaces: {},
    };
  }

  private async readState(): Promise<FileWorkspaceStoreState> {
    try {
      const value = JSON.parse(await readFile(this.filePath, 'utf8')) as Partial<FileWorkspaceStoreState>;

      return {
        schemaVersion: 'cognitive-os.workspace-store.v1',
        persistedAt: typeof value.persistedAt === 'string' ? value.persistedAt : this.now(),
        workspaces:
          value.workspaces && typeof value.workspaces === 'object' && !Array.isArray(value.workspaces)
            ? Object.fromEntries(
                Object.entries(value.workspaces).map(([workspaceId, snapshot]) => [
                  workspaceId,
                  normalizeCognitiveOsSnapshot(snapshot, this.now()),
                ]),
              )
            : {},
      };
    } catch (error) {
      if (error && typeof error === 'object' && 'code' in error && error.code === 'ENOENT') {
        return this.emptyState();
      }

      throw error;
    }
  }

  private async writeState(state: FileWorkspaceStoreState): Promise<void> {
    await mkdir(dirname(this.filePath), { recursive: true });
    const persistedState: FileWorkspaceStoreState = {
      ...state,
      persistedAt: this.now(),
    };
    const temporaryPath = `${this.filePath}.${process.pid}.${Date.now()}.tmp`;

    await writeFile(temporaryPath, `${JSON.stringify(persistedState, null, 2)}\n`, 'utf8');
    await rename(temporaryPath, this.filePath);
  }
}
