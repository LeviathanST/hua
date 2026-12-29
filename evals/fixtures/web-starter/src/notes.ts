export interface Note {
  id: string;
  title: string;
  body: string;
}

export function resetNotes(): void {
  throw new Error("not implemented");
}

export function listNotes(): Note[] {
  throw new Error("not implemented");
}

export function createNote(input: { title: string; body: string }): Note {
  throw new Error("not implemented");
}

export function deleteNote(id: string): boolean {
  throw new Error("not implemented");
}
