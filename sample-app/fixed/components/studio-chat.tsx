import { Chat } from "@/components/chat";
import { chatEnabled } from "@/lib/chat";
import { getServices, getStudio } from "@/lib/data";

/** The chat bubble, on pages where customers may have a question. */
export async function StudioChat() {
  if (!chatEnabled()) return null;
  const [studio, services] = await Promise.all([getStudio(), getServices()]);
  return (
    <Chat
      studio={studio.name}
      suggestions={[
        "What services do you offer?",
        ...(services[0] ? [`How much is the ${services[0].name.toLowerCase()}?`] : []),
        "Are you open today?",
      ]}
    />
  );
}
