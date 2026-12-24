/** Who may move a viewing from one status to another. The server decides; pages use it to show the right buttons. */
import type { ViewingStatus } from "@/generated/prisma/enums";

export type Side = "seeker" | "provider";
export type ViewingAction = "confirm" | "reschedule" | "decline" | "cancel" | "complete" | "no_show" | "attended";

export const RESULT: Record<ViewingAction, ViewingStatus> = {
  confirm: "CONFIRMED", reschedule: "RESCHEDULED", decline: "DECLINED", cancel: "CANCELLED", complete: "COMPLETED", no_show: "NO_SHOW", attended: "COMPLETED",
};
export const OPEN_VIEWINGS: ViewingStatus[] = ["REQUESTED", "RESCHEDULED", "CONFIRMED"];

/** After "Rescheduled" the provider has suggested a new time, so it is the seeker's turn to accept it. */
export function viewingActions(status: ViewingStatus, side: Side, timePassed: boolean, seekerConfirmed = true): ViewingAction[] {
  if (status === "REQUESTED") {
    if (side === "seeker") return ["cancel"];
    return timePassed ? ["reschedule", "decline"] : ["confirm", "reschedule", "decline"];
  }
  if (status === "RESCHEDULED") {
    if (side === "provider") return ["reschedule", "cancel"];
    return timePassed ? ["cancel"] : ["confirm", "cancel"];
  }
  if (status === "CONFIRMED") {
    if (side === "seeker") return timePassed ? [] : ["cancel"];
    return timePassed ? ["complete", "no_show"] : ["reschedule", "cancel"];
  }
  // The provider says it took place; the seeker can agree, which allows the "Verified viewing" label.
  return status === "COMPLETED" && side === "seeker" && !seekerConfirmed ? ["attended"] : [];
}
