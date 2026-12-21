import { Navigate, useLocation } from "react-router-dom";
import { getReplacementAddress } from "@/utils/oldAddresses";

/** Sends an old address, which emails and bookmarks may still use, to the page that replaced it. */
export default function OldAddressRedirect() {
  const { pathname, search } = useLocation();
  return <Navigate to={getReplacementAddress(pathname, search)} replace />;
}
