import Form from "next/form";
import { Icon } from "@/components/icon";

/** The owner's search. */
export function CustomerSearch({ query }: { query?: string }) {
  return (
    <Form action="/customers" className="search" role="search">
      <Icon name="search" />
      <input key={query} name="q" type="search" maxLength={100} defaultValue={query} placeholder="Search customers by name, phone or note" aria-label="Find a customer by name, phone or note" />
      <button className="sr-only">Search</button>
    </Form>
  );
}
