import type { ReactNode } from "react";
import { getGardenBackdrop } from "@/components/garden/gardenBackdrop";
import { useTimeOfDay } from "@/components/garden/useTimeOfDay";
import "./SignInBackground.css";

/** Holds the sign-in card to show over the painting. */
interface Props {
  children: ReactNode;
}

/** Shows a sign-in card in the middle of the screen, over the Garden painting for the time of day it is now. */
export default function SignInBackground({ children }: Props) {
  const timeOfDay = useTimeOfDay();

  return (
    <div className="sign-in-background" data-time-of-day={timeOfDay} data-testid="sign-in-background">
      <img className="sign-in-background__painting" src={getGardenBackdrop("garden", timeOfDay)} alt="" />
      <div className="sign-in-background__card">{children}</div>
    </div>
  );
}
