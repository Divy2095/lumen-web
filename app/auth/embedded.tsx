import { SignIn, SignUp, useAuth } from "@clerk/react";
import { Link } from "react-router";
import { absoluteWorkspacePath, authLink } from "../dashboard/location";
import { Busy } from "../dashboard/ui";

export default function AuthHandoff({ mode, destination }: { mode: "sign-in" | "sign-up"; destination: string }) {
  const { isLoaded, isSignedIn } = useAuth();
  if (!isLoaded) return <Busy label="Checking your session" />;
  if (isSignedIn) return <Link className="button workspace-link-primary" to={destination}>Continue to Lumen</Link>;

  const after = absoluteWorkspacePath(destination);
  const options = {
    routing: "hash" as const,
    oauthFlow: "popup" as const,
    forceRedirectUrl: after,
    signInForceRedirectUrl: after,
    signUpForceRedirectUrl: after,
    fallback: <Busy label="Loading authentication" />,
  };
  return mode === "sign-up"
    ? <SignUp {...options} signInUrl={absoluteWorkspacePath(authLink("sign-in", destination))} />
    : <SignIn {...options} signUpUrl={absoluteWorkspacePath(authLink("sign-up", destination))} />;
}
