import { ArrowLeftIcon } from "lucide-react";
import { useState } from "react";
import { useLocation, useNavigate } from "react-router";
import { Button } from "@/components/ui/button";

/**
 * Does what the button of the browser does: the page before comes back as it was, with its search. Nothing for someone who
 * opened the app on this page. Give it a key when another page of the same kind can follow.
 */
export function BackButton() {
  const navigate = useNavigate();
  // The router calls "default" the page the app was opened on. Read once: changing tab gives the page another name.
  const { key } = useLocation();
  const [cameFromTheApp] = useState(key !== "default");
  if (!cameFromTheApp) return null;
  return (
    <Button variant="ghost" size="icon" onClick={() => void navigate(-1)} aria-label="Back" data-tip="Back" className="-ml-2.5">
      <ArrowLeftIcon />
    </Button>
  );
}
