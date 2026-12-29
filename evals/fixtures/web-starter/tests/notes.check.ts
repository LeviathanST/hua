import { beforeEach, describe, expect, test } from "bun:test";
import { createNote, deleteNote, listNotes, resetNotes } from "../src/notes.ts";

beforeEach(() => {
  resetNotes();
});

describe("notes store", () => {
  test("starts empty", () => {
    expect(listNotes()).toEqual([]);
  });

  test("creates and lists notes", () => {
    const note = createNote({ title: "First", body: "Hello" });
    expect(note.title).toBe("First");
    expect(note.body).toBe("Hello");
    expect(typeof note.id).toBe("string");
    expect(listNotes()).toHaveLength(1);
    expect(listNotes()[0]).toEqual(note);
  });

  test("deletes an existing note and reports missing", () => {
    const note = createNote({ title: "First", body: "Hello" });
    expect(deleteNote(note.id)).toBe(true);
    expect(listNotes()).toEqual([]);
    expect(deleteNote("missing")).toBe(false);
  });
});
