import { redirect } from "next/navigation";

// The walkthrough now lives at "/". Keep old /demo links working.
export default function DemoRedirect() {
  redirect("/");
}
