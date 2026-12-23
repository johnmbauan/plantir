import { Navigate } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { getSignedInDestination } from "@/utils/passwordSetup";
import LandingMain from "./LandingMain";
import styles from "./LandingPage.module.css";

export default function LandingPage() {
  const { session, user, loading } = useAuth();
  const authUser = user ?? session?.user;

  if (loading) return null;

  if (session) {
    return <Navigate to={getSignedInDestination(authUser)} replace />;
  }

  return (
    <div className={styles.page}>
      <LandingMain />
    </div>
  );
}
