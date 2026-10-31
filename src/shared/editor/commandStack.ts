// CommandStack — نواة التراجع/الإعادة القابلة للتسلسل (PHASE 16)
// نفس الناقل يستخدمه المستخدم والوكيل (ADR-0007) — كل تعديل AI يظهر هنا بقابلية التراجع.

import type { Actor, SerializedCommand } from '../domain/types';

export interface CommandApplier {
  apply: (payload: unknown) => void;
  applyInverse: (inverse: unknown) => void;
}

export class CommandStack {
  private undoStack: SerializedCommand[] = [];
  private redoStack: SerializedCommand[] = [];
  private rev = 0;

  constructor(
    private applier: CommandApplier,
    private max = 200,
  ) {}

  get revision(): number {
    return this.rev;
  }
  get canUndo(): boolean {
    return this.undoStack.length > 0;
  }
  get canRedo(): boolean {
    return this.redoStack.length > 0;
  }
  get undoCount(): number {
    return this.undoStack.length;
  }
  get commands(): readonly SerializedCommand[] {
    return this.undoStack;
  }

  /** ينفّذ payload فوراً ويسجّل inverse للتراجع */
  execute(
    kind: string,
    payload: unknown,
    inverse: unknown,
    label: string,
    opts: { actor?: Actor; providerId?: string | null } = {},
  ): SerializedCommand {
    const cmd: SerializedCommand = {
      kind,
      payload,
      inverse,
      label,
      actor: opts.actor ?? 'user',
      providerId: opts.providerId ?? null,
      ts: Date.now(),
    };
    this.applier.apply(payload);
    this.undoStack.push(cmd);
    if (this.undoStack.length > this.max) this.undoStack.shift();
    this.redoStack = [];
    this.rev++;
    return cmd;
  }

  undo(): SerializedCommand | null {
    const cmd = this.undoStack.pop();
    if (!cmd) return null;
    this.applier.applyInverse(cmd.inverse);
    this.redoStack.push(cmd);
    this.rev++;
    return cmd;
  }

  redo(): SerializedCommand | null {
    const cmd = this.redoStack.pop();
    if (!cmd) return null;
    this.applier.apply(cmd.payload);
    this.undoStack.push(cmd);
    this.rev++;
    return cmd;
  }

  /** استعادة حالة محفوظة (بعد إعادة فتح المشروع) */
  restore(commands: SerializedCommand[]): void {
    this.undoStack = [...commands].slice(-this.max);
    this.redoStack = [];
    this.rev++;
  }

  serialize(): SerializedCommand[] {
    return [...this.undoStack];
  }

  clear(): void {
    this.undoStack = [];
    this.redoStack = [];
  }
}
