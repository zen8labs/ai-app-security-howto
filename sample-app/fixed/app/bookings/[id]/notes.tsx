"use client";

import { useActionState, useState } from "react";
import { addNote, deleteNote, type NoteState } from "../actions";

type Note = { id: string; body: string; canDelete: boolean; by: string };

/** The team's own notes about the customer. Only rendered for the team. */
export function CustomerNotes({ booking, customer, notes }: { booking: string; customer: string; notes: Note[] }) {
  const [state, submit, pending] = useActionState<NoteState, FormData>(addNote, {});

  return (
    <section className="team-notes" aria-labelledby="team-notes">
      <h2 id="team-notes">Notes about {customer}</h2>
      <p className="muted">Only the team sees these. They show on every booking with this phone number.</p>
      {notes.length > 0 && <ul>{notes.map((note) => <NoteItem key={note.id} booking={booking} note={note} />)}</ul>}
      <form action={submit} className="details">
        <input type="hidden" name="booking" value={booking} />
        <label className="field">
          <span>Add a note</span>
          <textarea name="body" rows={2} maxLength={500} placeholder="Allergies, sensitive skin, favourite colour" defaultValue={state.body} aria-describedby="note-error" />
          <small id="note-error" className="invalid" role="alert">{state.error}</small>
        </label>
        <div><button className="button small" disabled={pending}>{pending ? "Saving…" : "Save note"}</button></div>
      </form>
    </section>
  );
}

function NoteItem({ booking, note }: { booking: string; note: Note }) {
  const [asking, setAsking] = useState(false);
  const [state, submit, pending] = useActionState<NoteState, FormData>(deleteNote, {});

  return (
    <li>
      <p>{note.body}</p>
      <div className="note-foot">
        <span className="muted">{note.by}</span>
        {note.canDelete && !asking && (
          <button type="button" className="text-link" aria-label={`Delete note: ${note.body}`} onClick={() => setAsking(true)}>Delete</button>
        )}
      </div>
      {asking && (
        <form action={submit} className="confirm">
          <input type="hidden" name="booking" value={booking} />
          <input type="hidden" name="id" value={note.id} />
          <p>Delete this note for the whole team?</p>
          {state.error && <p className="invalid" role="alert">{state.error}</p>}
          <button className="button small" disabled={pending} autoFocus>{pending ? "Deleting…" : "Yes, delete it"}</button>
          <button type="button" className="text-link" disabled={pending} onClick={() => setAsking(false)}>Keep it</button>
        </form>
      )}
    </li>
  );
}
