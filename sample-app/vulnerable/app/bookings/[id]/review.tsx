"use client";

import { useActionState, useRef, useState } from "react";
import { ReviewCard } from "@/components/review-card";
import { readEditor, RichEditor } from "@/components/rich-editor";
import { leaveReview, type ReviewState } from "../actions";

const LIMIT = 1000; // the same as in the database

export function ReviewForm({ id, name: bookedAs }: { id: string; name: string }) {
  const editor = useRef<HTMLDivElement>(null);
  const [state, submit, pending] = useActionState<ReviewState, FormData>(leaveReview, {});
  const [body, setBody] = useState("");
  const [name, setName] = useState(bookedAs);

  return (
    <form
      className="review-form"
      noValidate
      action={(form) => {
        form.set("body", readEditor(editor.current!));
        submit(form);
      }}
    >
      <div className="details">
        <input type="hidden" name="id" value={id} />
        <div className="field">
          <RichEditor
            editor={editor} label="Your review" describedBy="review-error" invalid={state.field === "body"} onChange={setBody}
            foot={<><span>Tell others about your visit</span><span data-over={body.length > LIMIT}>{body.length} / {LIMIT}</span></>}
          />
          <small id="review-error" className="invalid" role="alert">{state.field === "body" && state.error}</small>
        </div>
        <label className="field">
          <span>Name to show</span>
          <input name="name" maxLength={100} autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} aria-invalid={state.field === "name"} aria-describedby="review-name-error" />
          <small id="review-name-error" className="invalid" role="alert">{state.field === "name" && state.error}</small>
        </label>
        {state.error && !state.field && <div className="alert" role="alert"><p>{state.error}</p></div>}
        <div className="post-review">
          <button className="button" disabled={pending}>{pending ? "Posting…" : "Post review"}</button>
          <p className="muted">Shown on our home page with this name, your service and who you saw. It can&apos;t be edited afterwards.</p>
        </div>
      </div>
      <aside className="review-preview" aria-label="Preview">
        <p className="label">Preview on home page</p>
        <ReviewCard body={body || "Your words appear here as you write."} name={name} />
      </aside>
    </form>
  );
}
